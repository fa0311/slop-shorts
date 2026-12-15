// 101 の音。映像と同じ timeline.js の時刻から作る。
import { TAU } from '../../lib/util.js';
import * as TL from './timeline.js';

// 小さな音楽（オルゴール風、ハ長調、1拍 0.5秒）。半音の数は C5 からの距離、null は休み
const MEL = [0, 4, 7, 4, 5, 9, 7, null, 4, 7, 5, 2, 0, 2, 4, null];
const END = [7, 2, 0, 0];             // 33〜36拍目：終わりの節（36拍目の C で終わる）
const BASS = [130.81, 174.61, 196.0, 130.81]; // 小節ごとの低音 C F G C

export default function (s) {
  // コト（字が出る音）：木を軽くたたいた音
  const koto = (t, v = 0.5) => { s.add(t, 0.15, x => v * (Math.sin(TAU * 340 * x) * Math.exp(-x * 40) + 0.4 * Math.sin(TAU * 1250 * x) * Math.exp(-x * 90))); s.thud(t, v * 0.25); };
  TL.CARDS.forEach(([t, lines]) => { if (lines) koto(t, lines[0] === 'あ' ? 0.35 : 0.5); });

  // オルゴール
  const bell = (t, f, v) => s.add(t, 1.2, x => v * (Math.sin(TAU * f * x) + 0.25 * Math.sin(TAU * 2 * f * x) + 0.1 * Math.sin(TAU * 3 * f * x)) * Math.exp(-x * 4) * Math.min(1, x / 0.004));
  const C5 = 523.25;
  for (let i = 0; i <= TL.LAST_BEAT; i++) {
    const t = TL.MUSIC + TL.BEAT * i;
    const n = i >= TL.LAST_BEAT - 3 ? END[i - (TL.LAST_BEAT - 3)] : MEL[i % 16];
    const last = i === TL.LAST_BEAT;
    if (n !== null && !(i === TL.LAST_BEAT - 1)) bell(t, C5 * 2 ** (n / 12), last ? 0.16 : 0.12);
    if (i % 4 === 0) { const f = last ? 130.81 : BASS[(i / 4) % 4]; s.add(t, last ? 1.6 : 1.8, x => (last ? 0.16 : 0.12) * Math.sin(TAU * f * x) * Math.exp(-x * 2) * Math.min(1, x / 0.01)); }
  }

  // 小さなボン
  s.boom(TL.BOOM.t, 0.45);
}
