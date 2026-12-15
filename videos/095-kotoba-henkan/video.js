// 095 予測変換だけで謝罪文を書く。架空のメッセージアプリの入力画面を 2D で描く。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, sstep, clamp, lerp } from '../../lib/util.js';
import { DUR, FPS, T, PRESS, SEND_CANDS } from './timeline.js';

export const meta = { title: '予測変換だけで謝罪文を書く', duration: DUR, fps: FPS };

const F = px => `bold ${px}px "Noto Sans CJK JP"`;
const IN = { x: 30, w: 880, bottom: 1100, tx: 64, maxW: 820, fs: 80, lh: 100, pad: 22 };
const CAND = { y: 1115, h: 125 };
const KB = { y: 1250, rows: [1262, 1374, 1486, 1598], rh: 104, cols: [[8, 168], [176, 416], [424, 664], [672, 912], [920, 1072]] };
const KEYS = [['←', 'あ', 'か', 'さ', '削除'], ['戻す', 'た', 'な', 'は', '空白'], ['ABC', 'ま', 'や', 'ら', '改行'], ['あA1', '゛゜', 'わ', '、。?!', '']];
const keyCenter = (r, c) => [(KB.cols[c][0] + KB.cols[c][1]) / 2, KB.rows[r] + KB.rh / 2];
const KEY_MA = keyCenter(2, 1);
const CAND_L = [180, CAND.y + CAND.h + 14];
const SENT = { right: 1040, fs: 60, lh: 76, maxW: 760 };
const PARTNER = { x: 150, w: 660, h: 244, fs: 72, minTop: 310 };

