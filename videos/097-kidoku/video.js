// 097 既読がついてからの3分間
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 映るのはメッセージの画面だけ。それをスポーツ中継の作り（帯・時計・心拍・実況の字幕）で見せる。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, sstep, clamp } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import * as TL from './timeline.js';

const { T, FPS, DUR } = TL;
export const meta = { title: '既読がついてからの3分間', duration: DUR, fps: FPS };
const FONT = '"Noto Sans CJK JP", sans-serif';

function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
// 縁取りのある文字
function stroked(c, text, x, y, size, fill = '#fff', stroke = '#000', lw = 14, align = 'center') {
  c.font = `bold ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'alphabetic';
  c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = stroke; c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y);
}
// 中心 (x, y) を軸に s 倍して描く
function scaled(c, x, y, s, fn) { c.save(); c.translate(x, y); c.scale(s, s); c.translate(-x, -y); fn(); c.restore(); }

// ---------- 背景（中継スタジオふうの濃い青と、ゆっくり流れる斜めの帯） ----------
function background(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1a3a'); g.addColorStop(1, '#05091a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = 0.06; c.fillStyle = '#6fa8ff';
  const off = (t * 40) % 160;
  for (let k = -20; k < 20; k++) { c.beginPath(); const x = k * 160 + off; c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 70 + H * 0.5, H); c.lineTo(x + H * 0.5, H); c.fill(); }
  c.restore();
}

// ---------- 上の帯：LIVE・既読からの経過・時計 ----------
function band(c, t) {
  const k = sstep(T.band, T.band + 0.3, t); if (k <= 0) return;
  c.save(); c.globalAlpha = k; c.translate((1 - k) * -120, 0);
  rrect(c, 30, 160, 1020, 240, 28); c.fillStyle = '#0b0f1c'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#ffe033'; c.stroke();
  // LIVE（赤い丸が点滅）
  rrect(c, 60, 182, 190, 74, 37); c.fillStyle = '#e5242f'; c.fill();
  c.fillStyle = Math.floor(t * 2) % 2 ? '#ffffff' : '#ff9aa0'; c.beginPath(); c.arc(98, 219, 14, 0, TAU); c.fill();
  c.font = `bold 50px ${FONT}`; c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('LIVE', 124, 221);
  c.font = `bold 58px ${FONT}`; c.fillStyle = '#ffffff'; c.textBaseline = 'alphabetic'; c.fillText('既読からの', 62, 318); c.fillText('経過', 62, 380);
  // 時計
  const s = TL.elapsed(t), txt = TL.fmtClock(s);
  // 10秒ごとに少し跳ねる
  const tick = t >= T.read && t <= T.reply ? (s % 10) / 10 : 1;
  scaled(c, 820, 300, 1 + 0.08 * Math.exp(-tick * 6), () => stroked(c, txt, 1020, 360, 190, t >= T.reply ? '#ff5a5a' : '#ffe033', '#000', 16, 'right'));
  c.restore();
}

// ---------- スマホ（架空のメッセージアプリ） ----------
const PX = 200, PY = 430, PW = 680, PH = 1020;
const SX = PX + 22, SY = PY + 22, SW = PW - 44, SH = PH - 44;
function phone(c, t) {
  // 本体
  rrect(c, PX + 14, PY + 18, PW, PH, 78); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
  rrect(c, PX, PY, PW, PH, 78); c.fillStyle = '#23262e'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#4a505c'; c.stroke();
  c.save(); rrect(c, SX, SY, SW, SH, 58); c.clip();
  c.fillStyle = '#f4efe4'; c.fillRect(SX, SY, SW, SH);
  // 見出し：戻る印と相手の名前
  c.fillStyle = '#3a3f6e'; c.fillRect(SX, SY, SW, 130);
  c.fillStyle = '#fff'; c.font = `bold 56px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('‹', SX + 34, SY + 72);
  c.textAlign = 'center'; c.font = `bold 52px ${FONT}`; c.fillText('ミナミ', SX + SW / 2, SY + 75);
  // 日付の札
  rrect(c, SX + SW / 2 - 70, SY + 160, 140, 46, 23); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fill();
  c.fillStyle = '#555'; c.font = `bold 30px ${FONT}`; c.fillText('今日', SX + SW / 2, SY + 184);

  // 自分の吹き出し（右）
  const bx = SX + SW - 30 - 450, by = SY + 236, bw = 450, bh = 220;
  rrect(c, bx, by, bw, bh, 44); c.fillStyle = '#ff7a45'; c.fill();
  c.beginPath(); c.moveTo(bx + bw - 10, by + bh - 40); c.lineTo(bx + bw + 26, by + bh - 6); c.lineTo(bx + bw - 50, by + bh - 14); c.fill();
  c.fillStyle = '#fff'; c.font = `bold 66px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillText('今度、ごはん', bx + 27, by + 94); c.fillText('行きませんか', bx + 27, by + 180);
  // 時刻と既読（吹き出しの左下）
  const rx = bx - 12;
  c.textAlign = 'right'; c.fillStyle = '#777'; c.font = `bold 34px ${FONT}`; c.fillText('21:04', rx, by + bh - 4);
  if (t >= T.read) {
    scaled(c, rx - 60, by + bh - 76, pop(t - T.read) * 1.0, () => {
      c.textAlign = 'right'; c.fillStyle = '#333'; c.font = `bold 58px ${FONT}`; c.fillText('既読', rx, by + bh - 58);
    });
  }
  // 「…」と返信（左）
  const lx = SX + 34, ly = by + bh + 90;
  if (TL.dotsOn(t)) {
    const tin = Math.max(...TL.DOTS_IN.filter(a => a <= t));
    scaled(c, lx, ly + 90, Math.min(1, pop(t - tin) * sstep(tin, tin + 0.12, t)), () => {
      rrect(c, lx, ly, 360, 180, 70); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ddd'; c.stroke();
      for (let i = 0; i < 3; i++) {
        const h = Math.max(0, Math.sin(TAU * 1.6 * (t - tin) - i * 0.9));
        c.fillStyle = h > 0.3 ? '#555' : '#9a9a9a'; c.beginPath(); c.arc(lx + 92 + i * 88, ly + 94 - 26 * h, 30, 0, TAU); c.fill();
      }
    });
  }
  if (t >= T.reply) {
    scaled(c, lx, ly + 110, pop(t - T.reply) * sstep(T.reply, T.reply + 0.1, t), () => {
      rrect(c, lx, ly - 10, 570, 270, 70); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#ccc'; c.stroke();
      c.fillStyle = '#111'; c.font = `bold 168px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText('だれ？', lx + 36, ly + 192);
    });
  }
  // 入力欄
  const iy = SY + SH - 120;
  c.fillStyle = '#fff'; c.fillRect(SX, iy - 20, SW, 140);
  rrect(c, SX + 30, iy, SW - 160, 80, 40); c.fillStyle = '#eeeae0'; c.fill();
  c.fillStyle = '#aaa'; c.font = `bold 36px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('メッセージ', SX + 66, iy + 42);
  c.fillStyle = '#3a3f6e'; c.beginPath(); c.arc(SX + SW - 70, iy + 40, 40, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(SX + SW - 86, iy + 20); c.lineTo(SX + SW - 46, iy + 40); c.lineTo(SX + SW - 86, iy + 60); c.fill();
  c.restore();
  // 既読についた黄色い丸（中継の書きこみ）
  if (t >= T.read && t < T.read + 2.2) {
    const a = sstep(T.read, T.read + 0.35, t), fade = 1 - sstep(T.read + 1.9, T.read + 2.2, t);
    c.save(); c.globalAlpha = fade; c.strokeStyle = '#ffe033'; c.lineWidth = 12; c.lineCap = 'round';
    c.beginPath(); c.ellipse(rx - 60, by + bh - 76, 100, 64, -0.1, -Math.PI / 2, -Math.PI / 2 + TAU * a); c.stroke(); c.restore();
  }
}

// ---------- 心拍の波形（左下） ----------
const g = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));
const wave = u => g(u, 0, 0.012) - 0.25 * g(u, -0.025, 0.01) - 0.35 * g(u, 0.028, 0.012) + 0.14 * g(u, -0.13, 0.03) + 0.26 * g(u, 0.18, 0.045);
function ecg(c, t) {
  const x0 = 26, y0 = 1262, w = 440, h = 200, span = 2.4;
  const last = TL.BEATS.filter(([b]) => b <= t).pop();
  const flat = t >= T.flat;
  const kick = last && !flat ? Math.exp(-(t - last[0]) * 8) : 0;
  rrect(c, x0, y0, w, h, 22); c.fillStyle = '#04140b'; c.fill(); c.lineWidth = 6 + 4 * kick; c.strokeStyle = flat ? '#ff4040' : '#2bd36b'; c.stroke();
  c.save(); rrect(c, x0, y0, w, h, 22); c.clip();
  c.strokeStyle = 'rgba(43,211,107,0.15)'; c.lineWidth = 2;
  for (let gx = x0; gx < x0 + w; gx += 40) { c.beginPath(); c.moveTo(gx, y0); c.lineTo(gx, y0 + h); c.stroke(); }
  for (let gy = y0; gy < y0 + h; gy += 40) { c.beginPath(); c.moveTo(x0, gy); c.lineTo(x0 + w, gy); c.stroke(); }
  // 線
  const base = y0 + 140, amp = 92;
  const near = TL.BEATS.filter(([b]) => b > t - span - 0.4 && b < t + 0.2);
  c.strokeStyle = '#4dff8f'; c.lineWidth = 6; c.lineJoin = 'round'; c.shadowColor = '#4dff8f'; c.shadowBlur = 12;
  c.beginPath();
  for (let px = 0; px <= w; px += 2) {
    const tau = t - span + px / w * span;
    let v = 0; for (const [b, a] of near) if (b <= t) v += a * wave(tau - b);
    v *= 1 - sstep(T.flat, T.flat + 0.35, t);
    const y = clamp(base - amp * v, y0 + 6, y0 + h - 6);
    px ? c.lineTo(x0 + px, y) : c.moveTo(x0 + px, y);
  }
  c.stroke(); c.restore();
  // 心拍数
  const hb = flat ? '--' : String(Math.round(TL.bpm(t)));
  scaled(c, x0 + w - 70, y0 + 44, 1 + 0.25 * kick, () => {
    c.fillStyle = flat ? '#ff4040' : '#ff4d6d'; c.font = `bold 44px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('♥', x0 + w - 118, y0 + 44);
  });
  c.fillStyle = flat ? '#ff4040' : '#4dff8f'; c.font = `bold 52px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(hb, x0 + w - 18, y0 + 46);
}

// ---------- 実況・解説の字幕 ----------
function caption(c, t) {
  const v = TL.VOICE.filter(([a, , , , d]) => t >= a && t < a + d + 0.3).pop(); if (!v) return;
  const [a, who, text] = v, lines = text.split('<br>');
  const jk = who === 'jk';
  const s = 1 + 0.12 * Math.exp(-(t - a) * 14);
  scaled(c, W / 2, 1580, s, () => {
    const tx = 40, ty = 1478;
    rrect(c, tx, ty, 150, 62, 14); c.fillStyle = jk ? '#e5242f' : '#2463d6'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#000'; c.stroke();
    c.fillStyle = '#fff'; c.font = `bold 42px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(jk ? '実況' : '解説', tx + 75, ty + 32);
    const size = lines.length >= 3 ? 58 : 72, lh = size * 1.18;
    const top = lines.length >= 3 ? 1590 : 1610;
    lines.forEach((l, i) => stroked(c, l, W / 2, top + i * lh, size, jk ? '#ffffff' : '#cfe3ff', '#000', 14));
  });
}

export default function ({ ui }) {
  const { ctx: c } = createStage2D();
  function frame(t) {
    background(c, t);
    // 「…」が出た瞬間に画面がゆれる（1秒に12回、すぐ収まる）
    const u = t - T.dots1, sh = u >= 0 ? 26 * Math.exp(-u * 3.5) : 0;
    c.save(); if (sh > 0.5) c.translate(sh * Math.sin(TAU * 12 * u), sh * 0.6 * Math.cos(TAU * 11 * u));
    phone(c, t);
    ecg(c, t);
    c.restore();
    band(c, t);
    caption(c, t);
    ui.title(t, '<b>既読</b>がついてからの<br>3分間', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '既読がついてからの3分間', { from: TL.HEADER[0], to: TL.HEADER[1] });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
