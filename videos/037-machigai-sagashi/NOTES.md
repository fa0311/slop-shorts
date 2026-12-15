# 037 メモ

## 共通部品にしたいもの

- `stage.js` の `drawSplit(parts, t, fps, { samples, bloom, bg })`：`lib/stage3d.js` の写しに、1コマの中で複数の場面を画面の別々の範囲（viewport）に描く関数を足したもの。上下2枚の間違い探しのような分割画面に使える。場面ごとに光と影が別になる。