export default function ({ ui }) {
  const { ctx } = createStage2D();

  const rrect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  // 1文字ずつ測って折り返す。各行の文字列と、全体の中での開始位置を返す
  function wrap(text, fs, maxW) {
    ctx.font = F(fs); const lines = []; let cur = '', start = 0;
    for (let i = 0; i < text.length; i++) {
      if (cur && ctx.measureText(cur + text[i]).width > maxW) { lines.push({ s: cur, at: start }); start = i; cur = ''; }
      cur += text[i];
    }
    if (cur || !lines.length) lines.push({ s: cur, at: start });
    return lines;
  }

  // 時刻 t までに押した結果の文と、最後に足した文字の範囲
  function typed(t) {
    let s = '', last = null, prev = '';
    for (const e of PRESS) {
      if (e.t > t) break;
      if (e.replace) s = s.slice(0, s.length - prev.length);
      last = { a: s.length, b: s.length + e.add.length, t: e.t, compose: !!e.key };
      s += e.add; prev = e.add;
    }
    return { s, last };
  }
  const FULL = typed(99).s;
  const fullLines = wrap(FULL, IN.fs, IN.maxW).length;
  const fieldTop = n => IN.bottom - (IN.pad * 2 + n * IN.lh);
  const SEND_BTN = [985, IN.bottom - 52];

  function cands(t) {
    if (t >= T.send + 0.15) return { list: [], at: T.send };
    if (t >= T.sendCands) return { list: SEND_CANDS, at: T.sendCands };
    let e = null; for (const p of PRESS) if (p.t <= t) e = p;
    return e ? { list: e.next, at: e.t + 0.05 } : { list: [], at: 0 };
  }

  // 指の位置（時刻・x・y の点を、なめらかにつなぐ）
  const KF = [[0, 560, 2150], [T.fingerIn, 560, 2150], [1.45, ...KEY_MA], [1.75, ...KEY_MA], [2.45, ...CAND_L],
    [T.toSend[0], ...CAND_L], [T.toSend[1], ...SEND_BTN], [T.backToCand[0], ...SEND_BTN], [T.backToCand[1], ...CAND_L],
    [T.send + 0.2, ...CAND_L], [T.send + 0.8, 620, 2150]];
  function fingerPos(t) {
    for (let i = 0; i < KF.length - 1; i++) {
      const [t0, x0, y0] = KF[i], [t1, x1, y1] = KF[i + 1];
      if (t < t1) { const k = sstep(t0, t1, t); return [lerp(x0, x1, k), lerp(y0, y1, k)]; }
    }
    const l = KF[KF.length - 1]; return [l[1], l[2]];
  }
  const TAPS = [...PRESS.map(p => p.t), T.send];

  // 吹き出しの縦の位置。送る前は「上の帯と入力らんの間」の真ん中、送ったあとは下から積む
  function layout(t) {
    const sentLines = wrap(FULL, SENT.fs, SENT.maxW); ctx.font = F(SENT.fs);
    const sw = Math.max(...sentLines.map(l => ctx.measureText(l.s).width)) + 64, sh = 44 + sentLines.length * SENT.lh;
    const n = t >= T.send ? 1 : wrap(typed(t).s, IN.fs, IN.maxW).length, ft = fieldTop(n);
    const before = Math.max(PARTNER.minTop, (290 + ft - PARTNER.h) / 2);
    const k = sstep(T.send, T.send + T.sendAnim, t);
    const typingTop = fieldTop(1) - 30 - 100, sentTop = typingTop - 30 - sh, afterP = sentTop - 30 - PARTNER.h;
    return { k, partnerTop: lerp(Math.max(PARTNER.minTop, before), afterP, k), sentLines, sw, sh, sentTop: lerp(fieldTop(fullLines), sentTop, k), typingTop };
  }

  function drawBg(t, L) {
    ctx.fillStyle = '#172030'; ctx.fillRect(0, 0, W, H);
    // 相手の吹き出し
    const py = L.partnerTop;
    ctx.fillStyle = '#7d8aa0'; ctx.beginPath(); ctx.arc(84, py + 46, 42, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = F(40); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('部', 84, py + 48);
    ctx.fillStyle = '#36404f'; rrect(PARTNER.x, py, PARTNER.w, PARTNER.h, 40); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = F(PARTNER.fs); ctx.textAlign = 'left';
    ctx.fillText('今日の遅刻の件、', PARTNER.x + 40, py + 76); ctx.fillText('説明してください', PARTNER.x + 40, py + 168);
  }

  function drawBar() {
    ctx.fillStyle = '#172030'; ctx.fillRect(0, 0, W, 160);
    ctx.fillStyle = '#9aa6b8'; ctx.font = F(34); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText('18:12', 44, 40);
    ctx.strokeStyle = '#9aa6b8'; ctx.lineWidth = 3; rrect(960, 26, 64, 30, 6); ctx.stroke(); ctx.fillStyle = '#9aa6b8'; ctx.fillRect(966, 32, 36, 18);
    ctx.fillStyle = '#222c3c'; ctx.fillRect(0, 160, W, 130);
    ctx.fillStyle = '#dfe5ee'; ctx.font = F(80); ctx.fillText('‹', 40, 222);
    ctx.fillStyle = '#7d8aa0'; ctx.beginPath(); ctx.arc(170, 225, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = F(44); ctx.textAlign = 'center'; ctx.fillText('部', 170, 227);
    ctx.textAlign = 'left'; ctx.font = F(60); ctx.fillText('部長', 240, 225);
    ctx.fillStyle = '#9aa6b8'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(1020, 191 + i * 34, 6, 0, TAU); ctx.fill(); }
  }

  function drawInput(t) {
    const sent = t >= T.send;
    const { s, last } = sent ? { s: '', last: null } : typed(t);
    const lines = wrap(s, IN.fs, IN.maxW), top = fieldTop(lines.length);
    ctx.fillStyle = '#273246'; rrect(IN.x, top, IN.w, IN.bottom - top, 44); ctx.fill();
    ctx.strokeStyle = '#4a5870'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = F(IN.fs); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const ly = i => top + IN.pad + IN.lh / 2 + i * IN.lh;
    if (!s) { ctx.fillStyle = '#6c7890'; ctx.font = F(56); ctx.fillText('メッセージ', IN.tx, ly(0)); ctx.font = F(IN.fs); }
    // 足したばかりの文字に黄色い下地（未確定の「も」は下線）
    if (last) {
      const age = t - last.t, k = last.compose && age < 1.0 ? 1 : 1 - sstep(0.15, 0.6, age);
      if (k > 0) lines.forEach((l, i) => {
        const a = Math.max(last.a, l.at) - l.at, b = Math.min(last.b, l.at + l.s.length) - l.at;
        if (b <= a) return;
        const x1 = IN.tx + ctx.measureText(l.s.slice(0, a)).width, x2 = IN.tx + ctx.measureText(l.s.slice(0, b)).width;
        if (last.compose) { ctx.fillStyle = '#ffe033'; ctx.fillRect(x1, ly(i) + 46, x2 - x1, 6); }
        else { ctx.fillStyle = `rgba(255,224,51,${0.45 * k})`; rrect(x1 - 4, ly(i) - 50, x2 - x1 + 8, 100, 10); ctx.fill(); }
      });
    }
    ctx.fillStyle = '#fff';
    lines.forEach((l, i) => ctx.fillText(l.s, IN.tx, ly(i)));
    // カーソル
    if ((t * 2) % 1 < 0.6) {
      const l = lines[lines.length - 1], cx = IN.tx + (s ? ctx.measureText(l.s).width : 0) + 4;
      ctx.fillStyle = '#8fb4ff'; ctx.fillRect(cx, ly(lines.length - 1) - 44, 5, 88);
    }
    // 送信ボタン
    ctx.fillStyle = '#5b5bd6'; ctx.beginPath(); ctx.arc(SEND_BTN[0], SEND_BTN[1], 52, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.moveTo(SEND_BTN[0] - 22, SEND_BTN[1] - 24); ctx.lineTo(SEND_BTN[0] + 28, SEND_BTN[1]); ctx.lineTo(SEND_BTN[0] - 22, SEND_BTN[1] + 24); ctx.lineTo(SEND_BTN[0] - 12, SEND_BTN[1]); ctx.closePath(); ctx.fill();
  }

  function drawCands(t) {
    ctx.fillStyle = '#1f2838'; ctx.fillRect(0, CAND.y, W, CAND.h);
    ctx.fillStyle = '#3a465a'; ctx.fillRect(360, CAND.y + 20, 3, CAND.h - 40); ctx.fillRect(720, CAND.y + 20, 3, CAND.h - 40);
    // 押した瞬間、左のますが明るくなる
    for (const p of TAPS) {
      const d = t - p; if (p === PRESS[0].t || d < -0.05 || d > 0.2) continue;
      ctx.fillStyle = `rgba(143,180,255,${0.45 * (1 - clamp(d / 0.2, 0, 1))})`; ctx.fillRect(0, CAND.y, 360, CAND.h);
    }
    const { list, at } = cands(t), pop = 0.7 + 0.3 * sstep(0, 0.12, t - at);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    list.forEach((w, i) => {
      let fs = 66; ctx.font = F(fs); const mw = ctx.measureText(w).width; if (mw > 330) fs = Math.floor(fs * 330 / mw);
      ctx.save(); ctx.translate(180 + i * 360, CAND.y + 54); ctx.scale(pop, pop);
      ctx.font = F(fs); ctx.fillStyle = i === 0 ? '#ffffff' : '#c3cbd8'; ctx.fillText(w, 0, 2); ctx.restore();
    });
  }

  function drawKeyboard(t) {
    ctx.fillStyle = '#10151f'; ctx.fillRect(0, KB.y, W, H - KB.y);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    KEYS.forEach((row, r) => row.forEach((k, c) => {
      if (!k) return;
      const [x0, x1] = KB.cols[c], side = c === 0 || c === 4;
      const hit = k === 'ま' && t >= PRESS[0].t - 0.05 && t < PRESS[0].t + 0.25;
      ctx.fillStyle = hit ? '#5a6a86' : side ? '#232b3a' : '#2c3546'; rrect(x0, KB.rows[r], x1 - x0, KB.rh, 14); ctx.fill();
      ctx.fillStyle = side ? '#aeb8c8' : '#eef2f7'; ctx.font = F(side ? 34 : 54); ctx.fillText(k, (x0 + x1) / 2, KB.rows[r] + KB.rh / 2 + 2);
    }));
    // 「ま」を押して「も」の拡大表示
    const d = t - PRESS[0].t;
    if (d >= 0 && d < 0.45) {
      const [x, y] = KEY_MA, s = 0.8 + 0.2 * sstep(0, 0.08, d);
      ctx.save(); ctx.translate(x, y - 150); ctx.scale(s, s);
      ctx.fillStyle = '#5b5bd6'; rrect(-90, -90, 180, 180, 24); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = F(120); ctx.fillText('も', 0, 6); ctx.restore();
    }
  }

  function drawSent(t, L) {
    if (t < T.send) return;
    const { k, sentLines: lines, sw: w, sh: h } = L;
    const x = SENT.right - w, y = L.sentTop;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 3);
    ctx.fillStyle = '#5b5bd6'; rrect(x, y, w, h, 36); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = F(SENT.fs); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l.s, x + 32, y + 22 + SENT.lh / 2 + i * SENT.lh));
    ctx.restore();
    // 既読
    if (t >= T.read) {
      const s = 0.6 + 0.4 * sstep(0, 0.12, t - T.read);
      ctx.save(); ctx.translate(x - 20, y + h - 30); ctx.scale(s, s);
      ctx.fillStyle = "#cfd6e0"; ctx.font = F(56); ctx.textAlign = 'right'; ctx.fillText('既読', 0, 0); ctx.restore();
    }
    // 相手が入力中の「…」
    const on = T.typing.find(([a, b]) => t >= a && t < b);
    if (on) {
      const s = sstep(on[0], on[0] + 0.12, t), by = L.typingTop;
      ctx.save(); ctx.translate(150, by); ctx.scale(s, s);
      ctx.fillStyle = '#36404f'; rrect(0, 0, 220, 100, 40); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const ph = (t * 2.2 - i * 0.18) % 1, up = ph < 0.4 ? Math.sin(ph / 0.4 * Math.PI) : 0;
        ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * up})`; ctx.beginPath(); ctx.arc(60 + i * 50, 50 - 14 * up, 14, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFinger(t) {
    if (t < T.fingerIn) return;
    let [x, y] = fingerPos(t);
    if (t > T.toSend[1] && t < T.backToCand[0]) { x += 6 * Math.sin(TAU * 9 * t); y += 4 * Math.sin(TAU * 7 * t + 1); }
    // 押した所に波紋
    for (const p of TAPS) {
      const d = t - p; if (d < 0 || d > 0.4) continue;
      const [px, py] = p === PRESS[0].t ? KEY_MA : CAND_L;
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - d / 0.4)})`; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(px, py, 50 + d * 220, 0, TAU); ctx.stroke();
    }
    let press = 0; for (const p of TAPS) press = Math.max(press, 1 - clamp(Math.abs(t - p) / 0.09, 0, 1));
    const r = 50 * (1 - 0.18 * press);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(x + 6, y + 8, r, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.28 + 0.3 * press})`; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
  }

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const z = 1 + (T.zoom - 1) * (sstep(...T.zoomIn, t) - sstep(...T.zoomOut, t));
    const cx = IN.tx + IN.maxW / 2 - 4, cy = (fieldTop(fullLines) + IN.bottom) / 2;
    ctx.setTransform(z, 0, 0, z, cx - cx * z, cy - cy * z);
    const L = layout(t);
    drawBg(t, L); drawSent(t, L); drawBar(); drawInput(t); drawCands(t); drawKeyboard(t); drawFinger(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ui.title(t, '<b>予測変換だけ</b>で<br>謝罪文を書く');
    ui.header(t, '予測変換だけで謝罪文を書く');
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
