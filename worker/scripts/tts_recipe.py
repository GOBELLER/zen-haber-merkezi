"""
Okuma tarifinin (reading recipe) sürümü.

Kural: Yalnızca OKUMAYI etkileyen girdiler sürüme girer. Metnin nasıl
okunduğunu değiştiren her şey (hazırlık kuralları, model, okunan metin
uzunluğu) sürümü değiştirir. Yalnızca dosya biçimini/boyutunu etkileyen
ayarlar (bit hızı, çıkış örnekleme hızı, encoder) SÜRÜME GİRMEZ.
"""

import hashlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL_DIR = HERE.parent / "models" / "ahenk-cep"

# TTS modeli: Ahenk Cep (~8.6M, Style-Conditioned DiT + trnorm)
MODEL_NAME = "ahenk-cep"

# Okunan metin uzunluğu sınırı: tts_generate.py ile tek kaynak olarak tutulur.
MAX_CHARS = 6000

# Sürüme GİRMEYEN ayarlar:
BITRATE = "32k"
SAMPLE_RATE = 48000
OUT_SAMPLE_RATE = 24000


def _file_digest(path: Path) -> str:
    try:
        return hashlib.sha256(path.read_bytes()).hexdigest()
    except OSError:
        return "yok"


def recipe_version() -> str:
    """Okuma tarifinin sürümü: 'tts-<10 hex>'. Elle artırılmaz, içerikten türetilir."""
    parts = [
        _file_digest(HERE / "tts_text.py"),
        MODEL_NAME,
        _file_digest(MODEL_DIR / "config.json"),
        _file_digest(MODEL_DIR / "ahenk_cep.py"),
        str(MAX_CHARS),
    ]
    digest = hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()[:10]
    return f"tts-{digest}"


if __name__ == "__main__":
    print(recipe_version())
