// 007 もしも npm install のたび node_modules が本当に重くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, fmtJP, lerp, clamp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも npm install のたび node_modules が本当に重くなったら', duration: TL.DUR, fps: TL.FPS };

const MONO = '"Noto Sans Mono CJK JP", monospace';
const DEG = Math.PI / 180;

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

// ============ 重さの表示（2^n kg。1000kg 以上は t。1億t 以上は BigInt で上2つの単位） ============
const UNITS = [[10n ** 20n, '垓'], [10n ** 16n, '京'], [10n ** 12n, '兆'], [10n ** 8n, '億'], [10n ** 4n, '万']];
function weight(n) {
  const kg = 2n ** BigInt(n);
  if (kg < 1000n) return [String(kg), 'kg'];
  const tons = kg / 1000n;
  if (tons < 10n ** 8n) return [fmtJP(Number(kg) / 1000), 't'];
  const i = UNITS.findIndex(([u]) => tons >= u), [u, name] = UNITS[i], [u2, name2] = UNITS[i + 1];
  return [`${tons / u}${name}${(tons % u) / u2}${name2}`, 't'];
}

// ============ 端末（場面 A・B） ============
const TERM = { x: 90, y: 450, w: 900, h: 270, r: 20, pad: 30, lh: 74, font: 48 };
function drawTerminal(ctx, t) {
  rrect(ctx, TERM.x, TERM.y, TERM.w, TERM.h, TERM.r); ctx.fillStyle = '#0d1117'; ctx.fill();
  const n = TL.nAt(t);
  const lines = ['$ ' + TL.TYPE.text.slice(0, TL.typed(t))];
  if (t >= TL.DEP_LINE_AT) lines.push('+ is-number (is-odd が使う)');
  if (n >= 1) lines.push(`added ${n} packages`);
  ctx.font = `bold ${TERM.font}px ${MONO}`; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillStyle = '#3fb950';
  lines.slice(-3).forEach((s, i) => ctx.fillText(s, TERM.x + TERM.pad, TERM.y + TERM.pad + 4 + i * TERM.lh));
}

// ============ ノートPC：底 220×14、画面 200×140 を左端から 105度立てる ============
// (cx, by) は底の中心・下端
function drawLaptop(ctx, cx, by) {
  const x0 = cx - 110, top = by - 14, lean = 140 * Math.tan(15 * DEG);
  ctx.fillStyle = '#2b3340';
  ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x0 + 200, top); ctx.lineTo(x0 + 200 - lean, top - 140); ctx.lineTo(x0 - lean, top - 140); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9ced6'; ctx.fillRect(x0, top, 220, 14);
}

// ============ 場面 A：部屋と机 ============
const DESK = { cx: 600, top: 1000, w: 600, th: 30, legW: 24, legH: 240, legIn: 30 };
const FLOOR = { y: 1240, h: 60 };
const CRACKS = (() => { const r = rng(11); return Array.from({ length: 6 }, (_, i) => { const s = i % 2 ? 1 : -1; return [s * (40 + r() * 150), 10 + r() * 50]; }); })();

const sagAt = n => (n >= TL.SAG.fromN ? TL.SAG.perN * (n - 5) : 0);

function drawLeg(ctx, x, dir, deg) {
  ctx.save(); ctx.translate(x, DESK.top); ctx.rotate(dir * deg * DEG);
  ctx.fillStyle = '#b98552'; ctx.fillRect(-DESK.legW / 2, 0, DESK.legW, DESK.legH); ctx.restore();
}

function drawDesk(ctx, t, n) {
  const half = DESK.w / 2, xl = DESK.cx - half + DESK.legIn, xr = DESK.cx + half - DESK.legIn;
  const legDeg = n >= TL.LEGS_OPEN.n ? TL.LEGS_OPEN.deg : 0;
  drawLeg(ctx, xl, 1, legDeg); drawLeg(ctx, xr, -1, legDeg);
  ctx.fillStyle = '#b98552';
  if (t >= TL.BREAK.at) {
    // 中央で2つに折れ、左右が 25度ずつ下へ（脚の上を軸に回る）
    for (const [px, dir, x0, x1] of [[xl, 1, DESK.cx - half, DESK.cx], [xr, -1, DESK.cx, DESK.cx + half]]) {
      ctx.save(); ctx.translate(px, DESK.top); ctx.rotate(dir * TL.BREAK.deg * DEG);
      ctx.fillRect(x0 - px, 0, x1 - x0, DESK.th); ctx.restore();
    }
    return;
  }
  // 中央が下へたわむ放物線
  const d = sagAt(n), y = x => DESK.top + d * (1 - ((x - DESK.cx) / half) ** 2);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const x = DESK.cx - half + (DESK.w * i) / 40; ctx.lineTo(x, y(x)); }
  for (let i = 40; i >= 0; i--) { const x = DESK.cx - half + (DESK.w * i) / 40; ctx.lineTo(x, y(x) + DESK.th); }
  ctx.closePath(); ctx.fill();
}

