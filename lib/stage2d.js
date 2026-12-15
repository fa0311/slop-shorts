// 2D の描画台。1080x1920 の canvas を1枚用意するだけ。3D を使わない動画（クイズ、架空の画面、2D物理など）用。
export const W = 1080, H = 1920;
export function createStage2D() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; document.getElementById('stage2d').appendChild(c);
  return { canvas: c, ctx: c.getContext('2d') };
}
