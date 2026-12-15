// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 30.2;
// 段。t = 段の始まり。粒の数は 2^(日−1)。表示は企画メモの表の文字のまま
export const STAGES = [
  { day: 1, num: '1', t: 7.8 },
  { day: 5, num: '16', t: 9.0 },
  { day: 13, num: '4096', t: 10.1, stamp: '茶わん1ぱい' },
  { day: 20, num: '52万', t: 12.0, stamp: '米ぶくろ1つ' },
  { day: 28, num: '1億3千万', t: 13.0, stamp: '馬の荷車がいっぱい' },
  { day: 40, num: '5500億', t: 14.0, stamp: '蔵がぜんぶ空' },
  { day: 50, num: '560兆', t: 14.9, stamp: '国じゅうの米でも足りない' },
];
export const STAMP_AT = i => STAGES[i].t + 0.15;
export const LONG = 6;       // 長い札（文字を小さくして長く出す）
export const T = {
  titleTo: 1.7,
  give1: 7.95, land1: 8.35,          // 1日目の1粒を渡す
  pour: 9.05,                        // 16粒が三方に落ちる
  bowl: 10.15, sack: 12.05,          // 茶わん、米ぶくろが置かれる
  count: 12.3,                       // 指を折って数えはじめる
  open: 13.0,                        // ふすまが開く（28日目）
  stand: 13.05,                      // 殿様が立ち上がる
  empty: 14.0,                       // 蔵が空になる（40日目）
  fly: 14.9, flyEnd: 15.45,          // 上空へ
  kneelCut: 15.9, kneel: 16.05,      // ひざをつく場面
  quiet: 17.4, end: 18.2,            // 静けさ 0.8秒、落ちの始まり
  smirk: 18.5,
  knifeUp: 24.6,                     // 新しい殿様が小刀を持つ
  cut1Cut: 26.2, cut1: 26.6, hold1: 26.9,   // 寄り：1粒を半分に
  day2: 28.0, cut2: 28.25,                  // 次の日、そのまた半分（刃が入ったところで手のひらへ）
  palm: 28.3,                               // 手のひらのかけら
};
// 声。時刻は声の長さ（node tools/say.mjs で計測）から決めた
export const VOICE = [
  { t: 0.25, who: 'lord', say: 'ほうびは、なにがよい' },                                    // 1.26秒
  { t: 1.75, who: 'kerai', say: 'こめをひとつぶ。あしたはふたつぶ。まいにちにばいを、ひゃくにち' }, // 3.88秒
  { t: 5.8, who: 'lord', say: 'わっはっは！よくのないおとこじゃ' },                          // 約1.9秒
  { t: 10.3, who: 'lord', say: 'まだ、ちゃわんいっぱいか' },                                  // 1.53秒
  { t: 16.5, who: 'lord', say: '…まいった' },                                               // 0.52秒
  { t: 18.8, who: 'lord', say: 'では、わしもほうびを。こめをひとつぶ。まいにちにばいで' },       // 3.65秒
  { t: 22.65, who: 'kerai', say: 'よかろう。ただし、わしはまいにち、はんぶんにする' },          // 3.47秒
];
// 吹き出し [開始, 終了, 文言]
export const BUB_LORD = [
  [0.25, 1.75, 'ほうびは何がよい'],
  [6.3, 7.75, 'よくのない男じゃ'],
  [10.3, 11.9, 'まだ茶わん1ぱいか'],
  [16.5, 17.4, '…まいった'],
  [18.8, 19.55, 'では、わしも'],
  [19.55, 20.3, 'ほうびを。'],
  [20.3, 21.25, '米を1粒。'],
  [21.25, 22.6, '毎日2倍で'],
];
export const BUB_KERAI = [
  [1.75, 2.5, '米を1粒。'],
  [2.5, 3.6, 'あしたは2粒。'],
  [3.6, 5.75, '毎日2倍を、百日'],
  [22.65, 23.25, 'よかろう。'],
  [23.25, 24.75, 'ただし、わしは'],
  [24.75, 26.2, '毎日、半分にする'],
];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function stageAt(t) { let n = -1; for (let i = 0; i < STAGES.length; i++) if (t >= STAGES[i].t) n = i; return n; }
