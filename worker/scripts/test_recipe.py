#!/usr/bin/env python3
"""Okuma tarifi ve Ahenk Cep model dosyalarının hızlı doğrulaması."""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from tts_recipe import MODEL_DIR, MODEL_NAME, recipe_version  # noqa: E402
from tts_generate import select_queue  # noqa: E402


def main():
    assert MODEL_NAME == "ahenk-cep", f"Beklenen model ahenk-cep, gelen: {MODEL_NAME}"
    for fname in ("ahenk_cep.py", "config.json", "student.pt", "decoder.pt"):
        p = MODEL_DIR / fname
        assert p.exists() and p.stat().st_size > 0, f"Eksik model dosyası: {p}"

    trnorm_init = MODEL_DIR.parent / "trnorm" / "__init__.py"
    assert trnorm_init.exists(), f"Eksik trnorm paketi: {trnorm_init}"

    ver = recipe_version()
    assert ver.startswith("tts-") and len(ver) == 14, f"Geçersiz tarif sürümü: {ver}"

    # Politika: yalnızca hasAudio=False ve audioRetired=False olanlar sıraya girer
    sample = [
        {"id": "1", "hasAudio": False, "audioRetired": False, "body": ["Paragraf"]},
        {"id": "2", "hasAudio": True, "audioRetired": False, "body": ["Paragraf"]},
        {"id": "3", "hasAudio": False, "audioRetired": True, "body": ["Paragraf"]},
    ]
    fresh, stale = select_queue(sample, ver)
    assert [x["id"] for x in fresh] == ["1"], f"Hatalı kuyruk: {fresh}"
    assert stale == []
    print(f"[test_recipe] OK · model={MODEL_NAME} · recipe={ver}")


if __name__ == "__main__":
    main()
