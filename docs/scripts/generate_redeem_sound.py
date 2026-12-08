#!/usr/bin/env python3
"""
RAW TEKNO / cypherpunk redeem sound for M4T3R claim.
Mario-coin cling + pitched grave→aigu techno grit.
Pure stdlib (no numpy).
"""

from __future__ import annotations

import json
import math
import random
import struct
import wave
from pathlib import Path

OUT_DIR = Path("/home/rutkarf/Resurgences/docs/assets/audio")
SR = 44100
DUR = 0.55


def synth():
    n = int(SR * DUR)
    rng = random.Random(42)
    samples = []
    for i in range(n):
        t = i / SR
        # Coin-like rising ping
        f0, f1 = 980.0, 1960.0
        freq = f0 * ((f1 / f0) ** (t / DUR))
        coin = 0.55 * math.sin(2 * math.pi * freq * t) * math.exp(-t * 7.5)
        noise = (rng.random() * 2 - 1) * 0.12 * math.exp(-t * 18)
        sub = 0.25 * math.sin(2 * math.pi * (55 + 40 * t) * t) * math.exp(-t * 4)
        stab_f = 220 * (2 ** (t * 4))
        stab = 0.35 * math.sin(2 * math.pi * stab_f * t) * math.exp(-t * 9)
        metal = 0.15 * math.sin(2 * math.pi * 3200 * t) * math.exp(-t * 25)
        mix = math.tanh((coin + noise + sub + stab + metal) * 1.4)
        samples.append(mix)
    peak = max(abs(x) for x in samples) or 1.0
    pcm = [int(max(-1, min(1, x / peak * 0.9)) * 32767) for x in samples]
    return pcm


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pcm = synth()
    wav_path = OUT_DIR / "m4t3r_redeem_rawtekno.wav"
    raw_path = OUT_DIR / "m4t3r_redeem_rawtekno.s16le.raw"

    with wave.open(str(wav_path), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", s) for s in pcm))

    raw_path.write_bytes(b"".join(struct.pack("<h", s) for s in pcm))

    meta = {
        "id": "m4t3r_redeem_rawtekno",
        "style": "RAW TEKNO + Mario-coin cling + cypherpunk grave→aigu",
        "usage": "Play on TreeYear bloc done / faucet claim +1 M4T3R",
        "sample_rate": SR,
        "channels": 1,
        "duration_sec": DUR,
        "files": {
            "wav": "assets/audio/m4t3r_redeem_rawtekno.wav",
            "raw_s16le": "assets/audio/m4t3r_redeem_rawtekno.s16le.raw",
        },
    }
    (OUT_DIR / "m4t3r_redeem_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"WAV → {wav_path} ({wav_path.stat().st_size} bytes)")
    print(f"RAW → {raw_path} ({raw_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
