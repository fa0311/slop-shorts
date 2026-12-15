// 044 赤いボールは止まれない。時刻はすべてここに置き、video.js・audio.mjs・sim.js から読む。
// 物理で決まる時刻（ゴールに入った時刻など）は sim.js が計算して返す。ここにあるのは「仕掛けを動かす時刻」。
export const FPS = 30, DUR = 22.5;
export const STEPS = 2; // 1コマを2歩に分けて物理を進める（1歩 1/60秒）

export const TITLE = { from: 0, to: 1.7 };
export const HEADER_AT = 1.5, COUNTER_AT = 1.8;

export const RED_GO = 1.0;       // 赤いボールが坂を転がり始める
export const OPEN1 = 7.3;        // 1つ目のゴールの底が抜ける（ファンファーレが途中で切れる）
export const BLUE_GO = 8.0;     // 青いボールが横の管から出てくる
export const GRAV = 13.9;        // 重力が横になる
export const ROT_LEN = 0.8;      // カメラが 90度回る長さ
export const BRAKE = 19.2;       // 受け皿の手前でゆっくりになる
export const GOAL3 = 20.0;       // 3つ目のゴールにぴったり入る
export const FLAG3 = { from: 20.3, to: 21.0 }; // 旗が上がる
export const DROP = 22.0;        // 受け皿ごと下へ落ち始める。数字が∞
export const FADE_HALF = 0.15;

// 残りの m：1つ目は 0m、2つ目は 50m、3つ目は 300m から数える
export const REM2 = 50, REM3 = 300;
