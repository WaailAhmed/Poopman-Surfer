"""Trim, normalize and add a light announcer echo to the ber voice line."""
import sys, wave, numpy as np
src, dst = sys.argv[1], sys.argv[2]
with wave.open(src, 'rb') as w:
    sr = w.getframerate(); n = w.getnframes()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
env = np.abs(x)
idx = np.where(env > 0.02)[0]
a, b = max(0, idx[0] - int(0.02*sr)), min(len(x), idx[-1] + int(0.12*sr))
x = x[a:b]
# light slap-back echo + tail so it sounds like a stadium announcer
out = np.zeros(len(x) + int(0.45*sr), dtype=np.float32)
out[:len(x)] += x
for delay, gain in ((0.11, 0.28), (0.23, 0.14), (0.36, 0.06)):
    d = int(delay*sr); out[d:d+len(x)] += x * gain
out /= np.max(np.abs(out)) + 1e-9
out *= 0.92
with wave.open(dst, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print('duration', len(out)/sr, 'trimmed from', n/sr)
