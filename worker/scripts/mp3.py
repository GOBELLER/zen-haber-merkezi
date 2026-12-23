"""
Ses dosyası üretimi ve sıkıştırma.

Ahenk Cep 48 kHz mono float32 ses üretir. Uzun haberlerde varsayılan MP3
kodlama (~128 kbps) veritabanına sığmıyor (tek satır sınırı ~6 MB) ve
indirmek de yavaş. ffmpeg varsa ses 24 kHz / 32-48 kbps MP3'e çevrilir:
konuşma için kalite net, dosya boyutu kompakt kalır.
"""

import io
import os
import shutil
import subprocess
import tempfile

import numpy as np


def has_ffmpeg() -> bool:
    return shutil.which("ffmpeg") is not None


def _to_int16(pcm) -> np.ndarray:
    arr = np.asarray(pcm)
    if np.issubdtype(arr.dtype, np.floating):
        arr = np.nan_to_num(arr, nan=0.0, posinf=1.0, neginf=-1.0)
        return np.clip(arr * 32767.0, -32768.0, 32767.0).astype("<i2")
    return arr.astype("<i2")


def encode_pcm(
    pcm,
    sample_rate: int = 48000,
    bitrate: str = "32k",
    out_sample_rate: int = 24000,
) -> bytes:
    """
    PCM (numpy dizisi, float32 [-1,1] veya int16) -> sıkıştırılmış MP3 baytları.
    ffmpeg yoksa soundfile'ın varsayılan kodlamasına düşer.
    """
    pcm_i16 = _to_int16(pcm)

    if has_ffmpeg():
        raw_path = None
        out_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".raw", delete=False) as raw:
                raw.write(pcm_i16.tobytes())
                raw_path = raw.name
            out_path = raw_path + ".mp3"
            cmd = [
                "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                "-f", "s16le", "-ar", str(sample_rate), "-ac", "1", "-i", raw_path,
                "-codec:a", "libmp3lame", "-b:a", bitrate, "-ar", str(out_sample_rate),
                out_path,
            ]
            subprocess.run(cmd, check=True, timeout=240)
            with open(out_path, "rb") as f:
                return f.read()
        except Exception:
            pass
        finally:
            for p in (raw_path, out_path):
                if p and os.path.exists(p):
                    try:
                        os.unlink(p)
                    except OSError:
                        pass

    # ffmpeg yoksa: soundfile ile yaz
    import soundfile as sf

    buf = io.BytesIO()
    sf.write(buf, np.asarray(pcm, dtype=np.float32), sample_rate, format="MP3")
    return buf.getvalue()
