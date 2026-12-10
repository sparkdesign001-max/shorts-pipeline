"""Free voice: Kokoro (Apache-2.0 model, runs on the CPU). Writes 24 kHz 16-bit mono WAVs.

    python tools/tts_kokoro.py OUT_DIR < parts.json      # parts.json: ["first line", "second line", ...]
                                                          # writes OUT_DIR/voice-00.wav, voice-01.wav, ...

Model files come from KOKORO_DIR (default ~/.cache/kokoro): kokoro-v1.0.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
"""
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

out = sys.argv[1]
d = os.path.expanduser(os.environ.get('KOKORO_DIR', '~/.cache/kokoro'))
voice = os.environ.get('KOKORO_VOICE', 'af_heart')
speed = float(os.environ.get('KOKORO_SPEED', '1.05'))
lang = os.environ.get('KOKORO_LANG', 'en-us')
k = Kokoro(os.path.join(d, 'kokoro-v1.0.onnx'), os.path.join(d, 'voices-v1.0.bin'))
for i, text in enumerate(json.load(sys.stdin)):
    a, sr = k.create(text, voice=voice, speed=speed, lang=lang)
    idx = np.where(np.abs(a) > 0.01)[0]                      # trim silence at both ends
    if len(idx): a = a[max(0, idx[0] - int(0.025 * sr)): idx[-1] + int(0.05 * sr)]
    if sr != 24000:
        a = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 24000 / sr)), np.arange(len(a)), a)
    sf.write(os.path.join(out, 'voice-%02d.wav' % i), a, 24000, subtype='PCM_16')
    print('voice-%02d.wav %.1fs' % (i, len(a) / 24000), flush=True)
