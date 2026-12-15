# 文章を読み上げて wav にする（VOICEVOX CORE）。tools/say.mjs と lib/synth.mjs の say() から呼ばれる。
# 使い方: python tts.py <出力.wav> <話者の番号> <速さ> <声の高さ> <文章>
# 準備の手順は docs/voice.md
import os, sys
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

home = os.environ.get('SLOP_TTS_HOME', os.path.expanduser('~/.cache/slop-tts'))
out, style, speed, pitch, text = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
ort = Onnxruntime.load_once(filename=f'{home}/vv/onnxruntime/lib/libvoicevox_onnxruntime.so.1.17.3')
syn = Synthesizer(ort, OpenJtalk(f'{home}/vv/dict/open_jtalk_dic_utf_8-1.11'))
with VoiceModelFile.open(f'{home}/vv/models/vvms/0.vvm') as m:
    syn.load_voice_model(m)
q = syn.create_audio_query(text, style)
q.speed_scale, q.pitch_scale = speed, pitch
open(out, 'wb').write(syn.synthesis(q, style))
