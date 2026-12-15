// 字幕などの文字部品。毎コマ、時刻 t を渡して呼ぶ（呼ばなかった部品はそのコマでは消える）。
// 見た目は lib/ui.css。部品の一覧と置き場所は docs/parts.md
import { sstep } from './util.js';

// 出た瞬間に少し大きく、すぐ元の大きさに戻る動き。tau は出てからの秒数
export const pop = tau => (tau < 0 ? 1 : 1 + 0.55 * Math.exp(-tau * 16));
const pick = (list, t) => { let hit = null; for (const x of list) if (t >= x[0] && t < x[1]) hit = x; return hit; };

export function createUI() {
  const root = document.getElementById('ui');
  const mk = (cls, html = '') => { const e = document.createElement('div'); e.className = 't ' + cls; e.innerHTML = html; root.appendChild(e); return e; };
  const el = {
    title: mk('title'), header: mk('header'),
    counter: mk('counter', '<div class="pill"></div><div class="row"><span class="label"></span><span class="num"></span><span class="unit"></span></div>'),
    stamp: mk('stamp'), bubbles: [mk('bubble'), mk('bubble')], note: mk('note'), big: mk('big'),
    flash: document.getElementById('flash'), fade: document.getElementById('fade'),
  };
  const all = [el.title, el.header, el.counter, el.stamp, ...el.bubbles, el.note, el.big];
  const q = (e, s) => e.querySelector(s);
  const over = new Map(), low = new Map(), seen = new Map();
  let prevT = null;
  let touched = new Set();
  const on = (e, opacity, transform) => { e.style.opacity = opacity; if (transform !== undefined) e.style.transform = transform; touched.add(e); };

  const ui = {
    el,
    // 冒頭の題名。html は <br> で改行、<b> で黄色の強調
    title(t, html, { from = 0, to = 1.7 } = {}) {
      if (t < from || t >= to) return; const k = sstep(to - 0.25, to, t);
      el.title.innerHTML = html; on(el.title, 1 - k, `translateX(-50%) scale(${pop(t - from) - 0.3 * k})`);
    },
    // 題名が消えたあと画面上部に残す1行（途中から見た人のため）
    header(t, text, { from = 1.45, to = Infinity } = {}) {
      if (t < from || t >= to) return; el.header.textContent = text; on(el.header, sstep(from, from + 0.25, t));
    },
    // 大きな数字。popAt は数字が変わった時刻（そこで跳ねる）
    counter(t, { pill = '', label = '', num = '', unit = '', color = '#ffe033', popAt = -9 }) {
      q(el.counter, '.pill').textContent = pill; q(el.counter, '.pill').style.display = pill ? '' : 'none';
      q(el.counter, '.label').textContent = label; q(el.counter, '.unit').textContent = unit;
      const n = q(el.counter, '.num'); n.textContent = num; n.style.color = color;
      n.style.fontSize = (num.length <= 4 ? 190 : num.length <= 6 ? 150 : 118) + 'px';
      on(el.counter, 1, `translateX(-50%) scale(${pop(t - popAt) * 0.6 + 0.4})`);
    },
    // 黄色い札。list = [[出す時刻, 文言, 表示秒数(省略時1.15)]]
    stamp(t, list) {
      for (const [ts, text, dur = 1.15] of list) { const tau = t - ts; if (tau >= 0 && tau < dur) { el.stamp.textContent = text; on(el.stamp, 1 - sstep(dur - 0.15, dur, tau), `translateX(-50%) rotate(-5deg) scale(${pop(tau)})`); } }
    },
    // 吹き出し。list = [[開始, 終了, 文言]]。worldPos は three の Vector3、cam はその場面のカメラ。slot は 0 か 1
    bubble(t, list, worldPos, cam, slot = 0) {
      const b = pick(list, t); if (!b || !worldPos) return; const e = el.bubbles[slot], p = worldPos.clone().project(cam);
      e.textContent = b[2]; e.style.left = ((p.x + 1) / 2 * 1080) + 'px'; e.style.top = ((1 - p.y) / 2 * 1920) + 'px';
      on(e, 1, `translate(-50%,-100%) scale(${pop(t - b[0])})`);
    },
    // 画面下の小さな注記
    note(t, text, from, to) { if (t < from || t >= to) return; el.note.textContent = text; on(el.note, sstep(from, from + 0.3, t)); },
    // 落ちなどの大きな一言。list = [[開始, 終了, 文言, 'joy'|'sad'|'plain']]
    big(t, list) {
      const b = pick(list, t); if (!b) return; const style = b[3] || 'plain';
      el.big.textContent = b[2]; el.big.className = 't big ' + style;
      on(el.big, 1, `translateX(-50%) rotate(${style === 'joy' ? -4 : 0}deg) scale(${pop(t - b[0])})`);
    },
    // 白フラッシュ。時刻 at の直前 pre 秒で白くなり、post 秒かけて戻る。複数回呼んでよい
    flash(t, at, { pre = 0.06, post = 0.35 } = {}) {
      const v = t < at ? sstep(at - pre, at, t) ** 2 : 1 - sstep(0, post, t - at);
      el.flash.style.opacity = Math.max(+el.flash.style.opacity || 0, v);
    },
    // 黒い暗転。時刻 at を中心に前後 half 秒
    fade(t, at, half = 0.35) { el.fade.style.opacity = Math.max(+el.fade.style.opacity || 0, 1 - sstep(0, half, Math.abs(t - at))); },
    // 1コマの最初に呼ぶ
    begin() { touched = new Set(); el.flash.style.opacity = 0; el.fade.style.opacity = 0; },
    // 1コマの最後に呼ぶ。呼ばれなかった部品を消し、はみ出しと表示時間を記録する
    end(t, fps = 30) {
      const dt = prevT !== null && t > prevT && t - prevT < 0.25 ? t - prevT : 1 / fps; prevT = t;
      const acc = (map, key, text) => { const o = map.get(key) || { text, at: +t.toFixed(2), sec: 0 }; o.sec += dt; map.set(key, o); };
      for (const e of all) {
        if (!touched.has(e)) { e.style.opacity = 0; continue; }
        if (+e.style.opacity < 0.5) continue;
        const r = e.getBoundingClientRect(), key = e.className + '|' + e.textContent;
        if (r.left < 0 || r.right > 1080 || r.top < 0 || r.bottom > 1920) acc(over, key, e.textContent);
        else if (r.bottom > 1700) acc(low, key, e.textContent);
        const s = seen.get(key) || { text: e.textContent, cls: e.className, sec: 0 }; s.sec += dt; seen.set(key, s);
      }
    },
    report(fps = 30) {
      // 出た瞬間の跳ねで一瞬はみ出すのは許す。0.3秒以上続くものだけ問題にする
      const out = [];
      for (const o of over.values()) if (o.sec >= 0.3) out.push({ kind: '字幕が画面からはみ出している', text: o.text, at: o.at });
      for (const o of low.values()) if (o.sec >= 0.3) out.push({ kind: '字幕が下端220pxにかかっている（投稿先の画面部品に隠れる）', text: o.text, at: o.at });
      for (const s of seen.values()) { if (s.cls.includes('counter')) continue; const sec = s.sec, need = Math.max(0.5, s.text.length * 0.06); if (sec < need) out.push({ kind: `字幕の表示が短い（${sec.toFixed(2)}秒、目安${need.toFixed(2)}秒以上）`, text: s.text }); }
      const first = [...seen.values()].some(s => s.cls.includes('title'));
      if (!first) out.push({ kind: '冒頭に題名（ui.title）が出ていない' });
      return out;
    },
  };
  return ui;
}
