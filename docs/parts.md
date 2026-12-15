# 使える部品

長さの単位は three.js の単位（人物の身長が約3.1）、色は 16進の色コード、時刻は秒です。
実際の使い方は `videos/001-kaiten-sushi/` と、ひな形 `videos/_template3d/` `videos/_template2d/` を見てください。

## 画面の割り付け（1080×1920）

| 範囲（上からの px） | 使い道 |
|---|---|
| 0〜420 | 題名、常時表示の1行、大きな数字 |
| 420〜1300 | 主役を置く場所。字幕を置かない |
| 1300〜1700 | 札、落ちの一言、注記 |
| 1700〜1920 | 使わない（投稿先の画面部品に隠れる） |

## 描画台

### 3D：`lib/stage3d.js`

```js
const stage = createStage();
stage.draw(sc, t, FPS);   // sc = { scene, cam, update(t), samples(t), bloom(t), anchors }
```

- `update(t)`：時刻 t の状態を計算する。
- `samples(t)`：1コマを描く回数。止まった場面 1、普通 8、高速 24〜48。多いほど動きがなめらかにぶれる。
- `bloom(t)`：光のにじみ。普通 0.2、光る物があるとき 0.5、白飛び寸前の演出 1.2。
- `anchors`：吹き出しを出す位置を返す関数の入れ物（例：`{ hero: () => 頭の上の Vector3 }`）。
- 場面を切り替えるときは、場面ごとに `sc` を作り、時刻で選んで `draw` に渡す。

### 2D：`lib/stage2d.js`

```js
const { ctx } = createStage2D();   // 1080x1920 の canvas
```

毎コマ全面を描き直します。2D 物理は `window.Matter`（matter-js）が使えます。
物理は1歩ずつ進める計算なので、**開始時に全コマ分を先に計算して配列にためておき**、`frame(t)` ではその配列から読むだけにします。

## 3D の部品：`lib/parts.js`

| 部品 | 呼び方 | 説明 |
|---|---|---|
| 人物 | `makeFigure({ shirt, skin, cap, chef, sticks })` | 丸い頭と胴の人形。椅子つき。足元が原点、+z 向き。`cap` に色を渡すと帽子、`chef: true` で板前帽、`sticks: true` で箸を持つ |
| 寿司 | `makeSushi(type)` | `maguro` `salmon` `tamago` `ebi` `kappa`。大きさは約 0.27×0.25×0.54 |
| 皿 | `makePlate(縁の色)` | 半径 0.4 |
| 寿司の群れ | `makeSwarm(個数, 種)` | 何百個も描く用。`set(i, 位置, 回転, 拡大率, 皿つきか)` のあと `flush()` |
| 星空 | `makeStars(個数, 種, 半径)` | 宇宙の背景 |
| 地球 | `makeEarth(太陽の向き)` | 半径 10。`halves[0]` `halves[1]` を上下にずらすと真っ二つになる（断面つき） |
| 光 | `lights(scene, stage, { amb, sun, pos, range, env, size })` | 場面に必ず1回。`amb` 0.5、`sun` 1.5 から始める。`range` は影が届く範囲 |
| 材質 | `M(色, { roughness, metalness })` | |
| 形 | `mesh(形状, 材質, 影を落とすか)` | `new THREE.Mesh` の短縮形 |
| 絵柄 | `canvasTex(幅, 高さ, 描く関数, [繰り返し数])` | canvas に描いた絵を貼る（床の木目、看板、窓など） |
| 座標 | `V3(x, y, z)` | `new THREE.Vector3` の短縮形 |

`makeFigure` が返すもの：`g`（全体）、`inner`（椅子を除く体。傾けるのはここ）、`head`、`eyes`（2個）、`mouth`、`armR` `armL`（肩を軸に回る。`rotation.x` を負にすると前に上がる）、`cap`、`tip`（箸の先の位置）、`stool`。
表情は `eyes` と `mouth` の `scale` で作ります（驚き：目を 1.6 倍、口を縦に 2 倍。がっかり：目の縦を 0.2 倍）。

