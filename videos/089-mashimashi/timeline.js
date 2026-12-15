// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.8;
export const TITLE = [0, 1.7], HEADER = [1.5, DUR];

// 声。客は zundamon 1.3、店主は zundamon-tsun 1.2（長さは tools/say.mjs で測った値）
export const V_KYAKU = { voice: 'zundamon', speed: 1.3 };
export const V_TENSHU = { voice: 'zundamon-tsun', speed: 1.2 };

// せりふ：[開始, 字幕の終わり, 話す人, 字幕, 読み上げ]
export const LINES = [
  [0.3, 1.5, '店主', 'ニンニク入れますか', 'ニンニク入れますか'],   // 1.00秒
  [1.6, 2.7, '客', 'ヤサイマシで', 'ヤサイマシで'],                 // 0.70秒
  [3.1, 4.6, '客', 'あ、マシマシで', 'あ、マシマシで'],             // 1.35秒
  [15.2, 16.1, '店主', '以上で', '以上で'],                         // 0.50秒
  [16.3, 17.1, '客', '…はい', 'はい'],                              // 0.26秒
  [18.0, 19.1, '店主', '麺は下です', '麺は下です'],                 // 0.78秒
];

// 「マシマシ…」の連呼。短い声を並べ、だんだん速くする。
// 長さの見積り：「マシマシ」は 0.69/速さ 秒、「マシマシマシ」は 0.96/速さ 秒（測った値から）
export const CHANT0 = 4.9, CHANT_END = 14.6;
export const CHANT = [];
{
  let t = CHANT0, k = 0;
  while (t < CHANT_END - 0.2) {
    const speed = Math.min(2.3, 1.3 + 0.14 * k), text = k === 0 ? 'マシマシマシ' : 'マシマシ';
    const dur = (k === 0 ? 0.96 : 0.69) / speed;
    CHANT.push({ t: +t.toFixed(3), speed, text, n: text.length / 2 });
    t += dur + 0.03; k++;
  }
}
export const CHANT_STOP = (() => { const c = CHANT.at(-1); return c.t + (c.n === 3 ? 0.96 : 0.69) / c.speed + 0.03; })();

// 場面。in：店の中（客の後ろから）、out：店の外、sky：雲の上、in2：店の中（最後）
export const CUT = { out: 8.0, sky: 11.2, in2: 14.4 };
export const FLASHES = [CUT.out, CUT.sky, CUT.in2];

// もやしの山の高さ（m）。盛った時刻と高さ。brief の数字はこの6つ：15cm、30cm、1m、4m、300m、8km
export const P1 = 2.5, P2 = 4.5;            // ヤサイマシ → 15cm、マシマシ → 30cm
export const LAND = [                        // 連呼の途中でこの時刻に着く高さ
  [5.8, 1], [7.0, 4], [10.2, 300], [12.0, 8000],
];
// 盛る時刻（連呼の1区切りごとに1回）。8km に着いたら止める
export const POURS = [];
POURS.push({ t: P1, m: 0.15 }, { t: P2, m: 0.3 });
{
  const keys = [[P2, 0.3], ...LAND];
  for (const c of CHANT) {
    if (c.t > LAND.at(-1)[0] + 0.01) break;
    if (LAND.some(([t]) => Math.abs(t - c.t) < 0.15)) continue;
    // 時刻で対数を補間（区切りの時刻が着く時刻を越えたら、その高さに合わせる）
    let i = 0; while (i < keys.length - 2 && c.t >= keys[i + 1][0]) i++;
    const [ta, ma] = keys[i], [tb, mb] = keys[i + 1];
    const k = Math.min(1, (c.t - ta) / (tb - ta));
    POURS.push({ t: c.t, m: ma * (mb / ma) ** k });
  }
  // 着く時刻ちょうどにも盛る（数字が出る瞬間に山が変わるように）
  for (const [t, m] of LAND) POURS.push({ t, m });
  POURS.sort((a, b) => a.t - b.t);
}
// 時刻 t の高さ（m）と、最後に盛った時刻
export function heightAt(t) {
  let m = 0, at = -9, prev = 0;
  for (const p of POURS) if (t >= p.t) { prev = m; m = p.m; at = p.t; }
  return { m, at, prev };
}
// 丸札に出す数字（brief の数字だけ）
export const SIGN = [[P1, '15', 'cm'], [P2, '30', 'cm'], [5.8, '1', 'm'], [7.0, '4', 'm'], [10.2, '300', 'm'], [12.0, '8', 'km']];

// 最後の店の中
export const END = {
  close: 14.75,          // 客が口を閉じる
  chashu0: 16.9, chashu1: 17.7,   // 店主がチャーシューをのせる（のる瞬間が chashu1）
  split: 19.4,           // はしを割る
  look0: 19.9, look1: 20.4,       // 上を見上げる
  stick0: 21.0, stick1: 21.6,     // はしを、ふもとにそっと刺す
};
