#!/usr/bin/env python3
"""
ZENPOD Haber Merkezi — günlük ses bülteni.

Günün yapay zeka, teknoloji, bilim, sinema, dizi, edebiyat ve kültür-sanat
haberlerini Gemini'ye özetletir, ardından Ahenk Cep TTS motoruyla sese çevirip
Worker'a yükler.
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ahenk_engine import AhenkEngine  # noqa: E402
from tts_text import clean_for_tts  # noqa: E402
from mp3 import encode_pcm  # noqa: E402

API = os.environ.get("VITE_API_URL", "").rstrip("/")
SECRET = os.environ.get("COLLECT_SECRET", "")
KEYS = [k.strip() for k in os.environ.get("GEMINI_API_KEYS", "").split(",") if k.strip()]
MAX_SECONDS = 720
MAX_WORDS = 1750
UA = "ZENHaberMerkezi-Podcast/2.0"

if not API or not SECRET:
    print("VITE_API_URL / COLLECT_SECRET eksik", file=sys.stderr)
    sys.exit(1)


def log(msg):
    print(f"[podcast] {msg}", flush=True)


def api_json(path):
    req = urllib.request.Request(f"{API}{path}", headers={"user-agent": UA})
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.loads(res.read().decode("utf-8"))


def api_post(path, payload):
    req = urllib.request.Request(
        f"{API}{path}",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "content-type": "application/json",
            "x-collect-secret": SECRET,
            "user-agent": UA,
        },
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.loads(res.read().decode("utf-8"))


def upload(article_id, data: bytes, duration: float):
    url = f"{API}/api/audio?id={urllib.parse.quote(article_id)}"
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "content-type": "audio/mpeg",
            "x-collect-secret": SECRET,
            "x-audio-duration": str(round(duration, 2)),
            "user-agent": UA,
            "x-audio-recipe": "podcast-ahenk-cep",
        },
    )
    with urllib.request.urlopen(req, timeout=180) as res:
        return res.status


SCRIPT_SYSTEM = """Sen günün yapay zeka, teknoloji, bilim, sinema, yabancı dizi, edebiyat ve kültür-sanat haberlerini sade, akıcı ve nesnel biçimde aktaran Türkçe bir haber bülteni editörüsün.

KURALLAR:
- Metin 1100 ile 1600 kelime arasında olsun (Ahenk Cep seslendirme hızında yaklaşık 6 ila 9 dakika sürecek zengin, derinlikli bir bülten).
- YALNIZCA sana verilen başlık ve özetlere dayan. Uydurma bilgi, sayı, tarih veya isim ekleme.
- GİRİŞ YAPMA: Kendini tanıtma ("Hoş geldiniz", "Merhaba dinleyiciler" gibi kalıplar YAZMA). Reklam veya abartılı sıfatlar KULLANMA.
- İlk cümleden itibaren DOĞRUDAN günün en dikkat çekici haberiyle başla.
- Önem sırasına göre devam et. Her haber için 4 ila 7 cümle yaz: ne oldu, arka planı nedir, neden önemli, sektöre ve günlük hayata nasıl bir etki yaratıyor.
- Yapay zeka modelleri (Gemini, Claude, Grok, DeepSeek, ChatGPT gibi), teknoloji, bilim, sinema, dizi, edebiyat ve kültür sanat başlıkları arasında doğal geçişler kullan.
- Aynı konudaki haberleri birleştir, tekrar etme.
- Hiçbir madde işareti, başlık işareti, bağlantı veya hashtag kullanma.
- NOKTALAMAYI KORU: cümle sonu nokta, virgül, tırnak ve iki nokta Türkçe yazım kurallarına göre yerli yerinde olsun (seslendirme bunu duraklama için kullanıyor).
- KAPANIŞ REKLAMI YAZMA: Son haberi nesnel biçimde tamamladıktan sonra bülteni sade biçimde bitir.
- Yalnızca bülten metnini yaz; başka hiçbir şey yazma."""


def write_script(items):
    """Gemini'ye bülten metnini yazdırır. Başarısız olursa None."""
    if not KEYS:
        log("GEMINI_API_KEYS yok, bülten metni üretilemiyor")
        return None
    payload = "\n\n".join(
        f"{i + 1}. BAŞLIK: {it['title']}\n   KATEGORİ: {it.get('category', '')}\n   ÖZET: {(it.get('excerpt') or '')[:300]}"
        for i, it in enumerate(items)
    )
    body = {
        "systemInstruction": {"parts": [{"text": SCRIPT_SYSTEM}]},
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            f"Bugünün ZEN Haber Merkezi gündemi ({len(items)} haber):\n\n{payload}\n\n"
                            "Giriş konuşması, selamlama veya reklam cümlesi olmadan doğrudan en önemli haberle başlayarak günün özet bültenini yaz."
                        )
                    }
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.65,
            "maxOutputTokens": 8192,
        },
    }
    for model in ("gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-flash-latest"):
        for key in KEYS:
            try:
                url = (
                    "https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{model}:generateContent?key={key}"
                )
                req = urllib.request.Request(
                    url,
                    data=json.dumps(body).encode("utf-8"),
                    method="POST",
                    headers={"content-type": "application/json"},
                )
                with urllib.request.urlopen(req, timeout=120) as res:
                    data = json.loads(res.read().decode("utf-8"))
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                )
                if text and len(text.split()) > 120:
                    log(f"bülten metni yazıldı ({model}, {len(text.split())} kelime)")
                    return text
            except Exception:
                continue
    return None


