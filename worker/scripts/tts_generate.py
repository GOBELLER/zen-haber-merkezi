#!/usr/bin/env python3
"""
Haberleri Ahenk Cep (trnorm + Style-Conditioned DiT) ile sese çevirip Worker'a yükler.

Ağırlıklar yerel `worker/models/ahenk-cep` klasöründen yüklenir (`student.pt`, `decoder.pt`).
Tek kural: yalnızca SESİ HİÇ OLMAYAN haberler seslendirilir. Depolama kotası
dolduğunda sesi silinen haberler `audio_retired` ile işaretlenir ve bir daha
seslendirilmez.

Çıktı 48 kHz sentezlenip 24 kHz mono MP3 (~32 kbps) olarak yüklenir.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ahenk_engine import AhenkEngine  # noqa: E402
from tts_text import clean_for_tts  # noqa: E402
from mp3 import encode_pcm  # noqa: E402
from tts_recipe import recipe_version, MAX_CHARS, BITRATE, OUT_SAMPLE_RATE  # noqa: E402

API = os.environ.get("VITE_API_URL", "").rstrip("/")
SECRET = os.environ.get("COLLECT_SECRET", "")
BUDGET_MIN = float(os.environ.get("TTS_BUDGET_MIN", "38"))
UA = "ZENHaberMerkezi-TTS/2.0"


def log(msg):
    print(f"[tts] {msg}", flush=True)


def api_json(path):
    req = urllib.request.Request(f"{API}{path}", headers={"user-agent": UA})
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.loads(res.read().decode("utf-8"))


def upload(article_id, data: bytes, duration: float, recipe: str | None):
    """Sesi yükler. Worker ara sıra 503 dönebiliyor; kısa bekleyip yeniden dener."""
    url = f"{API}/api/audio?id={urllib.parse.quote(article_id)}"
    headers = {
        "content-type": "audio/mpeg",
        "x-collect-secret": SECRET,
        "x-audio-duration": str(round(duration, 2)),
        "user-agent": UA,
    }
    if recipe:
        headers["x-audio-recipe"] = recipe
    last = None
    for attempt in range(4):
        req = urllib.request.Request(url, data=data, method="POST", headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=180) as res:
                return res.status
        except Exception as exc:  # noqa: BLE001
            last = exc
            status = getattr(exc, "code", None)
            if status and status < 500 and status != 429:
                raise
            time.sleep(4 * (attempt + 1))
    raise last


def select_queue(items, _recipe=None):
    """Yalnızca sesi hiç olmayan ve emekli edilmemiş haberleri seçer."""
    fresh = [
        it
        for it in items
        if it.get("id")
        and not it.get("hasAudio")
        and not it.get("audioRetired")
        and (it.get("body") or [])
    ]
    return fresh, []


def main():
    if not API or not SECRET:
        print("VITE_API_URL / COLLECT_SECRET eksik", file=sys.stderr)
        sys.exit(1)
    recipe = recipe_version()
    log(f"okuma tarifi (Ahenk Cep): {recipe}")

    data = api_json("/api/news?limit=1500&include_body=1")
    items = data.get("items", [])
    fresh, _ = select_queue(items, recipe)
    log(f"sesi olmayan: {len(fresh)} · mevcut sesler korunuyor (yeniden üretim yok)")

    limit = int(os.environ.get("TTS_LIMIT", "0"))
    if limit:
        fresh = fresh[:limit]
        log(f"TEST: yalnizca {limit} haber islenecek")

    todo = fresh
    if not todo:
        log("seslendirilecek yeni haber yok")
        _report(recipe, 0, 0, 0, 0)
        return

    log(f"{len(todo)} haber Ahenk Cep ile seslendirilecek")

    t0 = time.perf_counter()
    tts = AhenkEngine(device="cpu")
    log(f"Ahenk Cep modeli yüklendi ({time.perf_counter() - t0:.1f} sn)")

    ok = 0
    fail = 0
    done = 0
    start = time.time()
    deadline = start + BUDGET_MIN * 60
    for i, it in enumerate(todo, 1):
        if time.time() > deadline:
            log(f"zaman butcesi doldu · {len(todo) - i + 1} haber sonraki kosuya kaldi")
            break
        parts = []
        for para in (it.get("body") or []):
            p = str(para or "").strip()
            if not p:
                continue
            p = p.lstrip("#").strip()
            if p and p[-1] not in ".!?:;…":
                p += "."
            parts.append(p)
        body = " ".join(parts)
        title = str(it.get("title") or "").strip()
        if title and title[-1] not in ".!?:;…":
            title += "."
        text = clean_for_tts(f"{title} {body}")
        if len(text) > MAX_CHARS:
            text = text[:MAX_CHARS]
            cut = max(text.rfind(". "), text.rfind("! "), text.rfind("? "))
            if cut > MAX_CHARS * 0.5:
                text = text[: cut + 1]
        try:
            pcm, sr, duration = tts.say(text)
            data_bytes = encode_pcm(pcm, sample_rate=sr, bitrate=BITRATE, out_sample_rate=OUT_SAMPLE_RATE)
            for _ in range(3):
                if len(data_bytes) <= 6_000_000:
                    break
                text = text[: int(len(text) * 0.6)]
                pcm, sr, duration = tts.say(text)
                data_bytes = encode_pcm(pcm, sample_rate=sr, bitrate=BITRATE, out_sample_rate=OUT_SAMPLE_RATE)
            if len(data_bytes) > 6_200_000:
                log(f"  ses çok büyük, atlandı: {len(data_bytes) / 1048576:.1f} MB")
                continue
            upload(it["id"], data_bytes, duration, recipe)
            ok += 1
            done += 1
            log(
                f"  [{i}/{len(todo)}] {duration:5.1f} sn · {len(data_bytes) / 1024:5.0f} KB"
                f" · {it['title'][:48]}"
            )
        except Exception as exc:  # noqa: BLE001
            fail += 1
            log(f"  [{i}/{len(todo)}] HATA: {str(exc)[:90]}")

    elapsed = max(0.001, time.time() - start)
    rate = done / elapsed * 60 if done else 0
    log(f"tamam · {ok} ses · {fail} hata · {rate:.1f} haber/dk")
    kalan = len(todo) - ok - fail
    _report(recipe, ok, fail, rate, kalan)


def _report(recipe, ok, fail, rate, remaining):
    payload = {
        "ok": True,
        "engine": "ahenk-cep",
        "recipe": recipe,
        "produced": ok,
        "failed": fail,
        "perMinute": round(rate, 2),
        "remaining": remaining,
        "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    try:
        req = urllib.request.Request(
            f"{API}/api/state/audio",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={
                "content-type": "application/json",
                "x-collect-secret": SECRET,
                "user-agent": UA,
            },
        )
        with urllib.request.urlopen(req, timeout=30) as res:
            res.read()
    except Exception as exc:  # noqa: BLE001
        log(f"durum yazilamadi: {str(exc)[:80]}")


if __name__ == "__main__":
    main()
