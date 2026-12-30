// Feel サーバー - APIの本体(Firebaseは外から渡す形にして、テストできるようにしてあります)
import express from 'express'
import cors from 'cors'
import { GP, judgeGpStart, judgeGpFinish, judgeGpClaim } from './grandprix.js'
import { drawGacha } from './gacha.js'
import { bannersInfo, rotationForBanner } from './banner.js'
import { normalizeOwned, applyPulls, enhanceOnce } from './signature.js'
import { sanitizeMatch, addMatch } from './career.js'
import { sanitizeMeta, sanitizeData, addReplay, listReplays } from './replay.js'
import { checkPassword, checkToken, gateToken, makeFailLimiter } from './gate.js'
import { CONFIG } from './config.js'
import { forgeRelic, normalizeEquip, RELIC_INV_MAX } from './relics.js'
import { farmStageOf, isFarmLevel, dropsText, FARM_COST, SANITY_MAX, SANITY_REGEN_SEC, sanityNow, sanitySpend, MATERIAL_ITEMS } from '../web/src/farm.js'
import { PART_IDS } from '../web/src/battle/relicRules.js'
import { lvOf, expOf, promoOf, skillOf, levelUp, autoUse, promote, skillUp, craft, PROMO_ITEM, CREDIT_ITEM } from '../web/src/growth.js'
import { popularParties } from './popular.js'
import { emptyRank } from '../web/src/battle/rank.js'
import {
  dayKey, loginBonusStatus, claimLoginBonus, passStatus, buyPass, passBonusOf, isValidBattleLevel, judgeBattleReward, judgeFarmReward,
  checkGift, normalizeCode, isValidCodeFormat, checkCode, toMillis,
} from './rewards.js'

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function createApp({ db, auth, FieldValue, masterPassword = '', allowedOrigins = [], now = () => Date.now(), randomId = () => Math.random().toString(36).slice(2) + Date.now().toString(36) }) {
  const app = express()
  app.use(express.json({ limit: '300kb' })) // キャリアの記録(対戦ログつき)が入る大きさ
  app.use(cors({ origin: allowedOrigins }))

  const handleError = (res, e) => {
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.message })
    console.error(e)
    res.status(500).json({ error: 'サーバーでエラーが発生しました' })
  }

  // ---------- 開発中の入口(マスターパスワード) ----------
  // masterPassword が空なら、入口は無し。あれば、すでにアカウントがある人か、パスワードを通った人だけがAPIを使える
  const gateOn = !!masterPassword
  const failLimiter = makeFailLimiter()
  const knownUids = new Set() // アカウントがあると確認ずみの人(毎回の確認を省く)
  const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim()
  const gatePassed = (req) => checkToken(req.headers['x-gate-token'], masterPassword)
  async function hasAccount(uid) {
    if (knownUids.has(uid)) return true
    const snap = await db.collection('users').doc(uid).get()
    if (snap.exists) knownUids.add(uid)
    return snap.exists
  }

  // ログインしている人だけ通す(skipGate: 入口の確認そのものに使うときは、入口のチェックをしない)
  const makeAuth = (skipGate) => async (req, res, next) => {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) return res.status(401).json({ error: 'ログインが必要です' })
    try {
      req.user = await auth.verifyIdToken(token)
    } catch (e) {
      return res.status(401).json({ error: '認証に失敗しました' })
    }
    try {
      if (gateOn && !skipGate && !gatePassed(req) && !(await hasAccount(req.user.uid))) {
        return res.status(403).json({ error: '開発中のため、マスターパスワードが必要です' })
      }
      next()
    } catch (e) {
      handleError(res, e)
    }
  }
  const requireAuth = makeAuth(false)
  const authOnly = makeAuth(true)

  const newUserData = () => ({ gems: CONFIG.INITIAL_GEMS, pityCount: 0, owned: {}, sig: {}, enh: {}, tickets: { normal: 0, limited: 0 }, crystals: 0 })
  const ticketsOf = (data) => ({ normal: Number(data.tickets?.normal) || 0, limited: Number(data.tickets?.limited) || 0 }) // 採用券(通常=通常ガチャ、限定=ピックアップ・復刻ガチャ)
  const userRefOf = (uid) => db.collection('users').doc(uid)

  // 交易石を増やす(必ず、トランザクションの中で呼ぶ)。増減の記録(gem_logs)も同時に残す
  function grantGems(t, uid, data, amount, reason, ref) {
    const gems = (data.gems || 0) + amount
    t.set(db.collection('gem_logs').doc(), {
      uid, amount, reason, ref: ref || null, balanceAfter: gems, createdAt: FieldValue.serverTimestamp(),
    })
    return gems
  }

  // ピックアップの天井カウント(ローテーションが変わったら0から)
  const PITY_FIELD = { pickup: 'pickupPity', reprint: 'reprintPity' } // バナーごとの、天井カウントの保存先
  const bannerPityNow = (data, banner) => {
    const key = bannersInfo(new Date(now()))[banner].rotation
    const p = data[PITY_FIELD[banner]]
    return p && p.rotation === key ? p.count : 0
  }
  const pickupPityNow = (data) => bannerPityNow(data, 'pickup')
  const materialsOf = (data) => {
    const m = Object.fromEntries(MATERIAL_ITEMS.map((x) => [x.id, Math.max(0, Math.floor(Number(data.materials?.[x.id]) || 0))])) // 周回でもらった素材の所持数
    // 昔の素材(経験値素材 'exp'・スキル強化素材 'skill')は、初級に引き継ぐ。書き込むときに 0 にする(matsToWrite)
    m.exp1 += Math.max(0, Math.floor(Number(data.materials?.exp) || 0))
    m.skill1 += Math.max(0, Math.floor(Number(data.materials?.skill) || 0))
    return m
  }
  const matsToWrite = (m) => ({ ...m, exp: 0, skill: 0 }) // 保存する素材(昔の 'exp'・'skill' は引き継ぎ済みなので 0)
  const publicMe = (data) => {
    const t = now()
    const lb = loginBonusStatus(data.loginBonus, t)
    const today = dayKey(t)
    const daily = data.battleDaily && data.battleDaily.day === today ? data.battleDaily.count : 0
    return {
      gems: data.gems, tickets: ticketsOf(data), crystals: Number(data.crystals) || 0, ticketCost: CONFIG.TICKET_COST, crystalFree: !!CONFIG.CRYSTAL_FREE, pass: { ...passStatus(data.pass, t), cost: CONFIG.PASS_CRYSTALS, days: CONFIG.PASS_DAYS, dailyGems: CONFIG.PASS_DAILY_GEMS }, pityCount: data.pityCount, pickupPity: pickupPityNow(data), reprintPity: bannerPityNow(data, 'reprint'), banners: bannersInfo(new Date(now())), owned: data.owned, sig: data.sig || {}, enh: data.enh || {}, keys: data.keys || null, parties: data.parties || null,
      loginBonus: { canClaim: lb.canClaim, streak: lb.streak, nextAmount: lb.nextAmount, passBonus: lb.canClaim ? passBonusOf(data.pass, t) : 0, cycle: CONFIG.LOGIN_BONUS },
      materials: materialsOf(data),
      lv: data.lv || {}, exp: data.exp || {}, promo: data.promo || {}, skillLv: data.skillLv || {}, // キャラの育成(レベル・昇進回数・スキルレベル。書いていないキャラは Lv1・昇進0・スキルLv1)
      farm: { cost: FARM_COST },
      sanity: { v: sanityNow(data.sanity, t), max: SANITY_MAX, regenSec: SANITY_REGEN_SEC, at: data.sanity && typeof data.sanity.v === 'number' && data.sanity.v < SANITY_MAX ? data.sanity.at : null }, // 理性(いまの値。at = 回復を数えはじめた時刻)
      gp: data.gp || null, gpRule: { slotMs: GP.SLOT_MS, levels: GP.LEVELS, reward: GP.REWARD },
      battle: { todayCount: daily, dailyLimit: CONFIG.BATTLE_REWARD_DAILY_LIMIT, rewards: CONFIG.BATTLE_REWARD },
    }
  }

  // 入口: 必要かどうか / パスワードを入れる / 通行証の確認 / 自分がアカウント持ちか
  app.get('/api/gate/status', (req, res) => res.json({ required: gateOn }))
  app.post('/api/gate/enter', (req, res) => {
    if (!gateOn) return res.json({ ok: true, token: '' })
    const key = ipOf(req)
    if (failLimiter.blocked(key, now())) return res.status(429).json({ error: '間違えすぎました。しばらくしてからもう一度試してください' })
    if (!checkPassword(req.body?.password, masterPassword)) {
      failLimiter.fail(key, now())
      return res.status(401).json({ error: 'パスワードが違います' })
    }
    failLimiter.reset(key)
    res.json({ ok: true, token: gateToken(masterPassword) })
  })
  app.post('/api/gate/check', (req, res) => res.json({ ok: !gateOn || checkToken(req.body?.token, masterPassword) }))
  app.get('/api/gate/me', authOnly, async (req, res) => {
    try {
      res.json({ exempt: !gateOn || (await hasAccount(req.user.uid)) })
    } catch (e) {
      handleError(res, e)
    }
  })

  app.get('/', (req, res) => res.send('ok'))
  app.get('/health', (req, res) => res.send('ok'))

  // 自分のデータを取得(初回は自動で作成)
  app.get('/api/me', requireAuth, async (req, res) => {
    try {
      const userRef = userRefOf(req.user.uid)
      const data = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        if (snap.exists) {
          const d = snap.data()
          const n = normalizeOwned(d)
          if (!n.changed) return d
          t.set(userRef, { owned: n.owned, sig: n.sig, enh: n.enh, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
          return { ...d, owned: n.owned, sig: n.sig, enh: n.enh }
        }
        t.set(userRef, { ...newUserData(), createdAt: FieldValue.serverTimestamp() })
        return newUserData()
      })
      res.json(publicMe(data))
    } catch (e) {
      handleError(res, e)
    }
  })


  // ---------- 部位つき遺物(所持・装備)。保存は users/{uid} の relics / relicEquip ----------
  app.get('/api/relics', requireAuth, async (req, res) => {
    try {
      const snap = await userRefOf(req.user.uid).get()
      const d = snap.exists ? snap.data() : {}
      res.json({ relics: d.relics || [], equip: d.relicEquip || {}, max: RELIC_INV_MAX })
    } catch (e) {
      handleError(res, e)
    }
  })

  // 検証用: 遺物を作る(マスターパスワードの通行証が要る。サーバーにマスターパスワードが設定されていないときは使えない)
  app.post('/api/relics/forge', requireAuth, async (req, res) => {
    try {
      if (!gateOn || !gatePassed(req)) throw new HttpError(403, '遺物を作るには、マスターパスワードが必要です')
      const b = req.body || {}
      const f = forgeRelic({ part: b.part, stars: b.stars, main: b.main, level: b.level }, Math.random, randomId())
      if (f.error) throw new HttpError(400, f.error)
      const ref = userRefOf(req.user.uid)
      await db.runTransaction(async (t) => {
        const snap = await t.get(ref)
        if (!snap.exists) throw new HttpError(404, 'アカウントがありません')
        const relics = snap.data().relics || []
        if (relics.length >= RELIC_INV_MAX) throw new HttpError(400, `遺物は${RELIC_INV_MAX}個までです`)
        t.set(ref, { relics: [...relics, f.relic], updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      })
      res.json({ relic: f.relic })
    } catch (e) {
      handleError(res, e)
    }
  })

  // 装備する / 外す: { charId, part, relicId | null }。その遺物をほかのキャラが持っていたら、そちらから外れる
  app.post('/api/relics/equip', requireAuth, async (req, res) => {
    try {
      const { charId, part, relicId } = req.body || {}
      if (typeof charId !== 'string' || !charId || charId.length > 60) throw new HttpError(400, 'キャラが正しくありません')
      if (!PART_IDS.includes(part)) throw new HttpError(400, '部位が正しくありません')
      const ref = userRefOf(req.user.uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(ref)
        if (!snap.exists) throw new HttpError(404, 'アカウントがありません')
        const d = snap.data()
        const relics = d.relics || []
        const equip = JSON.parse(JSON.stringify(d.relicEquip || {}))
        if (relicId == null) { if (equip[charId]) delete equip[charId][part] }
        else {
          const r = relics.find((x) => x.id === relicId)
          if (!r) throw new HttpError(400, '持っていない遺物です')
          if (r.part !== part) throw new HttpError(400, '部位が違う遺物です')
          for (const slots of Object.values(equip)) if (slots[part] === relicId) delete slots[part]
          ;(equip[charId] ||= {})[part] = relicId
        }
        const next = normalizeEquip(equip, relics)
        t.set(ref, { relicEquip: next, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return next
      })
      res.json({ equip: out })
    } catch (e) {
      handleError(res, e)
    }
  })

  // 遺物を捨てる(装備していたら、外れる)
  app.post('/api/relics/delete', requireAuth, async (req, res) => {
    try {
      const { relicId } = req.body || {}
      const ref = userRefOf(req.user.uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(ref)
        if (!snap.exists) throw new HttpError(404, 'アカウントがありません')
        const d = snap.data()
        const relics = (d.relics || []).filter((x) => x.id !== relicId)
        const equip = normalizeEquip(d.relicEquip || {}, relics)
        t.set(ref, { relics, relicEquip: equip, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { relics, equip }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // ガチャ履歴: 過去90日以内の自分の排出を、新しい順に最大500体まで { rows: [{ banner, id, at(ms) }] }。保存してある gacha_logs から作る
  app.get('/api/gacha/history', requireAuth, async (req, res) => {
    try {
      const since = now() - 90 * 24 * 3600 * 1000
      const snap = await db.collection('gacha_logs').where('uid', '==', req.user.uid).get()
      const rows = []
      snap.forEach((d) => {
        const v = d.data()
        const at = typeof v.createdAt === 'number' ? v.createdAt : v.createdAt?.toMillis ? v.createdAt.toMillis() : 0
        if (!(at >= since)) return
        for (const p of v.pulls || []) for (const id of p.ids || []) rows.push({ banner: v.banner || 'normal', id, at })
      })
      rows.sort((a, b) => b.at - a.at)
      res.json({ rows: rows.slice(0, 500) })
    } catch (e) {
      handleError(res, e)
    }
  })

  // ガチャを引く
  app.post('/api/gacha', requireAuth, async (req, res) => {
    try {
      const times = Number(req.body?.times)
      if (times !== 1 && times !== 10) throw new HttpError(400, '回数が正しくありません')
      const banner = ['pickup', 'reprint'].includes(req.body?.banner) ? req.body.banner : 'normal'
      const rotation = rotationForBanner(banner, new Date(now()))
      if (!rotation) throw new HttpError(400, 'このガチャはいま引けません(準備中です)')
      const uid = req.user.uid
      const userRef = userRefOf(uid)
      const logRef = db.collection('gacha_logs').doc()

      const result = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        const data = snap.exists ? snap.data() : newUserData()
        // ガチャは採用券(1枚で1回)でだけ引ける。交易石では直接引けない
        const kind = banner === 'normal' ? 'normal' : 'limited'
        const tk = ticketsOf(data)
        if (tk[kind] < times) throw new HttpError(400, `${kind === 'normal' ? '通常' : '限定'}採用券が足りません`)
        const useTickets = times
        const cost = 0
        const startCount = banner === 'normal' ? data.pityCount || 0 : bannerPityNow(data, banner)
        const { pulls, newCount } = drawGacha(times, startCount, rotation)
        const n = normalizeOwned(data)
        const { owned, sig, gained } = applyPulls(n, pulls)
        const gems = data.gems - cost
        if (cost > 0) t.set(db.collection('gem_logs').doc(), { uid, amount: -cost, reason: 'gacha', ref: banner, balanceAfter: gems, createdAt: FieldValue.serverTimestamp() })
        t.set(userRef, { gems, tickets: { ...tk, [kind]: tk[kind] - useTickets }, ...(banner === 'normal' ? { pityCount: newCount } : { [PITY_FIELD[banner]]: { rotation, count: newCount } }), owned, sig, enh: n.enh, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        t.set(logRef, {
          uid, times, cost, ticketsUsed: useTickets, banner, rotation,
          pulls: pulls.map((p) => ({ pity: p.pity, ids: p.characters.map((c) => c.id) })),
          createdAt: FieldValue.serverTimestamp(),
        })
        return { pulls: pulls.map((p, i) => ({ ...p, gained: gained[i] })), gems, tickets: { ...tk, [kind]: tk[kind] - useTickets }, pityCount: newCount, banner }
      })
      res.json(result)
    } catch (e) {
      handleError(res, e)
    }
  })

  // 署名でキャラクターを強化する(署名100個で1回・全ステータス+10)
  // キーボード操作の割り当て(設定の「コンフィグ」)。アカウントに保存する。形: { 操作id: [キー, ...] }
  app.post('/api/keys', requireAuth, async (req, res) => {
    try {
      const src = req.body?.keys
      if (!src || typeof src !== 'object' || Array.isArray(src)) throw new HttpError(400, 'キー設定の形がちがいます')
      const keys = {}
      for (const [id, ks] of Object.entries(src).slice(0, 60)) {
        if (!/^[a-zA-Z0-9.]{1,40}$/.test(id) || !Array.isArray(ks)) continue
        keys[id] = ks.filter((k) => typeof k === 'string' && k.length > 0 && k.length <= 24).slice(0, 3)
      }
      await userRefOf(req.user.uid).set({ keys, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      res.json({ keys })
    } catch (e) {
      handleError(res, e)
    }
  })

  // パーティー(編成の保存枠)。アカウントに保存する(本人だけが読み書きできる)。形: { list: [{ ids: [キャラid|null ×7], spellIds: [...] } ×最大36(フォーマット3つ×12)], active: 番号|null }
  const PARTY_TOTAL = 36 // パーティーの数: フォーマット3つ(ローテーション・アンリミテッド・インフィニティ)×12(web/src/battle/parties.js と同じ数)
  app.post('/api/parties', requireAuth, async (req, res) => {
    try {
      const src = req.body?.list
      if (!Array.isArray(src) || src.length > PARTY_TOTAL) throw new HttpError(400, 'パーティーの形がちがいます')
      const idOk = (x) => typeof x === 'string' && x.length > 0 && x.length <= 64
      const list = Array.from({ length: PARTY_TOTAL }, (_, i) => {
        const p = src[i]
        if (!p || !Array.isArray(p.ids)) return { ids: Array(8).fill(null), spellIds: [] }
        const ids = p.ids.slice(0, 8).map((x) => (idOk(x) ? x : null))
        while (ids.length < 8) ids.push(null)
        return { ids, spellIds: Array.isArray(p.spellIds) ? p.spellIds.filter(idOk).slice(0, 3) : [] }
      })
      const active = Number.isInteger(req.body?.active) && req.body.active >= 0 && req.body.active < PARTY_TOTAL ? req.body.active : null
      await userRefOf(req.user.uid).set({ parties: { list, active }, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      res.json({ parties: { list, active } })
    } catch (e) {
      handleError(res, e)
    }
  })

  app.post('/api/enhance', requireAuth, async (req, res) => {
    try {
      const id = String(req.body?.id || '')
      const userRef = userRefOf(req.user.uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        if (!snap.exists) throw new HttpError(400, 'キャラクターを持っていません')
        const n = normalizeOwned(snap.data())
        const r = enhanceOnce(n, id)
        if (!r) throw new HttpError(400, '強化できません(署名が足りないか、キャラクターを持っていません)')
        t.set(userRef, { owned: n.owned, sig: r.sig, enh: r.enh, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { sig: r.sig, enh: r.enh }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // 育成: レベルアップ(経験値素材を使う)と昇進(昇進素材を使う)。Lv10ごとに昇進が必要
  const growthTx = (uid, id, fn) => {
    if (typeof id !== 'string' || !id || id.length > 64) throw new HttpError(400, 'キャラクターが正しくありません')
    const userRef = userRefOf(uid)
    return db.runTransaction(async (t) => {
      const snap = await t.get(userRef)
      if (!snap.exists) throw new HttpError(400, 'キャラクターを持っていません')
      const data = snap.data()
      const n = normalizeOwned(data)
      if (!n.owned[id]) throw new HttpError(400, 'キャラクターを持っていません')
      const mats = materialsOf(data)
      const r = fn(data, mats)
      if (r.error) throw new HttpError(400, r.error)
      const upd = r.upd(mats)
      if (upd.materials) upd.materials = matsToWrite(upd.materials)
      t.set(userRef, { ...upd, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      return { ...(r.extra || {}), exp: upd.exp ? upd.exp[id] : expOf(data, id), lv: upd.lv ? upd.lv[id] : lvOf(data, id), promo: upd.promo ? upd.promo[id] : promoOf(data, id), skillLv: upd.skillLv ? upd.skillLv[id] : skillOf(data, id), materials: upd.materials }
    })
  }
  // レベルアップ: 経験値素材(use = { exp1, exp2, exp3 } の個数。auto: true なら「上限まで」の使い方をサーバーが決める)とクレジットを使う。上限であふれたEXPは、初級経験値素材で返す
  app.post('/api/char/levelup', requireAuth, async (req, res) => {
    try {
      const id = req.body?.id
      res.json(await growthTx(req.user.uid, id, (data, mats) => {
        const use = req.body?.auto ? autoUse(data, id, mats) : req.body?.use
        const r = levelUp(data, id, use, mats)
        if (r.error) return r
        return {
          extra: { refund: r.refund, credit: r.credit },
          upd: (m) => {
            const nm = { ...m }
            for (const [k, n] of Object.entries(r.spent)) nm[k] -= n
            nm.exp1 += r.refund
            nm[CREDIT_ITEM] -= r.credit
            return { exp: { ...(data.exp || {}), [id]: r.exp }, lv: { ...(data.lv || {}), [id]: r.lv }, materials: nm }
          },
        }
      }))
    } catch (e) { handleError(res, e) }
  })
  app.post('/api/char/promote', requireAuth, async (req, res) => {
    try {
      const id = req.body?.id
      res.json(await growthTx(req.user.uid, id, (data, mats) => {
        const r = promote(data, id, mats)
        return r.error ? r : { upd: (m) => ({ promo: { ...(data.promo || {}), [id]: r.promo }, materials: { ...m, [PROMO_ITEM]: m[PROMO_ITEM] - r.spent, [CREDIT_ITEM]: m[CREDIT_ITEM] - r.credit } }) }
      }))
    } catch (e) { handleError(res, e) }
  })

  // スキルレベルアップ(スキル強化素材を使う)。上限はキャラクターレベルで決まる(Lv10ごとに+2、最大10)
  app.post('/api/char/skillup', requireAuth, async (req, res) => {
    try {
      const count = Math.max(1, Math.min(100, Math.floor(Number(req.body?.count) || 1)))
      const id = req.body?.id
      res.json(await growthTx(req.user.uid, id, (data, mats) => {
        const r = skillUp(data, id, count, mats)
        return r.error ? r : { upd: (m) => { const nm = { ...m }; for (const [k, n] of Object.entries(r.spent)) nm[k] -= n; nm[CREDIT_ITEM] -= r.credit; return { skillLv: { ...(data.skillLv || {}), [id]: r.skillLv }, materials: nm } } }
      }))
    } catch (e) { handleError(res, e) }
  })

  // スキル素材の合成: 初級3個 → 中級1個、中級3個 → 上級1個
  app.post('/api/material/craft', requireAuth, async (req, res) => {
    try {
      const from = req.body?.from
      const userRef = userRefOf(req.user.uid)
      res.json(await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        if (!snap.exists) throw new HttpError(400, '素材がありません')
        const mats = materialsOf(snap.data())
        const r = craft(mats, from, req.body?.count)
        if (r.error) throw new HttpError(400, r.error)
        mats[from] -= r.spent; mats[r.to] += r.made
        t.set(userRef, { materials: matsToWrite(mats), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { materials: mats, to: r.to, made: r.made }
      }))
    } catch (e) { handleError(res, e) }
  })

  // ---------- ログインボーナス ----------
  // 交易石で採用券を買う(通常・限定とも、1枚 TICKET_COST 個)
  app.post('/api/exchange-ticket', requireAuth, async (req, res) => {
    try {
      const kind = req.body?.kind
      const count = Number(req.body?.count)
      if (kind !== 'normal' && kind !== 'limited') throw new HttpError(400, '券の種類が正しくありません')
      if (!Number.isInteger(count) || count < 1 || count > 100) throw new HttpError(400, '枚数が正しくありません')
      const uid = req.user.uid
      const userRef = userRefOf(uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        const data = snap.exists ? snap.data() : newUserData()
        const cost = CONFIG.TICKET_COST * count
        if ((data.gems || 0) < cost) throw new HttpError(400, '交易石が足りません')
        const gems = grantGems(t, uid, data, -cost, 'ticket', kind)
        const tickets = ticketsOf(data)
        tickets[kind] += count
        t.set(userRef, { ...(snap.exists ? {} : newUserData()), gems, tickets, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { gems, tickets, kind, count }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // 盟晶と交易石を、1対1で交換する(mode: buy=交易石→盟晶 / back=盟晶→交易石)
  app.post('/api/crystal', requireAuth, async (req, res) => {
    try {
      const mode = req.body?.mode
      const amount = Number(req.body?.amount)
      if (mode !== 'buy' && mode !== 'back') throw new HttpError(400, '交換の種類が正しくありません')
      if (!Number.isInteger(amount) || amount < 1 || amount > 10000000) throw new HttpError(400, '数が正しくありません')
      const uid = req.user.uid
      const userRef = userRefOf(uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        const data = snap.exists ? snap.data() : newUserData()
        let crystals = Number(data.crystals) || 0
        let gems
        if (mode === 'buy') {
          if (CONFIG.CRYSTAL_FREE) gems = data.gems || 0 // 無料の間は、交易石を使わない
          else {
            if ((data.gems || 0) < amount) throw new HttpError(400, '交易石が足りません')
            gems = grantGems(t, uid, data, -amount, 'crystal_buy', null)
          }
          crystals += amount
        } else {
          if (crystals < amount) throw new HttpError(400, '盟晶が足りません')
          gems = grantGems(t, uid, data, amount, 'crystal_back', null)
          crystals -= amount
        }
        t.set(userRef, { ...(snap.exists ? {} : newUserData()), gems, crystals, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { gems, crystals, mode, amount }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // 月パスを、盟晶で買う
  app.post('/api/pass/buy', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const userRef = userRefOf(uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        const data = snap.exists ? snap.data() : newUserData()
        const crystals = Number(data.crystals) || 0
        if (crystals < CONFIG.PASS_CRYSTALS) throw new HttpError(400, '盟晶が足りません')
        const pass = buyPass(data.pass, now())
        t.set(userRef, { ...(snap.exists ? {} : newUserData()), crystals: crystals - CONFIG.PASS_CRYSTALS, pass, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { crystals: crystals - CONFIG.PASS_CRYSTALS, pass: passStatus(pass, now()) }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  app.post('/api/login-bonus/claim', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const userRef = userRefOf(uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        const data = snap.exists ? snap.data() : newUserData()
        const r = claimLoginBonus(data.loginBonus, now())
        if (!r.ok) throw new HttpError(400, r.error)
        const passBonus = passBonusOf(data.pass, now())
        const gems = grantGems(t, uid, data, r.amount + passBonus, 'login_bonus', r.state.lastDay)
        t.set(userRef, { ...(snap.exists ? {} : newUserData()), gems, loginBonus: r.state, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { amount: r.amount + passBonus, base: r.amount, passBonus, streak: r.state.streak, gems }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // ---------- 対戦の報酬 ----------
  // 対戦を始めるとき: 「対戦券」をサーバーが発行する(1人1枚。新しく始めると前のものは無効)
  app.post('/api/battle/start', requireAuth, async (req, res) => {
    try {
      const level = Number(req.body?.level)
      const gpReq = req.body?.gp && typeof req.body.gp === 'object' ? { tid: Number(req.body.gp.tid), round: Number(req.body.gp.round) } : null
      if (gpReq && GP.LEVELS[gpReq.round - 1] !== level) throw new HttpError(400, 'グランプリの回戦とCPUのレベルが合いません')
      if (!isValidBattleLevel(level)) throw new HttpError(400, 'CPUのレベルが正しくありません')
      const stage = req.body?.stage == null ? null : String(req.body.stage)
      if (stage != null && (!farmStageOf(stage) || !isFarmLevel(level))) throw new HttpError(400, '周回ステージが正しくありません')
      const userRef = userRefOf(req.user.uid)
      const ticket = { id: randomId(), level, ...(stage ? { stage } : {}), ...(gpReq ? { gp: gpReq } : {}), startedAt: now() }
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        const upd = { openTicket: ticket }
        if (gpReq) { // グランプリ: 参加できるかを確かめて、大会の記録を作る(1回戦のとき)
          const g = judgeGpStart({ gp: gpReq, progress: snap.exists ? snap.data().gp : null, nowMs: now() })
          if (!g.ok) throw new HttpError(400, g.error)
          upd.gp = g.progress
        }
        if (stage) { // 周回: 理性を使う(足りなければ始められない)
          const cost = FARM_COST[level] || 0
          const sp = sanitySpend(snap.exists ? snap.data().sanity : null, cost, now())
          if (!sp) throw new HttpError(400, `理性が足りません(必要 ${cost})`)
          upd.sanity = sp
        }
        t.set(userRef, { ...(snap.exists ? {} : newUserData()), ...upd }, { merge: true })
        return upd.sanity ? { sanity: sanityNow(upd.sanity, now()), cost: FARM_COST[level] || 0 } : {}
      })
      res.json({ ticketId: ticket.id, ...out })
    } catch (e) {
      handleError(res, e)
    }
  })

  // 対戦が終わったとき: 勝利なら報酬(開始から30秒以上・1日5回まで)
  app.post('/api/battle/finish', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const { ticketId, result } = req.body || {}
      if (typeof ticketId !== 'string' || (result !== 'win' && result !== 'lose')) throw new HttpError(400, 'リクエストが正しくありません')
      const userRef = userRefOf(uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        if (!snap.exists) throw new HttpError(400, '対戦の記録が見つかりません')
        const data = snap.data()
        if (data.openTicket && data.openTicket.stage) { // 周回ステージ: 素材をもらう
          const f = judgeFarmReward({ ticket: data.openTicket, ticketId, result, }, now())
          if (!f.ok) throw new HttpError(400, f.error)
          const mats = materialsOf(data)
          const upd = { openTicket: null, updatedAt: FieldValue.serverTimestamp() }
          const got = Object.entries(f.drops || {}).filter(([id, n]) => n > 0 && id in mats)
          for (const [id, n] of got) mats[id] += n
          if (got.length) upd.materials = matsToWrite(mats)
          t.set(userRef, upd, { merge: true })
          return { reward: 0, reason: f.reason, msg: got.length ? `報酬 ${dropsText(f.drops)}` : '', materials: mats, drops: f.drops || {}, stage: f.stage }
        }
        if (data.openTicket && data.openTicket.gp) { // グランプリ: 勝ち数を進める(交易石は、大会が終わってから、順位でまとめて受け取る)
          const g = judgeGpFinish({ ticket: data.openTicket, ticketId, result, progress: data.gp }, now())
          if (!g.ok) throw new HttpError(400, g.error)
          t.set(userRef, { openTicket: null, gp: g.progress, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
          return { reward: 0, reason: g.reason, gp: g.progress }
        }
        const j = judgeBattleReward({ ticket: data.openTicket, ticketId, result, daily: data.battleDaily }, now())
        if (!j.ok) throw new HttpError(400, j.error)
        const update = { openTicket: null, updatedAt: FieldValue.serverTimestamp() }
        let gems = data.gems
        if (j.reward > 0) {
          gems = grantGems(t, uid, data, j.reward, 'battle', ticketId)
          update.gems = gems
        }
        if (j.daily) update.battleDaily = j.daily
        t.set(userRef, update, { merge: true })
        return { reward: j.reward, reason: j.reason, gems, todayCount: j.daily ? j.daily.count : undefined }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // グランプリの報酬: 大会が終わった(敗退 or 優勝した)あとに、勝った回数に応じた交易石を受け取る
  app.post('/api/grandprix/claim', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const userRef = userRefOf(uid)
      const out = await db.runTransaction(async (t) => {
        const snap = await t.get(userRef)
        if (!snap.exists) throw new HttpError(400, '参加した大会がありません')
        const data = snap.data()
        const c = judgeGpClaim({ progress: data.gp })
        if (!c.ok) throw new HttpError(400, c.error)
        const upd = { gp: { ...data.gp, claimed: true }, updatedAt: FieldValue.serverTimestamp() }
        let gems = data.gems
        if (c.amount > 0) { gems = grantGems(t, uid, data, c.amount, 'grandprix', String(data.gp.tid)); upd.gems = gems }
        t.set(userRef, upd, { merge: true })
        return { reward: c.amount, gems, gp: upd.gp }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // ---------- ニュース(Firestore の news コレクション。コンソールで文書を足すと、アプリに出る) ----------
  // 文書ID = 記事のid / date: 'YYYY-MM-DD' / cat: 'お知らせ'|'アップデート'|'イベント' / title / body: 文字列(改行で段落を分ける)か、文字列の配列 / published: false で非表示
  app.get('/api/news', async (req, res) => {
    try {
      const snap = await db.collection('news').get()
      const news = []
      for (const d of snap.docs) {
        const g = d.data()
        if (g.published === false || !g.title) continue
        const body = Array.isArray(g.body) ? g.body.map(String) : String(g.body || '').split(/\r?\n/).filter((x) => x.trim())
        news.push({ id: d.id, date: String(g.date || '').slice(0, 10), cat: ['お知らせ', 'アップデート', 'イベント'].includes(g.cat) ? g.cat : 'お知らせ', title: String(g.title).slice(0, 120), body: body.slice(0, 40).map((x) => x.slice(0, 1000)) })
      }
      news.sort((a, b) => b.date.localeCompare(a.date))
      res.set('Cache-Control', 'public, max-age=30').json({ news: news.slice(0, 100) })
    } catch (e) { handleError(res, e) }
  })

  // ---------- 運営からのプレゼント(メールボックス) ----------
  // メールの一覧: 全員向け + 自分宛て。受け取れるもの(期限内・未受け取り)と、受け取り済みで、まだ消していないもの。
  //   claimed: 受け取り済み / read: 既読 / star: ★(「既読削除」で消えない)。消したメール(deleted)は出さない
  app.get('/api/gifts', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const [snap, giftsSnap] = await Promise.all([userRefOf(uid).get(), db.collection('gifts').get()])
      const udata = snap.exists ? snap.data() : {}
      const claimed = udata.claimedGifts || {}
      const mail = udata.mail || {}
      const t = now()
      const list = []
      for (const d of giftsSnap.docs) {
        const g = d.data()
        const st = mail[d.id] || {}
        if (st.deleted) continue
        const base = { id: d.id, title: String(g.title || 'プレゼント'), message: g.message ? String(g.message) : '', expiresAt: toMillis(g.expiresAt), read: !!st.read, star: !!st.star }
        if (claimed[d.id]) {
          const mine = g.target === 'all' || (Array.isArray(g.target) && g.target.includes(uid))
          if (mine && Number.isInteger(g.gems) && g.gems > 0) list.push({ ...base, gems: g.gems, claimed: true })
          continue
        }
        const c = checkGift(g, uid, claimed, t)
        if (c.ok) list.push({ ...base, gems: c.amount, claimed: false })
      }
      res.json({ gifts: list })
    } catch (e) {
      handleError(res, e)
    }
  })

  // メールの状態(既読・★・削除)を、自分のデータに書く
  const patchMail = async (uid, fn) => {
    const userRef = userRefOf(uid)
    await db.runTransaction(async (t) => {
      const uSnap = await t.get(userRef)
      const data = uSnap.exists ? uSnap.data() : newUserData()
      const patch = fn(data.mail || {}, data.claimedGifts || {})
      if (!patch || Object.keys(patch).length === 0) return
      t.set(userRef, { ...(uSnap.exists ? {} : newUserData()), mail: patch, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    })
  }
  const giftIdOf = (body) => {
    const id = body?.giftId
    if (typeof id !== 'string' || !id || id.includes('/')) throw new HttpError(400, 'リクエストが正しくありません')
    return id
  }
  app.post('/api/mail/read', requireAuth, async (req, res) => {
    try {
      const id = giftIdOf(req.body)
      await patchMail(req.user.uid, (mail) => (mail[id]?.read ? null : { [id]: { read: true } }))
      res.json({ ok: true })
    } catch (e) { handleError(res, e) }
  })
  app.post('/api/mail/star', requireAuth, async (req, res) => {
    try {
      const id = giftIdOf(req.body)
      const star = req.body?.star === true
      await patchMail(req.user.uid, () => ({ [id]: { star } }))
      res.json({ ok: true })
    } catch (e) { handleError(res, e) }
  })
  // 1通を消す(受け取り済みのものだけ。受け取っていないプレゼントは、消せない)
  app.post('/api/mail/delete', requireAuth, async (req, res) => {
    try {
      const id = giftIdOf(req.body)
      await patchMail(req.user.uid, (mail, claimed) => {
        if (!claimed[id]) throw new HttpError(400, '受け取ってから消してください')
        return { [id]: { deleted: true } }
      })
      res.json({ ok: true })
    } catch (e) { handleError(res, e) }
  })
  // 既読削除: 受け取り済み・既読・★なし のメールをまとめて消す
  app.post('/api/mail/purge-read', requireAuth, async (req, res) => {
    try {
      let n = 0
      await patchMail(req.user.uid, (mail, claimed) => {
        const patch = {}
        for (const [id, st] of Object.entries(mail)) {
          if (st && st.read && !st.star && !st.deleted && claimed[id]) { patch[id] = { deleted: true }; n++ }
        }
        return patch
      })
      res.json({ ok: true, deleted: n })
    } catch (e) { handleError(res, e) }
  })

  app.post('/api/gifts/claim', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const giftId = req.body?.giftId
      if (typeof giftId !== 'string' || !giftId || giftId.includes('/')) throw new HttpError(400, 'リクエストが正しくありません')
      const userRef = userRefOf(uid)
      const giftRef = db.collection('gifts').doc(giftId)
      const out = await db.runTransaction(async (t) => {
        const [uSnap, gSnap] = [await t.get(userRef), await t.get(giftRef)]
        const data = uSnap.exists ? uSnap.data() : newUserData()
        const claimed = data.claimedGifts || {}
        if (claimed[giftId]) throw new HttpError(400, 'このプレゼントは受け取り済みです')
        const c = checkGift(gSnap.exists ? gSnap.data() : null, uid, claimed, now())
        if (!c.ok) throw new HttpError(400, c.error)
        const gems = grantGems(t, uid, data, c.amount, 'gift', giftId)
        t.set(userRef, { ...(uSnap.exists ? {} : newUserData()), gems, claimedGifts: { [giftId]: now() }, mail: { [giftId]: { read: true } }, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { amount: c.amount, gems }
      })
      res.json(out)
    } catch (e) {
      handleError(res, e)
    }
  })

  // ---------- 合言葉(ギフトコード) ----------
  app.post('/api/codes/redeem', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid
      const code = normalizeCode(req.body?.code)
      if (!isValidCodeFormat(code)) throw new HttpError(400, '合言葉の形が正しくありません(英数字3〜32文字)')
      const userRef = userRefOf(uid)
      const codeRef = db.collection('gift_codes').doc(code)
      const today = dayKey(now())

      const out = await db.runTransaction(async (t) => {
        const [uSnap, cSnap] = [await t.get(userRef), await t.get(codeRef)]
        const data = uSnap.exists ? uSnap.data() : newUserData()
        const fails = data.codeFails && data.codeFails.day === today ? data.codeFails.count : 0
        if (fails >= CONFIG.CODE_FAIL_LIMIT_PER_DAY) return { status: 429, error: '合言葉を間違えすぎました。明日もう一度試してください' }
        const redeemed = !!(data.redeemedCodes && data.redeemedCodes[code])
        const c = checkCode(cSnap.exists ? cSnap.data() : null, redeemed, now())
        if (!c.ok) {
          // 間違いの回数を数える(使用済みは数えない)。エラーを返しても、この記録は残る
          if (!c.used) t.set(userRef, { ...(uSnap.exists ? {} : newUserData()), codeFails: { day: today, count: fails + 1 } }, { merge: true })
          return { status: 400, error: c.error }
        }
        const gems = grantGems(t, uid, data, c.amount, 'code', code)
        t.set(codeRef, { uses: (cSnap.data().uses || 0) + 1 }, { merge: true })
        t.set(userRef, { ...(uSnap.exists ? {} : newUserData()), gems, redeemedCodes: { [code]: now() }, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
        return { status: 200, amount: c.amount, gems }
      })
      if (out.status !== 200) return res.status(out.status).json({ error: out.error })
      res.json({ amount: out.amount, gems: out.gems })
    } catch (e) {
      handleError(res, e)
    }
  })

  // ---------- キャリア(対戦の記録): ログイン中の人のぶんを、サーバーに残す ----------
  const careerRefOf = (uid) => db.collection('careers').doc(uid)

  // ランクマッチの成績(BP・勝敗)。BP の増減は、対戦が終わったときに、対戦サーバー(pvp/ws.js)が保存する
  app.get('/api/pvp/rank', requireAuth, async (req, res) => {
    try {
      const snap = await db.collection('users').doc(req.user.uid).get()
      res.json({ rank: { ...emptyRank(), ...((snap.exists && snap.data().rank) || {}) } })
    } catch (e) {
      handleError(res, e)
    }
  })

  // 編成ガイド: アクティブなユーザーに人気の編成(10分ごとに集計し直す)
  app.get('/api/parties/popular', requireAuth, async (_req, res) => {
    try {
      res.json({ popular: await popularParties(db) })
    } catch (e) {
      handleError(res, e)
    }
  })

  app.get('/api/career', requireAuth, async (req, res) => {
    try {
      const snap = await careerRefOf(req.user.uid).get()
      const d = snap.exists ? snap.data() : {}
      res.json({ matches: d.matches || [], pvp: d.pvp || [] })
    } catch (e) {
      handleError(res, e)
    }
  })

  app.post('/api/career', requireAuth, async (req, res) => {
    try {
      const match = sanitizeMatch(req.body?.match, now())
      if (!match) throw new HttpError(400, '対戦の記録が正しくありません')
      const ref = careerRefOf(req.user.uid)
      const matches = await db.runTransaction(async (t) => {
        const snap = await t.get(ref)
        const next = addMatch(snap.exists ? snap.data().matches : [], match)
        t.set(ref, { matches: next, updatedAt: FieldValue.serverTimestamp() }, { merge: true }) // pvp(ランダムマッチの戦績)を消さない
        return next
      })
      res.json({ count: matches.length })
    } catch (e) {
      handleError(res, e)
    }
  })

  // 自分の記録を全部消す(CPU戦 / ?kind=pvp でランダムマッチ)
  app.delete('/api/career', requireAuth, async (req, res) => {
    try {
      const ref = careerRefOf(req.user.uid)
      const field = req.query?.kind === 'pvp' ? 'pvp' : 'matches' // ?kind=pvp でランダムマッチ、なければCPU戦だけ消す
      await db.runTransaction(async (t) => { t.set(ref, { [field]: [], updatedAt: FieldValue.serverTimestamp() }, { merge: true }) })
      res.json({ ok: true })
    } catch (e) {
      handleError(res, e)
    }
  })

  // ---------- リプレイ(対戦の記録の再生): 最初の盤面+行動+乱数の種。CPU戦は画面が送り、対人戦はサーバーが残す ----------
  const replayCol = (uid) => careerRefOf(uid).collection('replays')
  app.get('/api/replays', requireAuth, async (req, res) => {
    try { res.json({ replays: await listReplays(replayCol(req.user.uid)) }) } catch (e) { handleError(res, e) }
  })
  app.get('/api/replays/:id', requireAuth, async (req, res) => {
    try {
      const snap = await replayCol(req.user.uid).doc(String(req.params.id).slice(0, 60)).get()
      if (!snap.exists) throw new HttpError(404, 'リプレイが見つかりません')
      const { data, enc, ...meta } = snap.data()
      res.json({ meta: { ...meta, id: snap.id }, data, enc })
    } catch (e) { handleError(res, e) }
  })
  app.post('/api/replays', requireAuth, async (req, res) => {
    try {
      const body = req.body || {}
      const d = sanitizeData(body.data, body.enc)
      if (!d) throw new HttpError(400, 'リプレイの中身が正しくないか、大きすぎます')
      const meta = sanitizeMeta({ ...body.meta, kind: 'cpu' }, now())
      const id = `${meta.t}-${Math.random().toString(36).slice(2, 8)}`
      await addReplay(replayCol(req.user.uid), meta, d.data, d.enc, id)
      res.json({ id })
    } catch (e) { handleError(res, e) }
  })
  app.delete('/api/replays/:id', requireAuth, async (req, res) => {
    try { await replayCol(req.user.uid).doc(String(req.params.id).slice(0, 60)).delete(); res.json({ ok: true }) } catch (e) { handleError(res, e) }
  })

  return app
}
