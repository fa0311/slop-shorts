# 読み上げの声

VOICEVOX で文章を読み上げます。声は書き出しのときに作られ、`out/.voice/` にためて使い回します。

## 使い方

`audio.mjs` の中で `s.say(時刻, 文章, 設定)` を呼びます。声の長さ（秒）が返ります。

```js
s.say(1.9, '光速マグロ');
s.say(11.1, 'もう、何周目だろう', { voice: 'zundamon-ama', speed: 1.05 });
```

| 設定 | 意味 | 既定 |
|---|---|---|
| `voice` | 話者。下の表の名前 | `zundamon` |
| `speed` | 速さ。早口は 1.3〜1.6、ゆっくりは 0.9 | 1.15 |
| `pitch` | 声の高さ。−0.1〜0.1 くらい | 0 |
| `v` | 音量 | 0.9 |

| 話者の名前 | 声 |
|---|---|
| `zundamon` | ずんだもん（ふつう） |
| `zundamon-ama` | ずんだもん（あまえた声。しんみりした場面に） |
| `zundamon-tsun` | ずんだもん（つんとした声） |
| `metan` | 四国めたん |
| `tsumugi` | 春日部つむぎ |
| `hau` | 雨晴はう |

## 台本を書くとき

声の長さは、先に調べてから時刻を決めます。前の声が終わる前に次の声を始めません。

```sh
node tools/say.mjs "危険な寿司、4選" "光速マグロ"
node tools/say.mjs --voice zundamon-ama --speed 1.0 "もう、何周目だろう"
```

- 読みを間違えるときは、ひらがなで書きます（字幕の文言とは別に、読み上げ用の文を持ちます）。
- 読点「、」で短い間が入ります。
- 声のある場面では、ほかの持続音や雑音の音量を半分にします。
- 時刻と文は `timeline.js` に置き、字幕と同じ時刻に出します。

## 出典の表記

声を使った動画を公開するときは、「VOICEVOX:ずんだもん」のように、使った話者の出典を書きます。話者ごとの決まりは VOICEVOX の利用規約に従います。

## 準備（最初の1回だけ）

声のモデルと実行環境は、リポジトリの外（既定は `~/.cache/slop-tts`、環境変数 `SLOP_TTS_HOME` で変更可）に置きます。

```sh
mkdir -p ~/.cache/slop-tts && cd ~/.cache/slop-tts
curl -sL -o download https://github.com/VOICEVOX/voicevox_core/releases/download/0.17.1/download-linux-x64 && chmod +x download
./download --only onnxruntime dict models --models-pattern "0.vvm" -o vv   # 利用規約を読んで同意する
uv venv --python 3.12 venv
uv pip install --python venv/bin/python https://github.com/VOICEVOX/voicevox_core/releases/download/0.17.1/voicevox_core-0.17.1-cp310-abi3-manylinux_2_34_x86_64.whl
```
