// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 21.1;

export const TITLE = { from: 0, to: 1.7 };

// 再生バー：左端 x0、幅 w、太さ h、つまみの半径 r
export const BAR = { x0: 90, w: 900, y: 1520, h: 10, r: 22 };

// 1. 5 → 1（1秒ごと）
export const COUNT = [[0, 5], [1.8, 4], [2.8, 3], [3.8, 2], [4.8, 1]];
// 2. 半分ずつ：k 回目（1〜10）は 5.5 + 0.7×(k−1) 秒、値は 0.5^k
export const HALF = Array.from({ length: 10 }, (_, i) => [5.5 + 0.7 * i, 0.5 ** (i + 1)]);
// 3. 震えて 3 に戻る。3,4,5,8 のあとは前の2つを足した数（0.4秒ごと）
export const SHAKE = { from: 12.1, to: 12.6, hz: 12, amp: 12 };
export const GROW = [3, 4, 5, 8, 13, 21, 34, 55].map((v, i) => [12.6 + 0.4 * i, v]);
// 4. つまみが落ちる → 跳ね回る → カピバラの頭に乗る
export const FALL = 15.8;
export const LAND = 18.9;
export const ZERO = 19.6;            // 残り時間が 0 になる
export const END_TEXT = 20.6;        // 「終わりです」
export const MORE_TEXT = 20.9;       // 「まだ見て」0.2秒で切れる

// カピバラのまばたき（0.14秒）
export const BLINKS = [3.2, 8.0, 13.2, 17.0, 19.1];
export const BLINK_LEN = 0.14;

// 時刻 t の残り時間 [値, 変わった時刻]。値が null は「？」
const EVENTS = [...COUNT, ...HALF, ...GROW, [FALL, null], [ZERO, 0]];
export function remain(t) { let hit = EVENTS[0]; for (const e of EVENTS) if (t >= e[0]) hit = e; return { v: hit[1], at: hit[0] }; }
export const CHANGES = EVENTS.map(e => e[0]).filter(x => x > 0);

// つまみとバーの右端の x。数字が変わるたびに 0.25秒かけて動く
const PX_PER_SEC = 120;
function layout(v, at) {
  if (at < GROW[0][0]) return { knob: BAR.x0 + BAR.w * (1 - 0.04 * v), end: BAR.x0 + BAR.w };
  const knob = BAR.x0 + 720 * 5 / (5 + v);
  return { knob, end: Math.max(BAR.x0 + BAR.w, knob + v * PX_PER_SEC) };
}
const STEPS = [...COUNT, ...HALF, ...GROW];
export function barAt(t) {
  let i = 0; for (let j = 0; j < STEPS.length; j++) if (t >= STEPS[j][0]) i = j;
  const cur = layout(STEPS[i][1], STEPS[i][0]); if (i === 0) return cur;
  const prev = layout(STEPS[i - 1][1], STEPS[i - 1][0]);
  const x = Math.min(1, (t - STEPS[i][0]) / 0.25), k = x * x * (3 - 2 * x);
  return { knob: prev.knob + (cur.knob - prev.knob) * k, end: prev.end + (cur.end - prev.end) * k };
}

// つまみの跳ね回り。先に 1/600 秒刻みで計算して配列にためる
export const BALL = { r: 28, g: 3400, kick: 2700, vx0: 260, vx: 950, floor: 1700, rest: [645, 832] };
const SIM_DT = 1 / 600;
export const SIM = (() => {
  const r = BALL.r, pts = [], hits = [];
  let x = barAt(FALL).knob, y = BAR.y, vx = BALL.vx0, vy = 0, t = FALL, first = true, arc = null;
  while (t < LAND + 0.01) {
    pts.push([t, x, y]);
    if (arc) { const tau = t - arc.t0; x = arc.x0 + arc.vx * tau; y = arc.y0 + arc.vy * tau + 0.5 * BALL.g * tau * tau; t += SIM_DT; continue; }
    vy += BALL.g * SIM_DT; x += vx * SIM_DT; y += vy * SIM_DT; t += SIM_DT;
    if (y > BALL.floor - r) {
      y = BALL.floor - r; vy = -BALL.kick; if (first) { vx = -BALL.vx; first = false; } hits.push(t);
      // 最後の床の跳ねから、頭の上へ放物線で落とす
      if (t > LAND - 1.4) {
        const T = LAND - t, [x1, y1] = BALL.rest;
        arc = { t0: t, x0: x, y0: y, vx: (x1 - x) / T, vy: (y1 - y - 0.5 * BALL.g * T * T) / T };
      }
    }
    if (x < r) { x = r; vx = -vx; hits.push(t); }
    if (x > 1080 - r) { x = 1080 - r; vx = -vx; hits.push(t); }
  }
  return { pts, hits };
})();
export const BOUNCES = SIM.hits;
export function ballAt(t) {
  if (t >= LAND) return BALL.rest;
  const i = Math.max(0, Math.min(SIM.pts.length - 1, Math.round((t - FALL) / SIM_DT)));
  return [SIM.pts[i][1], SIM.pts[i][2]];
}
