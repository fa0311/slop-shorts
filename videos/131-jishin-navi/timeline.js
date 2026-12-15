// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 33.2;
export const TITLE = [0, 1.6], HEADER = [1.45, DUR];

// カーナビの声（ずんだもん、ていねいで平ら）。長さは tools/say.mjs で測った値
export const VOICE = { voice: 'zundamon', speed: 1.35 };
// せりふ：[開始, 字幕の終わり, 字幕, 読み上げ]
export const LINES = [
  [1.6, 4.35, '300メートル先、<br>たぶん、右です', '300メートル先、たぶん、右です'],            // 2.59秒
  [4.45, 6.5, '…すみません。<br>さっきのところでした', 'すみません。さっきのところでした'],      // 1.91秒
  [7.6, 10.6, '次の信号を、<br>左、か、右です', '次の信号を、左、か、右です'],                  // 2.85秒
  [10.75, 12.0, 'どっちだと思いますか', 'どっちだと思いますか'],                               // 1.10秒
  [13.1, 16.15, 'このまま、道なりです。<br>…いや、どうだろう', 'このまま、道なりです。いや、どうだろう'], // 2.92秒
  [18.1, 20.75, '目的地は、この先、<br>海の中です', '目的地は、この先、海の中です'],            // 2.52秒
  [21.5, 23.3, 'あ、地図が逆でした', 'あ、地図が逆でした'],                                     // 1.68秒
  [23.7, 26.05, '目的地、周辺です。<br>たぶん', '目的地、周辺です。たぶん'],                    // 2.24秒
  [26.75, 29.2, '案内を、終了しても、<br>いいですか', '案内を、終了しても、いいですか'],        // 2.34秒
  [30.4, 32.05, '…そっちを、<br>信じるんですね', 'そっちを、信じるんですね'],                  // 1.54秒
];

// 場面の切りかわり
export const CUT = { field: 12.9, mount: 14.9, beach: 16.9, snow: 23.45, inside: 29.4 };
export const FLASHES = [CUT.field, CUT.mount, CUT.beach, CUT.snow, CUT.inside];

// 街：車が道のりのどこにいるか。[時刻, 道のりの区切りの名前]（区切りは video.js の道の作り方の順）
// start → arc1(右折) → east → uturn → west → arc2(左折) → south(止まる)
export const DRIVE = { arc1: 3.7, arc1End: 4.8, uturn: 5.3, uturnEnd: 6.3, arc2: 6.8, arc2End: 7.5, stop: 9.8 };
export const SIGNAL = { yellow: 8.6, red: 9.3 };
export const REAR = { appear: 7.5, stop: 10.3 };
export const HONK = [12.2, 12.55];
export const PULL = [10.4, 11.4];   // カメラが上へ引いて2台を入れる

// 砂浜で止まる時刻、地図が回る時刻
export const BEACH_STOP = 17.9;
export const MAP_FLIP = [20.85, 21.35];
// 車内
export const PHONE = { up0: 29.5, up1: 30.1, on: 30.15 };
export const NAV_OFF = [32.2, 32.7];

// 目的地までの距離（brief の数字だけ）
export const DIST = [[0, '2'], [CUT.mount, '40'], [CUT.beach, '900']];

// 矢印の向き（度、0 が上、+ が右回り）。[時刻, 角度]。間はなめらかにつなぐ
export const ARROW = [
  [0, 0], [3.3, 0], [3.6, 90], [4.9, 90], [5.3, 180], [6.7, 180], [7.2, 360],
  [8.1, 360], [8.4, 270], [8.9, 270], [9.2, 450],
];
export const WOBBLE = [9.3, CUT.field];          // 左右にふれる
export const SPIN = [14.7, 18.0];                // ぐるぐる回る（18.0 に上で止まる）
export const UNSURE = [CUT.snow, DUR];           // 雪山から先は小さくふらつく
