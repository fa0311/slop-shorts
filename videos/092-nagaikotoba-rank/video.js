// 092 言うのに時間がかかる言葉ランキング（2D）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, sstep, clamp, lerp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '言うのに時間がかかる言葉ランキング', duration: TL.DUR, fps: TL.FPS };
const { RANKS, DAY, HOUR, MIN } = TL;
const F = px => `bold ${px}px "Noto Sans CJK JP"`;
const YEL = '#ffe033';

// 時刻 t の順位（題名の間は null）
const rankAt = t => [...RANKS].reverse().find(r => t >= r.S) || null;
const talking = t => TL.TALK.some(([a, b]) => t >= a && t < b);
const talkStart = t => (TL.TALK.find(([a, b]) => t >= a && t < b) || [0])[0];

// 時計の数字の書き方
const pad = n => String(Math.floor(n)).padStart(2, '0');
function fmtClock(v) {
  if (v < MIN) return v.toFixed(1) + '秒';
  if (v < HOUR) return `${Math.floor(v / MIN)}分${pad(v % MIN)}秒`;
  if (v < DAY) return `${Math.floor(v / HOUR)}時間${pad((v / MIN) % 60)}分`;
  return `${Math.floor(v / DAY).toLocaleString()}日${pad((v / HOUR) % 24)}時間`;
}

