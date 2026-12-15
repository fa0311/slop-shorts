// 099 人生の時間を1日にすると（2D）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, sstep, clamp, lerp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '人生の時間を1日にすると', duration: TL.DUR, fps: TL.FPS };
const { ITEMS, FREE, GROW } = TL;
const F = px => `bold ${px}px "Noto Sans CJK JP"`;
const YEL = '#ffe033';
const CX = 540, CY = 850, R = 515;
const ang = h => -Math.PI / 2 + (h / 24) * TAU;

// 各項目の開始時（時計の上の位置、時間）
const STARTS = ITEMS.reduce((a, it, i) => (a.push(i ? a[i - 1] + ITEMS[i - 1].h : 0), a), []);
const USED = STARTS[ITEMS.length - 1] + ITEMS[ITEMS.length - 1].h;

// 出たあとに少し大きくなって戻る（ポッ）
const pop = (t, s) => { const k = t - s; if (k < 0) return 0; return 1 + 0.25 * Math.exp(-k * 7) * Math.sin(Math.min(k * 14, Math.PI)); };

export default function ({ ui }) {
  const { ctx } = createStage2D();

  // 幅に収まるように字の大きさを下げて、中央に書く
  function text(s, y, px, color, maxW = 1000, scale = 1) {
    ctx.font = F(px);
    const w = ctx.measureText(s).width;
    const k = Math.min(1, maxW / w) * scale;
    ctx.save(); ctx.translate(540, y); ctx.scale(k, k);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.16; ctx.strokeStyle = '#000';
    ctx.strokeText(s, 0, 0); ctx.fillStyle = color; ctx.fillText(s, 0, 0);
    ctx.restore();
  }

  function wedge(h0, h1, r, fill) {
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, r, ang(h0), ang(h1)); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }

  function frame(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d2440'); g.addColorStop(1, '#0c1020');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const cur = [...ITEMS].map((it, i) => i).reverse().find(i => t >= ITEMS[i].S);
    const free = t >= FREE.S;
    // 項目の間も止まらないように、円を 1→1.04 倍にゆっくり拡大する（次の項目で戻る）
    const nextS = cur === undefined ? 0 : (ITEMS[cur + 1] || FREE).S;
    const zoom = free ? 1 + 0.04 * sstep(FREE.S, TL.DUR, t) : cur === undefined ? 1 : 1 + 0.04 * sstep(ITEMS[cur].S + GROW, nextS, t);
    ctx.save(); ctx.translate(CX, CY); ctx.scale(zoom, zoom); ctx.translate(-CX, -CY);

    // 文字盤
    ctx.beginPath(); ctx.arc(CX, CY, R + 14, 0, TAU); ctx.fillStyle = '#0a0d18'; ctx.fill();
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.fillStyle = '#2a3150'; ctx.fill();


    // 残り（自由な時間）が白く光る
    if (free) {
      const k = sstep(FREE.S, FREE.S + 0.6, t), pulse = 0.5 + 0.5 * Math.sin((t - FREE.S) * 5);
      ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 40 + 30 * pulse;
      wedge(USED, USED + (24 - USED) * k, R, `rgba(255,255,255,${0.85 + 0.15 * pulse})`);
      ctx.restore();
    }

    // おうぎ形
    ITEMS.forEach((it, i) => {
      if (t < it.S) return;
      const k = sstep(it.S, it.S + GROW, t), h0 = STARTS[i], h1 = h0 + it.h * k;
      const tiny = it.h < 0.5, active = i === cur && !free;
      const r = R * (active && !tiny ? 1.03 + 0.02 * Math.sin((t - it.S) * 4) : 1) * (active ? pop(t, it.S + GROW) ** 0.2 : 1);
      if (tiny) { // 細すぎるので白い縁をつけて目立たせる
        ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, r + 8, ang(h0) - 0.03, ang(h1) + 0.03); ctx.closePath();
        ctx.fillStyle = '#fff'; ctx.fill();
      }
      wedge(h0, h1, r, it.color);
      ctx.strokeStyle = '#0a0d18'; ctx.lineWidth = 6; ctx.stroke();
      // 中に時間（角度 40° 以上）
      if (it.h * 15 >= 40 && k > 0.8) {
        const m = ang(h0 + it.h / 2);
        ctx.save(); ctx.globalAlpha = sstep(it.S + GROW * 0.8, it.S + GROW, t);
        ctx.font = F(70); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 12; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
        const x = CX + Math.cos(m) * R * 0.64, y = CY + Math.sin(m) * R * 0.64, s = it.time.replace('約', '');
        ctx.strokeText(s, x, y); ctx.fillStyle = '#fff'; ctx.fillText(s, x, y);
        ctx.restore();
      }
    });
    if (free) {
      const m = ang(USED + (24 - USED) / 2), x = CX + Math.cos(m) * R * 0.6, y = CY + Math.sin(m) * R * 0.6;
      ctx.save(); ctx.globalAlpha = sstep(FREE.S + 0.4, FREE.S + 0.7, t);
      ctx.font = F(80); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1d2440'; ctx.fillText('7時間', x, y);
      ctx.restore();
    }

    // 目盛りと数字
    for (let i = 0; i < 24; i++) {
      const a = ang(i), big = i % 6 === 0;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * (R - (big ? 50 : 26)), CY + Math.sin(a) * (R - (big ? 50 : 26)));
      ctx.lineTo(CX + Math.cos(a) * (R - 4), CY + Math.sin(a) * (R - 4));
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = big ? 10 : 5; ctx.stroke();
    }
    if (t < ITEMS[0].S + GROW) {
      ctx.save(); ctx.globalAlpha = 1 - sstep(ITEMS[0].S, ITEMS[0].S + GROW, t);
      ctx.font = F(64); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [0, 6, 12, 18].forEach(i => { const a = ang(i); ctx.fillText(String(i), CX + Math.cos(a) * (R - 100), CY + Math.sin(a) * (R - 100)); });
      ctx.restore();
    }

    // 針（題名の間に1周）
    if (t < TL.HAND[1] + 0.3) {
      const a = ang(24 * clamp((t - TL.HAND[0]) / (TL.HAND[1] - TL.HAND[0]), 0, 1));
      ctx.save(); ctx.globalAlpha = 1 - sstep(TL.HAND[1], TL.HAND[1] + 0.3, t);
      ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + Math.cos(a) * 440, CY + Math.sin(a) * 440);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(CX, CY, 26, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();

    // n／6（左上）
    if (cur !== undefined && !free) {
      const s = pop(t, ITEMS[cur].S);
      ctx.save(); ctx.translate(150, 250); ctx.scale(s, s);
      ctx.font = F(120); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 20; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000';
      const str = `${cur + 1}／6`; ctx.strokeText(str, 0, 0); ctx.fillStyle = YEL; ctx.fillText(str, 0, 0);
      ctx.restore();
    }

    // 項目名と時間
    const lab = free ? FREE : cur !== undefined ? ITEMS[cur] : null;
    if (lab) {
      const s = pop(t, lab.S);
      text(lab.name, lab.sub ? 1430 : 1445, 110, free ? '#fff' : lab.color === YEL ? '#fff' : lab.color, 1000, s);
      text(lab.time, lab.sub ? 1540 : 1575, lab.sub ? 120 : 150, YEL, 1000, s);
      if (lab.sub) text(lab.sub, 1628, 52, '#fff', 1000, 1);
    }
    {
      ctx.font = F(36); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText('数字は目安です', 540, 1694);
    }

    ui.title(t, '人生80年を<br><b>1日</b>にすると', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '最後に残る時間、何時間？', { from: TL.HEADER });
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