function drawEngineer(ctx, t) {
  const hx = 260, hy = 900;
  ctx.fillStyle = '#444'; ctx.fillRect(hx - 60, 1100, 120, 20); ctx.fillRect(hx - 10, 1120, 20, FLOOR.y - 1120);
  rrect(ctx, hx - 45, 940, 90, 160, 30); ctx.fillStyle = '#5b6ee1'; ctx.fill();
  // 腕：机の上へ。5.2秒からは上げたまま
  const up = t >= TL.BREAK.at;
  const arms = up ? [[hx - 25, 965, hx - 55, 850], [hx + 25, 965, hx + 55, 850]] : [[hx - 25, 965, 350, 985], [hx + 25, 965, 375, 985]];
  ctx.strokeStyle = '#5b6ee1'; ctx.lineWidth = 22; ctx.lineCap = 'round';
  for (const [a, b, c, d] of arms) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  circle(ctx, hx, hy, 40, '#f1c9a5');
}

function drawRoom(ctx, t) {
  const n = TL.nAt(t);
  ctx.fillStyle = '#e9e4d8'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#8a6a4a'; ctx.fillRect(0, FLOOR.y, W, FLOOR.h);
  const fx = DESK.cx;
  if (t >= TL.FLOOR_HIT) {
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [dx, dy] of CRACKS) { ctx.beginPath(); ctx.moveTo(fx, FLOOR.y); ctx.lineTo(fx + dx, FLOOR.y + dy); ctx.stroke(); }
  }
  if (t >= TL.FLOOR_THROUGH) { ctx.fillStyle = '#2a2018'; ctx.fillRect(fx - 120, FLOOR.y, 240, FLOOR.h); }
  drawEngineer(ctx, t);
  drawDesk(ctx, t, n);
  const by = t < TL.FALL.at ? DESK.top + sagAt(n) : DESK.top + sagAt(TL.LEGS_OPEN.n) + TL.FALL.k * (t - TL.FALL.at) ** 2;
  drawLaptop(ctx, fx, by);
  drawTerminal(ctx, t);
}

// ============ 場面 B：ビルの断面 ============
const PC_B = { x: 540, y: 900 };
const speed = TL.BUILDING.storey / TL.BUILDING.per;
const floorY = (k, t) => PC_B.y + TL.BUILDING.storey * k - speed * (t - TL.SCENE.B);
const floorT = k => TL.SCENE.B + TL.BUILDING.per * k;   // 床 k を突き破る時刻（n = 11 + k）
const DEBRIS = (() => { const r = rng(23); return Array.from({ length: 6 }, () => ({ vx: (r() - 0.5) * 900, vy: 100 + r() * 400, rot: (r() - 0.5) * 12 })); })();
const PEOPLE = [{ desk: 100, person: 260 }, { desk: 860, person: 820 }];

function drawPerson(ctx, x, fy) {
  ctx.fillStyle = '#5b6ee1'; ctx.fillRect(x - 25, fy - 8 - 80, 50, 80);
  const hx = x, hy = fy - 8 - 80 - 26;
  circle(ctx, hx, hy, 26, '#f1c9a5');
  // 頭が PC のほうを向く（目を PC の方向へずらす）
  const a = Math.atan2(PC_B.y - hy, PC_B.x - hx), ex = hx + 10 * Math.cos(a), ey = hy + 10 * Math.sin(a);
  const px = -Math.sin(a) * 8, py = Math.cos(a) * 8;
  circle(ctx, ex + px, ey + py, 4, '#222'); circle(ctx, ex - px, ey - py, 4, '#222');
}

function drawBuilding(ctx, t) {
  ctx.fillStyle = '#cfd6de'; ctx.fillRect(0, 0, W, H);
  const k0 = Math.floor((t - TL.SCENE.B) / TL.BUILDING.per) - 6;
  for (let k = k0; k <= k0 + 12; k++) {
    const fy = floorY(k, t); if (fy < -300 || fy > H + 300) continue;
    for (const p of PEOPLE) { ctx.fillStyle = '#b98552'; ctx.fillRect(p.desk, fy - 8 - 60, 120, 60); drawPerson(ctx, p.person, fy); }
    ctx.fillStyle = '#6b737d';
    if (t >= floorT(k)) { ctx.fillRect(0, fy - 8, PC_B.x - 130, 16); ctx.fillRect(PC_B.x + 130, fy - 8, W - PC_B.x - 130, 16); }
    else ctx.fillRect(0, fy - 8, W, 16);
    const tau = t - floorT(k);
    if (tau >= 0 && tau < TL.BUILDING.debrisLife) {
      for (const d of DEBRIS) {
        ctx.save(); ctx.translate(PC_B.x + d.vx * tau, fy + d.vy * tau + 1200 * tau * tau); ctx.rotate(d.rot * tau);
        ctx.fillRect(-18, -8, 36, 16); ctx.restore();
      }
    }
  }
  drawLaptop(ctx, PC_B.x, PC_B.y + 77);
  drawTerminal(ctx, t);
}

