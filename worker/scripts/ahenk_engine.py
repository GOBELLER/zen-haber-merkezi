"""
Ahenk Cep TTS motoru yükleyici.

Yerel `worker/models/ahenk-cep` ağırlıklarını (`student.pt`, `decoder.pt`) ve
`worker/models/trnorm` Türkçe normalleştiricisini kullanarak 48 kHz ses üretir.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

MODELS_ROOT = Path(__file__).resolve().parent.parent / "models"
DEFAULT_MODEL_DIR = MODELS_ROOT / "ahenk-cep"


def _ensure_paths(model_dir: Path) -> None:
    for p in (str(MODELS_ROOT), str(model_dir)):
        if p not in sys.path:
            sys.path.insert(0, p)


class AhenkEngine:
    def __init__(self, model_dir: str | Path | None = None, device: str = "cpu"):
        base = Path(model_dir or os.environ.get("AHENK_MODEL_DIR") or DEFAULT_MODEL_DIR)
        student = base / "student.pt"
        decoder = base / "decoder.pt"
        if not student.exists() or not decoder.exists():
            raise FileNotFoundError(
                f"Ahenk Cep ağırlıkları bulunamadı: {base} (student.pt & decoder.pt gerekli)"
            )
        _ensure_paths(base)
        from ahenk_cep import AhenkCep

        self.model_dir = base
        self.tts = AhenkCep(str(student), str(decoder), device=device)
        self.style = os.environ.get("AHENK_STYLE", "neutral")
        self.steps = int(os.environ.get("AHENK_STEPS", "16"))
        self.cfg = float(os.environ.get("AHENK_CFG", "2.0"))
        self.speed = float(os.environ.get("AHENK_SPEED", "1.0"))

    def say(self, text: str, style: str | None = None, speed: float | None = None):
        import numpy as np

        audio, sr = self.tts.say(
            text,
            style=style or self.style,
            steps=self.steps,
            cfg=self.cfg,
            speed=speed if speed is not None else self.speed,
            seed=0,
        )
        pcm = np.asarray(audio, dtype=np.float32).reshape(-1)
        duration = float(len(pcm)) / float(sr) if sr else 0.0
        return pcm, int(sr), duration
