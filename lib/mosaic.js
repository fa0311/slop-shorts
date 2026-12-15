// 隠し絵。たくさん並べた物（傘、人、タイルなど）の色分けで、引いて見ると文字や絵が浮かぶようにする。
// どちらも「左上から右へ、上から下へ」の順の配列を返す。添字は 行×cols + 列。

// 文字の隠し絵。lines は行ごとの文字列（例：['114', '514']）。返り値は true/false の配列（true が文字の部分）
export function textMask(lines, cols, rows, { font = 'bold', pad = 0.06 } = {}) {
  const c = document.createElement('canvas'); c.width = cols; c.height = rows; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, cols, rows); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lh = rows * (1 - pad * 2) / lines.length;
  lines.forEach((s, i) => {
    let size = lh * 1.1; g.font = `${font} ${size}px "Noto Sans CJK JP"`;
    const w = g.measureText(s).width, max = cols * (1 - pad * 2); if (w > max) { size *= max / w; g.font = `${font} ${size}px "Noto Sans CJK JP"`; }
    g.fillText(s, cols / 2, rows * pad + lh * (i + 0.5));
  });
  const d = g.getImageData(0, 0, cols, rows).data, out = new Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) out[i] = d[i * 4] > 110;
  return out;
}

// 画像の隠し絵。private/ にある画像を cols×rows に縮め、各マスの色（0xRRGGBB）の配列を返す。await して使う。
// name は private/ の中のファイル名（private/ はリポジトリに入らない）。ファイルがなければ null を返す。
// 例：const grid = await imageGrid('004-mosaic.png', 60, 90); if (grid) { ... } else { ... }
export async function imageGrid(name, cols, rows) {
  if (!(window.__private || []).includes(name)) return null;
  const img = new Image(); img.src = new URL('../private/' + name, import.meta.url).href; await img.decode();
  const c = document.createElement('canvas'); c.width = cols; c.height = rows; const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0, cols, rows);
  const d = g.getImageData(0, 0, cols, rows).data, out = new Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) out[i] = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
  return out;
}