// ============ 場面 C：地球の断面 ============
const EARTH = { x: 540, y: 900, layers: [[TL.EARTH_R, '#6b4a2e'], [380, '#d9622b'], [220, '#f2a83b'], [90, '#ffe27a']] };
const STARS_C = (() => { const r = rng(5); return Array.from({ length: 200 }, () => [r() * W, r() * H, 1 + r() * 2]); })();
// 地表のビル：穴からの角度（度）、幅、高さ
const TOWERS = [[-19, 26, 40], [-11, 22, 58], [-5, 20, 32], [7, 24, 50], [14, 22, 38]];
// 穴のふちから吹き出す粒：左右のふち、横へのずれ、周期のずれ
const SPARKS = (() => { const r = rng(31); return Array.from({ length: TL.HOLE.sparks }, (_, i) => ({ side: i % 2 ? 1 : -1, dx: 10 + r() * 30, ph: i / TL.HOLE.sparks })); })();

function drawEarth(ctx, t) {
  ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
  for (const [x, y, r] of STARS_C) circle(ctx, x, y, r, '#fff');
  const s = 1 - clamp((t - TL.SHRINK.from) / (TL.SHRINK.to - TL.SHRINK.from));
  for (const [r, c] of EARTH.layers) circle(ctx, EARTH.x, EARTH.y, r * s, c);
  const top = EARTH.y - TL.EARTH_R * s;
  const py = EARTH.y - (TL.EARTH_R - TL.sinkDepth(t)) * s;
  // 層の境目を通るたび、白い輪が外へ広がって消える
  TL.BORDER.radii.forEach((r, i) => {
    const k = (t - TL.BORDER_T[i]) / TL.BORDER.life; if (k < 0 || k >= 1) return;
    ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(EARTH.x, EARTH.y, (r + TL.BORDER.grow * k) * s, 0, TAU); ctx.stroke();
  });
  // 通った跡の黒い穴
  const hw = TL.HOLE.w / 2 * Math.max(s, 0.3);
  ctx.fillStyle = '#000'; ctx.fillRect(EARTH.x - hw, top, hw * 2, py - top);
  // 地表のビル：穴へ向かって傾く
  const tilt = TL.TILT.deg * clamp((t - TL.TILT.from) / (TL.TILT.to - TL.TILT.from)) * DEG;
  ctx.fillStyle = '#9aa4b0';
  for (const [deg, w, h] of TOWERS) {
    const a = (deg - 90) * DEG, bx = EARTH.x + TL.EARTH_R * s * Math.cos(a), by = EARTH.y + TL.EARTH_R * s * Math.sin(a);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a + Math.PI / 2 - Math.sign(deg) * tilt); ctx.scale(s, s);
    ctx.fillRect(-w / 2, -h, w, h + 4); ctx.restore();
  }
  // 穴のふちから橙の粒が上へ吹き出す（0.5秒ごとに繰り返す）
  if (t >= TL.SINK.from) {
    for (const p of SPARKS) {
      const k = ((t - TL.SINK.from) / TL.HOLE.sparkLife + p.ph) % 1;
      ctx.globalAlpha = 1 - k;
      circle(ctx, EARTH.x + p.side * (hw + p.dx * k), top - TL.HOLE.sparkRise * k * s, TL.HOLE.sparkR * Math.max(s, 0.3), TL.HOLE.sparkColor);
    }
    ctx.globalAlpha = 1;
  }
  if (t >= TL.GLOW.from) {
    const r = lerp(TL.GLOW.r0, TL.GLOW.r1, clamp((t - TL.GLOW.from) / (TL.GLOW.to - TL.GLOW.from)));
    const g = ctx.createRadialGradient(EARTH.x, py, 0, EARTH.x, py, r);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(EARTH.x, py, r, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#fff'; ctx.fillRect(EARTH.x - 10, py - 6, 20, 12);
}

// ============ 場面 D：ブラックホール ============
const BH = { x: 540, y: 900, r: 60, rx: 160, ry: 45, lw: 14, rim: 3 };
const STARS_D = (() => { const r = rng(9); return Array.from({ length: 400 }, () => [80 + r() * 1100, r() * TAU, 1 + r() * 2]); })();
const BODIES = [{ r0: 400, a0: Math.atan2(200, 346), size: 26, color: '#9a9a9a' }, { r0: 520, a0: Math.atan2(-260, -450), size: 90, color: '#ffd23f' }];
const RING_LEN = TAU * Math.sqrt((BH.rx ** 2 + BH.ry ** 2) / 2);

function drawRing(ctx, t) {
  ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = BH.lw; ctx.setLineDash([RING_LEN / 12 - 20, 20]);
  ctx.lineDashOffset = -RING_LEN * TL.RING_RPS * t;
  ctx.beginPath(); ctx.ellipse(BH.x, BH.y, BH.rx, BH.ry, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  // 輪の内側の白い縁
  const d = BH.lw / 2 + BH.rim / 2;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = BH.rim;
  ctx.beginPath(); ctx.ellipse(BH.x, BH.y, BH.rx - d, BH.ry - d, 0, 0, TAU); ctx.stroke();
}

function drawSpace(ctx, t) {
  ctx.fillStyle = TL.SPACE_BG; ctx.fillRect(0, 0, W, H);
  if (t < TL.SUCK.to) {   // 15.6秒からは星が消え、ブラックホールと輪だけ
    const k = sstep(TL.SUCK.from, TL.SUCK.to, t);
    for (const [r0, a0, s] of STARS_D) { const r = r0 * (1 - k), a = a0 + TL.SUCK.turns * TAU * k; circle(ctx, BH.x + r * Math.cos(a), BH.y + r * Math.sin(a), s, '#fff'); }
    const kb = sstep(TL.SUCK_BODIES.from, TL.SUCK_BODIES.to, t);
    for (const b of BODIES) { const r = b.r0 * (1 - kb), a = b.a0 + TL.SUCK.turns * TAU * kb; circle(ctx, BH.x + r * Math.cos(a), BH.y + r * Math.sin(a), b.size * (1 - kb), b.color); }
  }
  drawRing(ctx, t);
  circle(ctx, BH.x, BH.y, BH.r, '#000');
  // 輪の手前側（下半分）を穴の上に描き直す
  ctx.save(); ctx.beginPath(); ctx.rect(0, BH.y, W, H); ctx.clip(); drawRing(ctx, t); ctx.restore();
}

const COUNTER = { font: 190, w: 760 };   // 数字の既定の大きさと、数字の欄に使ってよい幅（px）

export default function ({ ui }) {
  const { ctx } = createStage2D();

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (t < TL.SCENE.B) drawRoom(ctx, t);
    else if (t < TL.SCENE.C) drawBuilding(ctx, t);
    else if (t < TL.SCENE.D) {
      const amp = lerp(TL.SHAKE.amp0, TL.SHAKE.amp, clamp((t - TL.SHAKE.from) / (TL.SHAKE.full - TL.SHAKE.from)));
      ctx.translate(amp * Math.sin(TAU * TL.SHAKE.hz * (t - TL.SHAKE.from)), 0);
      drawEarth(ctx, t);
    } else drawSpace(ctx, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 題名の2行目が画面幅からはみ出すので、題名だけ字を小さくする
    ui.el.title.style.fontSize = '76px';
    ui.title(t, 'もしも npm install のたび<br><b style="font-size:84px">node_modulesが本当に</b><br>重くなったら', TL.TITLE);
    ui.header(t, 'node_modulesが本当に重い', TL.HEADER);
    const n = TL.nAt(t);
    if (t >= TL.COUNTER.from && t < TL.COUNTER.to && n >= 1) {
      const [num, unit] = weight(n);
      const color = n >= TL.COUNTER.whiteFrom ? '#ffffff' : n >= TL.COUNTER.redFrom ? '#ff4d4d' : '#ffe033';
      ui.counter(t, { pill: `${n}個目`, label: '重さ', num, unit, color, popAt: TL.N_T[n] });
      // 「1547垓4250京」のような長い数字が画面からはみ出さないよう、文字数に応じて小さくする
      ui.el.counter.querySelector('.num').style.fontSize = Math.min(COUNTER.font, Math.floor(COUNTER.w / num.length)) + 'px';
    }
    ui.stamp(t, TL.STAMPS);
    ui.note(t, ...TL.NOTE);
    for (const at of TL.FLASHES) ui.flash(t, at);
    ui.fade(t, TL.DARK.to, TL.DARK.to - TL.DARK.from);
  }
  return { frame };
}
