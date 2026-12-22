// 演出の画像を、先に読み込んで「保持」しておく。
// 保持しないと、先読みした画像がメモリから捨てられ(特にスマホ)、最初の表示のとき読み込み・デコードをやり直す。
// そのあいだ演出の時計だけが進み、演出の最初のほうが映らずに飛んで見える。ここで参照を持ち続けて、捨てられないようにする。
const HELD = new Map()
export function hold(url) {
  if (typeof Image === 'undefined' || HELD.has(url)) return HELD.get(url)
  const i = new Image()
  i.decoding = 'sync' // 描くときに待たされないよう、デコード済みで置く
  i.src = url
  HELD.set(url, i)
  if (i.decode) i.decode().catch(() => {})
  return i
}
export function holdAll(urls) { urls.forEach(hold) }
