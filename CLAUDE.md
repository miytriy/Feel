# Feel 開発メモ(Claudeへの指示)

- 返信は簡潔な日本語。仮定は明示し、未確認のことは正直に書く。mainへ直接push。pushの前に必ず `git fetch origin` して `origin/main` にrebase。`git stash` は使わない。
- コミットメッセージの末尾に `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` と `Claude-Session: <セッションURL>` を付ける。
- **エフェクト・アニメーションは、すべて `web/EFFECTS.md` の規約に従う(過去のものも、これから作るものも)。** 高画質・高フレームレート(60fps以上)が必須。
- **画面から出て戻ってきたとき、タブ・選択項目は「最後に選んでいたもの」に戻す(先頭に戻さない)。** タブや選択の状態は `useState` ではなく、`web/src/ui.js` の `useRemembered(key, 初期値)` を使う。新しい画面でも同じ。
- **キーボードは「人事」の動きが基準: Enter で1つ奥の層へ、Esc・Backspace で1つ手前へ戻り、押す前の項目にカーソルが戻る(keys.js が全画面で自動でやる)。** キーボード操作は `web/src/keys.js` の `ACTIONS` に足す。** 画面の中では `useHotkey(id, fn)`。キーは設定の「コンフィグ」で変えられ、ログイン中はアカウント(`/api/keys`)に保存される。新しい画面の「閉じる・戻る」ボタンには `aria-label="閉じる"` か `"戻る"` を付ける(Esc・Backspace がそれを押す)。
- **演出の表示・消し方・残す仕組み(`BattleScreen.jsx` の `LINGER_MS` / `sessRef` / `summonSeenRef` / `lingerRef`、各演出コンポーネントの key・tick)を触ったら、必ず `node web/tools/fxcheck/check.mjs` を流す。** 「1つの出来事 = 1回の演出」(右の召喚物だけ流し直される・全体攻撃の最後の1体だけ流れ直す、などの再発)を調べる。新しい演出を足したら、`tools/fxcheck/check.mjs` に数える項目も足す。