def main():
    if os.environ.get("PODCAST_DISABLED") == "1":
        log("kapalı (PODCAST_DISABLED=1)")
        return

    now = datetime.now(timezone.utc)
    day = now.strftime("%Y-%m-%d")
    episode_id = f"zenpod-{day}"

    try:
        existing = api_json("/api/podcast/episodes").get("episodes", [])
        if any(e.get("id") == episode_id for e in existing):
            log(f"{episode_id} zaten var, atlanıyor")
            return
    except Exception:
        pass

    data = api_json("/api/news?limit=80")
    items = data.get("items", [])
    cutoff = (now - timedelta(hours=30)).timestamp() * 1000
    todays = [
        it
        for it in items
        if it.get("id")
        and it.get("title")
        and it.get("publishedAt")
        and (datetime.fromisoformat(it["publishedAt"].replace("Z", "+00:00")).timestamp() * 1000)
        >= cutoff
    ]
    todays.sort(key=lambda x: x.get("publishedAt") or "", reverse=True)
    # 5-10 dakikalık bülten için 15-18 haber (özellikle AI + Teknoloji + Bilim + Kültür dengeli)
    todays = todays[:18]
    if not todays:
        log("bugüne ait haber yok, bölüm üretilmedi")
        return

    log(f"{len(todays)} haber bulundu")

    script = write_script(todays)
    if not script:
        log("bülten metni üretilemedi, atlanıyor")
        return

    tts = AhenkEngine(device="cpu")
    spoken = clean_for_tts(script)
    words = spoken.split()
    if len(words) > MAX_WORDS:
        spoken = " ".join(words[:MAX_WORDS])
    log(f"Ahenk Cep ile seslendirilecek metin: {len(spoken.split())} kelime")

    try:
        pcm, sr, total = tts.say(spoken)
    except Exception as exc:  # noqa: BLE001
        log(f"ses sentezi başarısız: {str(exc)[:120]}")
        return

    episode = encode_pcm(pcm, sample_rate=sr, bitrate="32k", out_sample_rate=24000)
    log(f"bölüm hazır: {total:.0f} sn · {len(episode) / 1024:.0f} KB")

    if total > MAX_SECONDS * 1.4:
        log("bölüm çok uzun, atlanıyor")
        return

    try:
        upload(episode_id, episode, total)
    except Exception as exc:  # noqa: BLE001
        log(f"bölüm yüklenemedi: {str(exc)[:120]}")
        return

    headlines = "\n".join(f"• {it['title']}" for it in todays[:6])
    description = (
        f"ZENPOD Haber Merkezi — {now.strftime('%d.%m.%Y')} günün teknoloji, bilim ve kültür gündemi.\n\n"
        f"{headlines}"
    )
    title = f"ZENPOD Haber Merkezi · {now.strftime('%d.%m.%Y')} · Günün gündemi"
    try:
        api_post(
            "/api/podcast/episode",
            {
                "id": episode_id,
                "title": title,
                "description": description,
                "duration": total,
            },
        )
    except Exception as exc:  # noqa: BLE001
        log(f"bölüm kaydedilemedi: {str(exc)[:120]}")
        return
    log("bölüm kaydedildi")


if __name__ == "__main__":
    main()