export default function ({ ui }) {
  const { ctx } = createStage2D();

  // ---------- 背景：暗い舞台と回る光の筋 ----------
  function drawBg(t, r) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b1440'); g.addColorStop(1, '#0b0a1e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cy = r ? r.y : 700, gold = r && r.n === 1;
    ctx.save(); ctx.translate(540, cy); ctx.rotate(t * 0.25);
    for (let i = 0; i < 16; i++) {
      ctx.rotate(TAU / 16);
      ctx.fillStyle = i % 2 ? (gold ? 'rgba(255,200,60,.16)' : 'rgba(120,110,255,.13)') : 'rgba(255,255,255,.04)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1500, -150); ctx.lineTo(1500, 150); ctx.fill();
    }
    ctx.restore();
    const sp = ctx.createRadialGradient(540, cy, 40, 540, cy, 620);
    sp.addColorStop(0, gold ? 'rgba(255,220,120,.35)' : 'rgba(170,160,255,.28)'); sp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
    // 舞台の床
    ctx.fillStyle = '#3a2412'; ctx.fillRect(0, 1560, W, H - 1560);
    ctx.fillStyle = '#5a381c'; for (let i = 0; i < 6; i++) ctx.fillRect(0, 1560 + i * 64, W, 6);
    ctx.fillStyle = '#e8b04a'; ctx.fillRect(0, 1552, W, 12);
  }

  // ---------- 順位の札（上） ----------
  function drawBadge(t, r) {
    const tau = t - r.S, s = tau < 0.25 ? lerp(1.6, 1, sstep(0, 0.25, tau)) : 1 + 0.03 * Math.sin(t * 4);
    const gold = r.n === 1;
    ctx.save(); ctx.translate(540, 262); ctx.scale(s, s);
    // リボン
    ctx.fillStyle = gold ? '#b8860b' : '#9b1c24';
    ctx.beginPath(); ctx.moveTo(-330, -60); ctx.lineTo(-420, 0); ctx.lineTo(-330, 60); ctx.lineTo(330, 60); ctx.lineTo(420, 0); ctx.lineTo(330, -60); ctx.fill();
    ctx.fillStyle = gold ? '#f5c518' : '#e5484d'; ctx.strokeStyle = '#000'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.roundRect(-300, -88, 600, 176, 40); ctx.fill(); ctx.stroke();
    ctx.font = F(130); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 16; ctx.strokeStyle = '#000'; ctx.strokeText(`第${r.n}位`, 0, 6);
    ctx.fillStyle = '#fff'; ctx.fillText(`第${r.n}位`, 0, 6);
    ctx.restore();
  }

  // ---------- 中央の言葉（言えた分だけ黄色になる） ----------
  function fillAt(t, r) {
    let p = 0;
    for (const [a, b, f0, f1] of r.fill) if (t >= a) p = lerp(f0, f1, clamp((t - a) / (b - a)));
    return p;
  }
  function drawWord(t, r) {
    const p = fillAt(t, r), lh = r.size * 1.25;
    // 2位は「す」のたびに言葉が震える
    let shake = 0; for (const s of r.shakes || []) shake += 14 * bump(t, s + 0.08, 0.12) * Math.sin((t - s) * 70);
    const pop = lerp(1.25, 1, sstep(r.S, r.S + 0.2, t));
    ctx.save(); ctx.translate(540 + shake, r.y); ctx.scale(pop, pop);
    ctx.font = F(r.size); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    let idx = 0;
    r.lines.forEach((line, li) => {
      const chars = [...line], ws = chars.map(c => ctx.measureText(c).width), tw = ws.reduce((a, b) => a + b, 0);
      const x0 = -tw / 2, y = (li - (r.lines.length - 1) / 2) * lh;
      let px = 0; chars.forEach((c, i) => { px += ws[i] * clamp(p - (idx + i)); });
      ctx.lineWidth = r.size * 0.16; ctx.strokeStyle = '#000'; ctx.strokeText(line, x0, y);
      ctx.fillStyle = '#fff'; ctx.fillText(line, x0, y);
      if (px > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x0, y - r.size, px, r.size * 2); ctx.clip(); ctx.fillStyle = YEL; ctx.fillText(line, x0, y); ctx.restore(); }
      idx += chars.length;
    });
    ctx.restore();
  }

  // ---------- 話し手（左下）：丸い顔の人と、マイク ----------
  function drawSpeaker(t, r) {
    const cx = 270, cy = 1250, R = 165;
    const swim = r && r.swim && t >= r.swim[0] && t < r.swim[1];
    const sweat = r && r.sweat && t >= r.sweat[0];
    const blush = r && r.n === 2 ? sstep(16.3, 18.0, t) : 0;
    const sway = swim ? 10 * Math.sin(TAU * 1.2 * t) : 0;
    // 胴（青い服と首）
    ctx.fillStyle = '#e9b98f'; ctx.fillRect(cx - 45, cy + 120, 90, 90);
    ctx.fillStyle = '#2f6fd6'; ctx.strokeStyle = '#000'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(cx - 200, 1760); ctx.quadraticCurveTo(cx - 200, cy + 190, cx, cy + 185); ctx.quadraticCurveTo(cx + 200, cy + 190, cx + 200, 1760); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(cx - 50, cy + 186); ctx.lineTo(cx, cy + 250); ctx.lineTo(cx + 50, cy + 186); ctx.fill();
    // 頭
    ctx.save(); ctx.translate(cx + sway, cy);
    ctx.fillStyle = '#f6cfa6'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.stroke();
    // 髪（黒い短髪）
    ctx.fillStyle = '#2a1d16'; ctx.beginPath(); ctx.arc(0, 0, R, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(0, -R * 0.45, -R * 0.99, -R * 0.15); ctx.fill();
    // 耳
    ctx.fillStyle = '#f0c29a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.98, 10, 22, 34, 0, 0, TAU); ctx.fill(); }
    // 目：4位は泳ぐ、3位は横を見る
    let ex = 0, ey = 0;
    if (swim) { ex = 22 * Math.sin(TAU * 2.2 * t); ey = 8 * Math.sin(TAU * 1.3 * t); }
    if (sweat) ex = 20 * Math.sin(TAU * 0.6 * (t - r.sweat[0]));
    if (r && r.n === 2 && t >= 18.3) ex = 24;
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(s * 58, -10, 34, 40, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 58 + ex, -6 + ey, 18, 0, TAU); ctx.fill();
    }
    // まゆ
    ctx.strokeStyle = '#2a1d16'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    const worry = swim || sweat ? 1 : 0;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 30, -64 - worry * 10); ctx.lineTo(s * 88, -64 + worry * 6); ctx.stroke(); }
    // ほお
    if (blush > 0) { ctx.fillStyle = `rgba(255,80,90,${0.55 * blush})`; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 92, 48, 34, 20, 0, 0, TAU); ctx.fill(); } }
    // 口：話している間はぱくぱく（1秒に7回）
    const open = talking(t) ? 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * 7 * (t - talkStart(t)))) : 0;
    ctx.fillStyle = '#7a1f22'; ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
    if (open > 0.05) { ctx.beginPath(); ctx.ellipse(0, 82, 36, 6 + 30 * open, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(-34, 84); ctx.quadraticCurveTo(0, worry ? 74 : 98, 34, 84); ctx.stroke(); }
    // 汗
    if (sweat) {
      for (let i = 0; i < 2; i++) {
        const ph = ((t - r.sweat[0]) * 0.7 + i * 0.5) % 1, sx = 120 + i * 18, sy = -60 + ph * 140;
        ctx.globalAlpha = 1 - ph; ctx.fillStyle = '#7fd3ff'; ctx.beginPath(); ctx.moveTo(sx, sy - 28); ctx.quadraticCurveTo(sx + 20, sy, sx, sy + 12); ctx.quadraticCurveTo(sx - 20, sy, sx, sy - 28); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    // マイク（スタンドつき）
    ctx.strokeStyle = '#888'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(cx + 150, 1760); ctx.lineTo(cx + 150, 1470); ctx.lineTo(cx + 95, 1400); ctx.stroke();
    ctx.fillStyle = '#333'; ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(cx + 85, 1385, 34, 44, -0.6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#666'; ctx.lineWidth = 3; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + 70 + i * 10, 1358 + i * 8); ctx.lineTo(cx + 100 + i * 10, 1400 + i * 8); ctx.stroke(); }
  }

  // ---------- ストップウォッチ（右下。題名の間は中央に大きく） ----------
  function drawWatch(t) {
    const k = sstep(TL.TITLE[1] - 0.3, TL.TITLE[1] + 0.2, t);
    const cx = lerp(540, 790, k), cy = lerp(840, 1320, k), R = lerp(330, 235, k);
    const { v, run, stopped } = TL.clockAt(t);
    const r = rankAt(t), dq = r && r.dq && t >= r.dq;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(R / 235, R / 235);
    // つまみ（動き出し・止まりの瞬間に押し込まれる）
    let press = 0; if (r) { press += bump(t, r.clock[0], 0.08); if (r.clock[1] !== null) press += bump(t, r.clock[1], 0.08); }
    ctx.fillStyle = '#c9ccd4'; ctx.strokeStyle = '#000'; ctx.lineWidth = 8;
    ctx.fillRect(-26, -275 + 14 * press, 52, 46); ctx.strokeRect(-26, -275 + 14 * press, 52, 46);
    ctx.beginPath(); ctx.roundRect(-60, -300 + 14 * press, 120, 36, 12); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(0.75); ctx.fillRect(-18, -262, 36, 30); ctx.strokeRect(-18, -262, 36, 30); ctx.restore();
    // 外枠と文字盤
    ctx.fillStyle = '#d8dbe2'; ctx.beginPath(); ctx.arc(0, 0, 235, 0, TAU); ctx.fill(); ctx.lineWidth = 10; ctx.stroke();
    ctx.fillStyle = '#fbfbf7'; ctx.beginPath(); ctx.arc(0, 0, 205, 0, TAU); ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * TAU, l = i % 5 ? 14 : 30;
      ctx.strokeStyle = '#222'; ctx.lineWidth = i % 5 ? 3 : 7;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * (195 - l), -Math.cos(a) * (195 - l)); ctx.lineTo(Math.sin(a) * 195, -Math.cos(a) * 195); ctx.stroke();
    }
    // 数字の窓
    const txt = fmtClock(v), on = run || stopped;
    ctx.fillStyle = '#10141c'; ctx.beginPath(); ctx.roundRect(-175, 20, 350, 120, 20); ctx.fill();
    let fs = 96; ctx.font = F(fs); while (ctx.measureText(txt).width > 320 && fs > 30) { fs -= 4; ctx.font = F(fs); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = dq ? '#777' : stopped ? YEL : on ? '#7dffa0' : '#5a6a60'; ctx.fillText(txt, 0, 84);
    // 針：1周60秒。速すぎるときは扇形でぶれを見せる
    const a = v / 60 * TAU;
    const speed = r && r.n === 1 && t > TL.WARP[1][0] ? 1 : 0;
    if (speed) { ctx.fillStyle = 'rgba(229,72,77,.35)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 185, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-Math.sin(a) * 30, Math.cos(a) * 30); ctx.lineTo(Math.sin(a) * 180, -Math.cos(a) * 180); ctx.stroke();
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- 2位：吹き出しと失格の札 ----------
  function drawSukiBubble(t) {
    const cur = [...TL.SUKI_BUBBLE].reverse().find(([ts]) => t >= ts);
    if (!cur) return;
    const lines = cur[1].filter(Boolean);
    ctx.font = F(70); const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 90, h = 40 + lines.length * 92;
    const x = 540 - w / 2, y = 830;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 40); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(300, y + h - 4); ctx.lineTo(250, y + h + 60); ctx.lineTo(370, y + h - 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(298, y + h - 12, 76, 12);
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, 540, y + 66 + i * 92));
  }
  function drawDQ(t, at) {
    const tau = t - at; if (tau < 0) return;
    const s = lerp(2.2, 1, sstep(0, 0.18, tau));
    ctx.save(); ctx.translate(540, 640); ctx.rotate(-0.12); ctx.scale(s, s);
    ctx.fillStyle = '#d81e2c'; ctx.strokeStyle = '#000'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.roundRect(-330, -170, 660, 340, 30); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(-300, -140, 600, 280, 20); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = F(170); ctx.fillText('失格', 0, -30);
    ctx.font = F(72); ctx.fillText('記録なし', 0, 100);
    ctx.restore();
  }

  // ---------- 1位：日めくり ----------
  const ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function dateOf(days) { let d = 90 + Math.floor(days); d %= 365; let m = 0; while (d >= ML[m]) { d -= ML[m]; m++; } return [m + 1, d + 1]; }
  function drawPage(x, y, w, h, days) {
    const [m, d] = dateOf(days);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d81e2c'; ctx.beginPath(); ctx.roundRect(x, y, w, h * 0.24, [18, 18, 0, 0]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = F(h * 0.15); ctx.fillText(`${m}月`, x + w / 2, y + h * 0.125);
    ctx.fillStyle = '#111'; ctx.font = F(h * 0.56); ctx.fillText(String(d), x + w / 2, y + h * 0.62);
  }
  function drawCalendar(t, r) {
    const w = 360, h = 360, x = 540 - w / 2, y = 660;
    const { v } = TL.clockAt(t), days = v / DAY;
    // 台紙と金具
    ctx.fillStyle = '#6b4a2b'; ctx.strokeStyle = '#000'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.roundRect(x - 30, y - 50, w + 60, h + 80, 20); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bbb'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(540 + s * 110, y - 18, 14, 0, TAU); ctx.fill(); ctx.stroke(); }
    // 残りの紙の厚み
    ctx.fillStyle = '#ddd'; ctx.fillRect(x + 6, y + h - 4, w - 12, 14);
    drawPage(x, y, w, h, days);
    // めくれて飛んでいく紙。めくる速さは見て分かる 1秒に12枚まで
    const t0 = TL.WARP[1][0] - 0.3; if (t > t0) {
      const rate = lerp(3, 12, sstep(t0, TL.CAL_LABELS[0][0], t)), ph = (t - t0) * rate;
      for (let j = 0; j < 5; j++) {
        const age = (ph % 1 + j) / rate; if (age > (t - t0)) continue;
        const fx = x - age * 2600, fy = y - age * 500 + age * age * 3000, rot = -age * 9;
        if (age > 0.45) continue;
        ctx.save(); ctx.translate(fx + w / 2, fy + h / 2); ctx.rotate(rot); ctx.scale(1 - age * 0.4, 1 - age * 0.4);
        drawPage(-w / 2, -h / 2, w, h, Math.max(0, days - (j + 1) * Math.max(1, days / 400)));
        ctx.restore();
      }
    }
    // 経過の札（3日、1か月、5年）
    const lab = [...TL.CAL_LABELS].reverse().find(([ts]) => t >= ts);
    if (lab) {
      const s = lerp(1.8, 1, sstep(lab[0], lab[0] + 0.15, t));
      ctx.save(); ctx.translate(880, 860); ctx.rotate(0.12); ctx.scale(s, s);
      ctx.font = F(130); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 22; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
      ctx.strokeText(lab[1], 0, 0); ctx.fillStyle = YEL; ctx.fillText(lab[1], 0, 0);
      ctx.restore();
    }
  }
  function drawNotYet(t) {
    const tau = t - TL.NOT_YET; if (tau < 0) return;
    const s = lerp(1.6, 1, sstep(0, 0.18, tau));
    ctx.save(); ctx.translate(540, 1050); ctx.rotate(-0.05); ctx.scale(s, s);
    ctx.font = F(100); const w = ctx.measureText('まだ来ていません').width + 100;
    ctx.fillStyle = '#ffe033'; ctx.strokeStyle = '#111'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.roundRect(-w / 2 + 12, -70 + 14, w, 140, 22); ctx.fillStyle = '#111'; ctx.fill();
    ctx.fillStyle = YEL; ctx.beginPath(); ctx.roundRect(-w / 2, -70, w, 140, 22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('まだ来ていません', 0, 4);
    ctx.restore();
  }

  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';

  function frame(t) {
    const r = rankAt(t);
    drawBg(t, r);
    if (r) {
      drawBadge(t, r);
      if (r.n === 1) drawCalendar(t, r);
      drawWord(t, r);
      if (r.n === 2) { drawSukiBubble(t); drawDQ(t, r.dq); }
    }
    drawSpeaker(t, r);
    drawWatch(t);
    if (r && r.n === 1) drawNotYet(t);
    ui.title(t, '言うのに時間がかかる<br><b>言葉ランキング</b>', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '言うのに時間がかかる言葉ランキング', { from: TL.HEADER });
    for (const rr of RANKS) ui.flash(t, rr.S, { pre: 0.04, post: 0.2 });
  }
  return { frame };
}
