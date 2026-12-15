// 書き出した動画を機械で検査する。render.mjs が自動で呼ぶ。単独でも使える:
//   node tools/check.mjs out/<id>/final.mp4
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const run = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); return (r.stdout || '') + (r.stderr || ''); };

export function check(file, { meta = null, ui = [], errors = [], draft = false } = {}) {
  const problems = [], warnings = [];
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }));
  const v = info.streams.find(s => s.codec_type === 'video'), a = info.streams.find(s => s.codec_type === 'audio'), dur = +info.format.duration;
  if (dur < 8 || dur > 60) warnings.push(`尺が${dur.toFixed(1)}秒（目安は10〜30秒。ネタが濃いまま保てるなら長くてよい）`);
  if (meta && Math.abs(dur - meta.duration) > 0.2) problems.push(`尺が meta.duration(${meta.duration}秒)と合わない: ${dur.toFixed(2)}秒`);
  if (!draft && (v.width !== 1080 || v.height !== 1920)) problems.push(`解像度が${v.width}x${v.height}（1080x1920にする）`);
  if (!a) problems.push('音がない（audio.mjs を書く）');
  else {
    const vol = run('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-vn', '-f', 'null', '-']), mean = +(/mean_volume: ([-\d.]+)/.exec(vol)?.[1] ?? -99);
    if (mean < -26) problems.push(`音が小さすぎる（平均${mean}dB、-26〜-9dBにする）`); if (mean > -9) problems.push(`音が大きすぎる（平均${mean}dB、-26〜-9dBにする）`);
    const sil = [...run('ffmpeg', ['-hide_banner', '-i', file, '-af', 'silencedetect=n=-50dB:d=2.5', '-vn', '-f', 'null', '-']).matchAll(/silence_start: ([\d.]+)/g)].map(m => (+m[1]).toFixed(1));
    if (sil.length) warnings.push(`2.5秒以上の無音がある（${sil.join(', ')}秒から）。意図した間でなければ音を足す`);
  }
  // 明るさの推移から、黒・白の続きすぎと、止まった画面を探す
  const stats = run('ffmpeg', ['-hide_banner', '-i', file, '-vf', 'scale=96:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-an', '-f', 'null', '-']);
  const ys = [...stats.matchAll(/YAVG=([\d.]+)/g)].map(m => +m[1]), fps = ys.length / dur;
  const runs = (test, minSec, label) => { let start = -1; ys.concat([NaN]).forEach((y, i) => { if (test(y)) { if (start < 0) start = i; } else { if (start >= 0 && (i - start) / fps >= minSec && i < ys.length - 2) problems.push(`${label}が${((i - start) / fps).toFixed(1)}秒続く（${(start / fps).toFixed(1)}秒から）`); start = -1; } }); };
  runs(y => y < 18, 0.6, '真っ黒な画面'); runs(y => y > 228, 0.6, '真っ白な画面');
  const fr = [...run('ffmpeg', ['-hide_banner', '-i', file, '-vf', 'freezedetect=n=-55dB:d=2', '-an', '-f', 'null', '-']).matchAll(/freeze_start: ([\d.]+)/g)].map(m => (+m[1]).toFixed(1));
  if (fr.length) problems.push(`2秒以上まったく動かない画面がある（${fr.join(', ')}秒から）`);
  for (const i of ui) (i.kind.includes('下端') ? warnings : problems).push(`${i.kind}${i.text ? `：「${i.text}」` : ''}${i.at !== undefined ? `（${i.at}秒）` : ''}`);
  for (const e of [...new Set(errors)]) problems.push('ページのエラー: ' + e);
  return { file, duration: dur, problems, warnings };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = check(process.argv[2]); console.log(JSON.stringify(r, null, 2)); process.exit(r.problems.length ? 1 : 0);
}
