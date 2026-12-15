// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.8;
// 場面の切り替え（白フラッシュなしの、いきなりの切り替え）。crash で画面が全部落ち、end でぶつっと終わる
export const CUT = { s1: 2.4, s2: 6.8, s3: 11.4, s4: 21.8, crash: 22.45, end: 23.65 };
export const TITLE = [0, 2.3], HEADER = [2.2, CUT.crash];
// ①金曜の夕方にデプロイする人
export const REACH = [2.6, 5.7];      // 腕がボタンへ伸びる
export const PRESS = 5.7;             // 押す
export const NOPE = 3.0;              // 同僚が×を作り始める
export const BLINK_HZ = 4;            // 赤い点滅の回数（1秒あたり）
export const SHAKE_HZ = 3;            // 同僚の首振り
export const TABLE_PERIOD = 6;        // ④の台の1周
export const CAM2_PUSH = 0.04, CAM3_PUSH = 1.2;

// 自分で出す文字。[開始, 終了, 文言, 文字の大きさ]
export const NUMS = [[CUT.s1, CUT.s2, '1/4'], [CUT.s2, CUT.s3, '2/4'], [CUT.s3, CUT.s4, '3/4'], [CUT.s4, CUT.crash, '4/4']];
export const NAMES = [
  [2.5, CUT.s2, '金曜の夕方に<br>デプロイする人', 80],
  [6.9, CUT.s3, '「動いてるから触るな」と<br>言う人', 80],
  [11.5, CUT.s4, 'コメントに本音を書く人', 88],
  [22.2, CUT.crash, '本', 96],
];
export const DESCS = [[4.9, CUT.s2, '止めても、やる。', 68], [9.05, CUT.s3, '動いているので、触ってはいけない。', 58]];
export const MONO = [[13.5, CUT.s4, '// ごめん 時間がなかった'], [16.05, CUT.s4, '// なぜ動くのか わからない'], [18.7, CUT.s4, '// 2019年の ぼくより']];

// 音
export const TITLE_DING = 0.2;
export const NUM_DINGS = [[CUT.s1, 523], [CUT.s2, 587], [CUT.s3, 659], [CUT.s4, 784]];
export const BUSY = { from: CUT.s1, to: PRESS, perSec: 4, v: 0.12, noiseLp: 0.15, noiseV: 0.05 };
export const ALARM = { from: PRESS, to: CUT.s2, f: [880, 660], perSec: 4, v: 0.07 };
export const CHORDS = [[11.6, 16.0, [220, 261.6, 329.6], 0.08], [16.0, CUT.s4, [196, 246.9, 293.7], 0.08]];
export const MONO_DINGS = [[13.4, 659], [15.95, 587], [18.6, 523]], MONO_DING_V = 0.08;
export const CLICKS = [CUT.crash, CUT.end];

// 読み上げ。[時刻, 文, 設定]
const AMA = { voice: 'zundamon-ama', speed: 1.0 }, N = { speed: 1.3 };
export const VOICE = [
  [0.15, '危険な、エンジニア、4選', N],
  [2.5, '金曜の夕方に、デプロイする人', N], [4.9, '止めても、やる。', N],
  [6.9, '動いてるから触るな、と言う人', N], [9.05, '動いているので、触ってはいけない。', N],
  [11.5, 'コメントに、本音を書く人', N],
  [13.5, 'ごめん、時間がなかった', AMA], [16.05, 'なぜ動くのか、わからない', AMA], [18.7, '2019年の、ぼくより', AMA],
  [22.2, 'ほん', N],
];
