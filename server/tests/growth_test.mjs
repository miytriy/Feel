// 育成(レベルアップ・昇進): node server/tests/growth_test.mjs
import { capOf, maxLevel, levelCost, promoCost, lvOf, promoOf, levelUp, promote, MAX_PROMO, skillCap, skillCost, skillOf, skillUp } from '../../web/src/growth.js'
let bad = 0
const ok = (c, m) => { if (!c) { bad++; console.log('NG', m) } else console.log('ok', m) }
ok(capOf(0) === 10 && capOf(1) === 20 && capOf(MAX_PROMO) === maxLevel(), '上限は、(昇進回数+1)×10')
ok(lvOf({}, 'a') === 1 && promoOf({}, 'a') === 0, '初めは Lv1・昇進0')
const rich = { exp: 99999, promo: 99999 }
let r = levelUp({}, 'a', 100, rich)
ok(r.lv === 10, 'Lv10で止まる(昇進するまで、それ以上は上がらない)')
r = levelUp({ lv: { a: 10 } }, 'a', 1, rich)
ok(/昇進/.test(r.error), 'Lv10では、昇進をうながす')
r = promote({ lv: { a: 9 } }, 'a', rich)
ok(!!r.error, 'Lv10になる前は、昇進できない')
r = promote({ lv: { a: 10 } }, 'a', { promo: 1 })
ok(/足りません/.test(r.error), '昇進素材が足りないと、昇進できない')
r = promote({ lv: { a: 10 } }, 'a', rich)
ok(r.promo === 1 && r.spent === promoCost(0), '昇進すると、素材を使う')
r = levelUp({ lv: { a: 10 }, promo: { a: 1 } }, 'a', 100, rich)
ok(r.lv === 20, '昇進すると、Lv20まで上げられる')
r = levelUp({}, 'a', 3, { exp: levelCost(1) })
ok(r.lv === 2 && r.spent === levelCost(1), '素材が足りなくなったら、そこで止まる')
ok(/足りません/.test(levelUp({}, 'a', 1, { exp: 0 }).error), '素材がゼロなら、断る')
const top = { lv: { a: maxLevel() }, promo: { a: MAX_PROMO } }
ok(/最大/.test(levelUp(top, 'a', 1, rich).error) && /できません/.test(promote(top, 'a', rich).error), '最大レベル・最大の昇進では、できない')
ok(MAX_PROMO === 4 && maxLevel() === 50, '昇進は4回まで・最大レベルは50')
ok([1, 10, 11, 20, 21, 30, 31, 40, 41, 50].map(skillCap).join() === '2,2,4,4,6,6,8,8,10,10', 'スキルレベルの上限: Lv10ごとに2・4・6・8・10')
ok(skillOf({}, 'a') === 1, 'スキルは、初めは Lv1')
const srich = { skill: 99999 }
r = skillUp({}, 'a', 100, srich)
ok(r.skillLv === 2, 'Lv1〜10のキャラは、スキルLv2で止まる')
ok(/キャラクターのレベル/.test(skillUp({ skillLv: { a: 2 } }, 'a', 1, srich).error), 'スキルが上限のとき、キャラクターのレベルをうながす')
r = skillUp({ lv: { a: 20 }, promo: { a: 1 }, skillLv: { a: 2 } }, 'a', 100, srich)
ok(r.skillLv === 4 && r.spent === skillCost(2) + skillCost(3), 'Lv20なら、スキルLv4まで(素材を使う)')
ok(/足りません/.test(skillUp({}, 'a', 1, { skill: 0 }).error), 'スキル強化素材がゼロなら、断る')
ok(/最大/.test(skillUp({ lv: { a: 50 }, promo: { a: 4 }, skillLv: { a: 10 } }, 'a', 1, srich).error), 'スキルLv10では、できない')
console.log(bad ? `NG ${bad}件` : 'OK: すべて合格'); process.exit(bad ? 1 : 0)
