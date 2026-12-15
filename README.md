# slop-shorts

コードだけで作る、10〜30秒の縦型ショート動画と、その作り方の記録です。
撮影も素材集めもせず、3D・2D の描画と合成した効果音だけで1本を仕上げます。

- 出力：1080×1920、30fps、H.264 + AAC の mp4
- 描画：ヘッドレスの Chrome で three.js / canvas を1コマずつ描き、ffmpeg でつなぐ
- 音：効果音を node で合成し、映像と同じ時間割から鳴らす

## 使い方

```sh
npm install
node tools/render.mjs 001-kaiten-sushi --draft   # 下書き（数十秒）
node tools/render.mjs 001-kaiten-sushi           # 本番（数分）
```

Chrome（`/usr/bin/google-chrome`、`CHROME` で変更可）、ffmpeg、日本語フォント（Noto Sans CJK JP）が必要です。
結果は `out/<id>/` に出ます（動画、1秒ごとのコマの一覧 `sheet.png`、自動検査の結果 `report.json`）。

## 中身

| 場所 | 内容 |
|---|---|
| `videos/<id>/` | 動画1本。台本 `script.md`、時間割 `timeline.js`、映像 `video.js`、音 `audio.mjs` |
| `videos/_template3d/`, `videos/_template2d/` | 新しい動画のひな形 |
| `lib/` | 共通部品（描画台、3D の部品、字幕、効果音） |
| `tools/` | 書き出しと自動検査 |
| `skills/` | 作業手順（台本を書く、台本から動画を作る） |
| `docs/` | 要件、部品の一覧、台本の書式、ノウハウ |

## 作り方の分担

1. 発想と台本は、判断力のあるモデル（または人）が書きます。`skills/write-script/`
2. 台本をコードに写す作業は、安いモデルに任せます。`skills/make-video/`

安いモデルに「面白くして」とは頼みません。何秒に何が起き、どの部品をどの数値で置くかを台本に書き切ります。
理由と経緯は `docs/requirements.md` と `docs/knowhow.md` にあります。

## 声について

読み上げの声は [VOICEVOX](https://voicevox.hiroshiba.jp/) で作っています（VOICEVOX:ずんだもん、VOICEVOX:四国めたん、VOICEVOX:春日部つむぎ、VOICEVOX:雨晴はう）。使い方は `docs/voice.md` にあります。
