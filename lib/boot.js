// page.html?v=<動画のフォルダ名> で開くと、その動画を読み込んで window.renderFrame(コマ番号) を用意する
import { createUI } from './ui.js';
const id = new URLSearchParams(location.search).get('v');
const mod = await import(`../videos/${id}/video.js`);
const ui = createUI();
const video = await mod.default({ ui });
const { duration, fps = 30 } = mod.meta;
window.meta = { ...mod.meta, fps };
window.renderFrame = f => { const t = f / fps; ui.begin(); video.frame(t); ui.end(t, fps); };
window.report = () => ui.report(fps);
await document.fonts.ready;
window.ready = true;
