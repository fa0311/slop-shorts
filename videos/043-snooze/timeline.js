// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;

// スヌーズ（手が時計をたたく）時刻。n回目 = B[n-1]
export const B = [2.2, 3.5, 4.2, 4.9, 5.8, 6.6, 7.4, 8.3, 9.1, 9.9, 10.8, 11.6, 12.4, 13.6, 16.0];
// 鳴り始めは B の何秒前か
export const ringLead = i => (i === 0 || i === B.length - 1 ? 0.9 : 0.45);
// 手の動き（B からの相対秒）
export const HAND = { start: -0.32, top: -0.10, hold: 0.12, back: 0.40 };

// 寝すごした時間の表示。[n（この回から）, 数, 単位]
export const SLEPT = [[1, '5', '分'], [4, '5', '時間'], [7, '3', '日'], [10, '1', '年'], [13, '100', '年'], [14, '1', '億年'], [15, '50', '億年']];

export const T = {
  title: 1.8, header: 1.8,
  noonFrom: 2.9, noonTo: 5.3,
  cycFrom: 5.3, cycTo: 7.7, cycles: 3,
  dustFrom: 5.8, dustTo: 7.6,
  seasons: [8.3, 9.1, 9.9], // 紅葉、雪、桜（その前は葉）
  plantFrom: 8.0, plantTo: 10.4,
  city1: 10.8, city2: 11.6, cityRise: 0.5,
  cars: [12.5, 12.85, 13.2], carDur: 1.1,
  rustFrom: 10.8, rustTo: 12.6,
  waste: 13.6, dinoFrom: 13.8, dinoTo: 15.8,
  swellFrom: 16.3, swellTo: 18.6,
  sitFrom: 18.8, sitTo: 19.4, stretchFrom: 19.4, stretchTo: 20.0,
  end: 22.0,
};

export const BUBBLES = [[2.3, 3.3, 'あと5分'], [16.1, 17.3, 'あと5分'], [19.6, 21.6, 'よく寝た']];