一覧にない物は、three.js の基本図形（`BoxGeometry` `SphereGeometry` `CylinderGeometry` `CapsuleGeometry` `TorusGeometry`、角を丸めた `RoundedBoxGeometry`）を組み合わせて、動画のフォルダの中で作ります。

## 字幕：`ui`（`lib/ui.js`）

毎コマ、表示したい部品を時刻 t つきで呼びます。呼ばなかった部品はそのコマでは消えます。

| 部品 | 呼び方 | 置き場所と見た目 |
|---|---|---|
| 題名 | `ui.title(t, html, { from, to })` | 上部に大きく3行まで。`<br>` で改行、`<b>` で黄色。既定は 0〜1.7秒 |
| 常時表示の1行 | `ui.header(t, 文言, { from, to })` | 最上部に小さく。題名が消えたあとも残す。20文字まで |
| 大きな数字 | `ui.counter(t, { pill, label, num, unit, color, popAt })` | 上部。`pill` は赤い丸札、`popAt` は数字が変わった時刻 |
| 札 | `ui.stamp(t, [[時刻, 文言, 秒数]])` | 下寄りの黄色い札。9文字まで。秒数の既定は 1.15 |
| 吹き出し | `ui.bubble(t, [[開始, 終了, 文言]], 位置, cam, 枠)` | 人物の頭上。枠は 0 か 1（同時に2つまで）。8文字まで |
| 注記 | `ui.note(t, 文言, 開始, 終了)` | 下寄りに小さく |
| 大きな一言 | `ui.big(t, [[開始, 終了, 文言, 型]])` | 落ち用。型は `joy`（黄・大・4文字まで）、`sad`（白・8文字まで）、`plain`（白・7文字まで） |
| 白フラッシュ | `ui.flash(t, 時刻, { pre, post })` | 場面転換や衝撃に |
| 暗転 | `ui.fade(t, 時刻, 半幅)` | 場面転換と動画の終わりに |

字幕は、文字数×0.06秒（最低0.5秒）より短いと検査で落ちます。

## 音：`Synth`（`lib/synth.mjs`）

`audio.mjs` は `export default function (s) { ... }` の形で、`s` のメソッドを呼びます。音量 `v` は省略できます。

| 名前 | 呼び方 | 聞こえ方と使いどころ |
|---|---|---|
| チーン | `s.ding(t, 周波数, v)` | 鈴。数が増える、周回、得点。回を追うごとに `220 * 2 ** (i / 12)` で半音ずつ上げると盛り上がる |
| ドッ | `s.kick(t, v)` | 低い打撃。拍、着地 |
| ドーン | `s.boom(t, v)` | 爆発、衝撃、場面転換 |
| シュッ | `s.swish(t, v, 長さ)` | 空振り、素早い動き |
| ゴッ | `s.thud(t, v)` | 物が当たる、落ちる |
| ボヨン | `s.bonk(t, v)` | はじかれる |
| ポッ | `s.pop(t, v)` | つかむ、出現 |
| ピロリン | `s.jingle(t, v)` | 成功 |
| てれれれ〜 | `s.sadTrombone(t, v)` | 失敗の落ち（約1.5秒） |
| 持続音 | `s.tone(開始, 長さ, 時刻→周波数, 時刻→音量, 倍音数)` | モーター、上昇音。周波数を上げ続けると緊張が高まる |
| 和音 | `s.pad(開始, 長さ, [周波数...], v)` | 静かな場面の下敷き |
| 雑音 | `s.noise(開始, 長さ, v, 経過秒→こもり具合, 経過秒→音量)` | 風、ざわめき。こもり具合は 0.02（低くこもる）〜0.6（シャー） |
| 自由 | `s.add(開始, 長さ, (経過秒, 時刻) => 値)` | 上にない音を式で書く |

声の読み上げはまだ用意していません。せりふは吹き出しで出します。

## 小さな関数：`lib/util.js`

`clamp(x, a, b)`、`lerp(a, b, k)`、`sstep(a, b, x)`（a から b の間で 0→1）、`bump(t, 中心, 幅)`（山形）、`rng(種)`（決まった乱数）、`fmtJP(数)`（「3万9322」「12億8849万」）、`TAU`。
