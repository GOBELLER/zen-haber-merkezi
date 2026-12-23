#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
zen-haber-merkezi.zenrecord.workers.dev — Günlük e-Gazete Arşivleme ve Senkronizasyon Sistemi
Çalışma Zamanları: 01:00, 05:00, 08:00, 12:00, 16:00 (TSI / UTC+3)

1. zen-haber-merkezi.zenrecord.workers.dev API'sinden güncel tam sayı gazetelerini çeker.
2. Vektörel PDF'i olanları doğrudan indirir; çok sayfalı resim olanları (Sözcü, Posta vb.)
   orijinal çözünürlükte indirip tek bir standart PDF haline getirir.
3. Dosyaları standart ve URL-dostu biçimde isimlendirir: Gazete_Adi_YYYY-MM-DD.pdf
4. zen-haber-merkezi.zenrecord.workers.dev/gazeteler/ FTP alanına yükler ve manifest.json'ı günceller.
5. İkincil çalışmalarda önceden yüklenmiş sayıları atlar (hızlı ve kotasız).
"""

import os
import sys
import io
import re
import json
import time
import hashlib
import base64
import zipfile
from datetime import datetime, timezone, timedelta
from ftplib import FTP
import urllib.request
import urllib.parse
from PIL import Image

import builtins
_orig_print = builtins.print
def print(*args, **kwargs):
    kwargs.setdefault('flush', True)
    return _orig_print(*args, **kwargs)

TURKEY_TZ = timezone(timedelta(hours=3))

TR_CHAR_MAP = {
    'ç': 'c', 'Ç': 'C',
    'ğ': 'g', 'Ğ': 'G',
    'ı': 'i', 'İ': 'I',
    'ö': 'o', 'Ö': 'O',
    'ş': 's', 'Ş': 'S',
    'ü': 'u', 'Ü': 'U'
}

TR_MONTH_MAP = {
    'ocak': '01', 'şubat': '02', 'mart': '03', 'nisan': '04',
    'mayıs': '05', 'haziran': '06', 'temmuz': '07', 'ağustos': '08',
    'eylül': '09', 'ekim': '10', 'kasım': '11', 'aralık': '12'
}

FTP_HOST = "ftp.zen-haber-merkezi.zenrecord.workers.dev"
FTP_USER = "omerzen@zen-haber-merkezi.zenrecord.workers.dev"
FTP_PASS = "Omerzen/1982"
FTP_DIR = "gazeteler"
MANIFEST_FILE = "manifest.json"
BASE_HTTP_URL = "https://zen-haber-merkezi.zenrecord.workers.dev/gazeteler/"

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

def get_standard_pdf_name(name, date_str):
    """Gazete adını ve tarihini temiz, standart dosya adına çevirir."""
    clean = str(name).strip()
    for tr, en in TR_CHAR_MAP.items():
        clean = clean.replace(tr, en)
    clean = re.sub(r'[^a-zA-Z0-9]+', '_', clean).strip('_')

    # Tarihi YYYY-MM-DD formatına çevir
    iso = None
    if date_str:
        # Eğer ISO ise
        m_iso = re.search(r'(\d{4})-(\d{1,2})-(\d{1,2})', date_str)
        if m_iso:
            y, m, d = m_iso.groups()
            iso = f"{y}-{int(m):02d}-{int(d):02d}"
        else:
            # "9 Kasım 2026" veya "09.11.2026"
            m_dot = re.search(r'(\d{1,2})\.(\d{1,2})\.(\d{4})', date_str)
            if m_dot:
                d, m, y = m_dot.groups()
                iso = f"{y}-{int(m):02d}-{int(d):02d}"
            else:
                m_txt = re.search(r'(\d{1,2})\s+([a-zA-ZçğıöşüÇĞİÖŞÜ]+)\s+(\d{4})', date_str)
                if m_txt:
                    d, mo_txt, y = m_txt.groups()
                    mo_num = TR_MONTH_MAP.get(mo_txt.lower(), '01')
                    iso = f"{y}-{mo_num}-{int(d):02d}"

    if not iso:
        now = datetime.now(TURKEY_TZ)
        iso = now.strftime('%Y-%m-%d')

    return f"{clean}_{iso}.pdf", iso

def http_get(url, referer=None, timeout=30):
    """Güvenilir HTTP GET isteği."""
    headers = {'User-Agent': UA}
    if referer:
        headers['Referer'] = referer
    
    # Bağıl veya tam URL kontrolü
    if url.startswith('/'):
        url = 'https://zen-haber-merkezi.zenrecord.workers.dev' + url

    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read()
    except Exception as e:
        print(f"      [Hata] HTTP GET {url[:60]}... -> {e}")
        return None

# ----------------------------------------------------------------- DÜNYA & EKONOMİ VEKTÖREL MOTOR
PR_SERVICES = {
    'dunya': {
        'name': 'Dünya',
        'cid': '9kpc',
        'file_prefix': 'Dunya',
        'cert_id': '-2013315690',
        'client_ver': '7.0.250212',
        'activation_no': '8d6b80fa-11f0-4184-a32e-a0679437abc1',
        'client_no': 1353385447,
        'key': base64.b64decode('vB1ExiE67oG2LsaUqaXeng==')
    },
    'ekonomi': {
        'name': 'Nasıl Bir Ekonomi',
        'cid': '4736',
        'file_prefix': 'Nasil_Bir_Ekonomi',
        'cert_id': '-2012970443',
        'client_ver': '6.6.240222',
        'activation_no': '7dacef93-c68b-44ab-9010-1d7b6c692551',
        'client_no': -1520377308,
        'key': base64.b64decode('0BijVAWaF5JcfwFTWiMSPA==')
    }
}

def pr_rc4(key, data):
    S = list(range(256))
    j = 0
    for i in range(256):
        j = (j + S[i] + key[i % len(key)]) & 0xFF
        S[i], S[j] = S[j], S[i]
    out = bytearray(len(data))
    i = j = 0
    for n, c in enumerate(data):
        i = (i + 1) & 0xFF
        j = (j + S[i]) & 0xFF
        S[i], S[j] = S[j], S[i]
        out[n] = c ^ S[(S[i] + S[j]) & 0xFF]
    return bytes(out)

def pr_parse_xref(data):
    objs = {}
    m = None
    for m in re.finditer(rb'startxref\s+(\d+)', data[-2048:]):
        pass
    if not m:
        return objs
    offset = int(m.group(1))
    seen = set()
    sub = re.compile(rb'\s*(\d+)\s+(\d+)\s*')
    em = re.compile(rb'(\d{10})\s(\d{5})\s([nf])')
    while offset and offset not in seen and 0 <= offset < len(data):
        seen.add(offset)
        p = offset
        if data[p:p + 4] != b'xref':
            break
        p += 4
        while True:
            mm = sub.match(data, p)
            if not mm:
                break
            start, cnt = int(mm.group(1)), int(mm.group(2))
            p = mm.end()
            for k in range(cnt):
                e = em.match(data, p)
                if not e:
                    break
                if e.group(3) == b'n':
                    num = start + k
                    if num not in objs:
                        objs[num] = (int(e.group(1)), int(e.group(2)))
                p = e.end()
                while data[p:p + 1] in (b'\r', b'\n', b' '):
                    p += 1
        nxt = re.compile(rb'/Prev\s+(\d+)').search(data, p, p + 4000)
        if not nxt:
            break
        offset = int(nxt.group(1))
    return objs

def pr_scan_obj(data, off):
    m = re.compile(rb'(\d+)\s+(\d+)\s+obj\b').match(data, off)
    if not m:
        return None
    i = m.end()
    s = data.find(b'stream', i)
    if s < 0 or s > i + 4096:
        return None
    return int(m.group(1)), int(m.group(2)), i, s

def pr_stream_pos(data, s_off):
    p = s_off + 6
    if p < len(data) and data[p:p + 2] == b'\r\n':
        return p + 2
    if p < len(data) and data[p] in (10, 13):
        return p + 1
    return p

def pr_resolve_length(data, dic, objs):
    m = re.search(rb'/Length\s+(\d+)\s+0\s+R\b', dic)
    if m:
        ref = int(m.group(1))
        if ref in objs:
            roff = objs[ref][0]
            val = re.search(rb'(\d+)\s+0\s+obj\s*(\d+)\s*endobj', data[roff:roff + 200])
            if val:
                return int(val.group(2))
    m = re.search(rb'/Length\s+(\d+)\b', dic)
    if m:
        return int(m.group(1))
    return None

def decrypt_vector_pdf_bytes(data, fk):
    objs = pr_parse_xref(data)
    if not objs:
        for m in re.finditer(rb'(\d+)\s+(\d+)\s+obj\b', data):
            objs[int(m.group(1))] = (m.start(), int(m.group(2)))

    out = bytearray(data)
    patched = 0
    for num, (off, gen) in objs.items():
        h = pr_scan_obj(data, off)
        if not h:
            continue
        p = pr_stream_pos(data, h[3])
        if p is None:
            continue
        dic = data[h[2]:h[3]]
        if b'/Crypt' not in dic and b'NDPD:CryptHandler' not in dic and b'FlateDecode' not in dic:
            continue
        ln = pr_resolve_length(data, dic, objs)
        if not ln or p + ln > len(data):
            continue

        raw = data[p:p + ln]
        k = hashlib.md5(fk + num.to_bytes(3, 'little') + gen.to_bytes(2, 'little')).digest()[:16]
        dec = pr_rc4(k, raw)
        out[p:p + ln] = dec
        patched += 1

    for m in re.finditer(rb'/Encrypt\s+\d+\s+\d+\s+R', out):
        out[m.start():m.end()] = b' ' * (m.end() - m.start())

    return bytes(out), patched

def fetch_pr_newspaper(srv_cfg, target_date_str=None):
    now = datetime.now(TURKEY_TZ)
    if not target_date_str:
        target_date_str = now.strftime('%Y%m%d')
    else:
        target_date_str = target_date_str.replace('-', '').strip()

    cid = srv_cfg['cid']
    issue_id = f"{cid}{target_date_str}00000000001001"
    act_url = (
        f"https://secure.newspaperdirect.com/dq/services/content-activation/activate3?"
        f"issue={issue_id}&certificateid={srv_cfg['cert_id']}&clientVer={srv_cfg['client_ver']}&"
        f"activationNumber={srv_cfg['activation_no']}&ClientNumber={srv_cfg['client_no']}&"
        f"ClientAddress=00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00&"
        f"thumbnailWidth=768&optionalParameters=true"
    )

    xml_raw = http_get(act_url)
    if not xml_raw:
        return None, None
    xml = xml_raw.decode('utf-8', 'replace')

    m_dl = re.search(r'<DownloadUrls>(.*?)</DownloadUrls>', xml, re.S)
    if not m_dl:
        return None, None
    urls = re.findall(r'<Url>([^<]+)</Url>', m_dl.group(1))
    if not urls:
        return None, None

    enc_pdf = http_get(urls[0], timeout=90)
    if not enc_pdf or len(enc_pdf) < 50000:
        return None, None

    dec_pdf, patched = decrypt_vector_pdf_bytes(enc_pdf, srv_cfg['key'])
    if not dec_pdf or patched < 20:
        return None, None

    cover_bytes = None
    m_th = re.search(r'<ThumbnailUrlsByWidth>(.*?)</ThumbnailUrlsByWidth>', xml, re.S)
    if m_th:
        th_urls = re.findall(r'<Url>([^<]+)</Url>', m_th.group(1))
        if th_urls:
            zip_raw = http_get(th_urls[0], timeout=30)
            if zip_raw:
                try:
                    with zipfile.ZipFile(io.BytesIO(zip_raw)) as z:
                        for n in z.namelist():
                            if n.endswith('p1.png') or n.endswith('p01.png') or n.endswith('p1.jpg'):
                                im = Image.open(io.BytesIO(z.read(n))).convert('RGB')
                                out_im = io.BytesIO()
                                im.save(out_im, format='JPEG', quality=85)
                                cover_bytes = out_im.getvalue()
                                break
                except Exception:
                    pass

    return dec_pdf, cover_bytes

def images_to_pdf(image_buffers):
    """Görsel dizisini (JPEG/PNG/WebP) tek bir yüksek kaliteli PDF'e birleştirir."""
    pil_images = []
    for buf in image_buffers:
        try:
            im = Image.open(io.BytesIO(buf))
            if im.mode in ('RGBA', 'LA', 'P'):
                im = im.convert('RGB')
            elif im.mode != 'RGB':
                im = im.convert('RGB')
            pil_images.append(im)
        except Exception as e:
            print(f"      [Uyarı] Sayfa görseli açılamadı: {e}")

    if not pil_images:
        return None

    out = io.BytesIO()
    pil_images[0].save(out, format='PDF', save_all=True, append_images=pil_images[1:], resolution=100.0)
    return out.getvalue()

def connect_ftp():
    """FTP sunucusuna bağlanır ve gazeteler dizinine geçer."""
    ftp = FTP(FTP_HOST, timeout=25)
    ftp.login(FTP_USER, FTP_PASS)
    ftp.cwd(FTP_DIR)
    return ftp

def get_remote_manifest(ftp):
    """Sunucudaki manifest.json dosyasını çeker veya boş oluşturur."""
    buf = io.BytesIO()
    try:
        ftp.retrbinary(f'RETR {MANIFEST_FILE}', buf.write)
        return json.loads(buf.getvalue().decode('utf-8'))
    except Exception:
        return {
            "title": "zen-haber-merkezi.zenrecord.workers.dev e-Gazete Arşivi",
            "updatedAt": datetime.now(TURKEY_TZ).isoformat(),
            "files": {}
        }

def save_remote_manifest(ftp, manifest):
    """Güncellenmiş manifest.json dosyasını FTP'ye yazar."""
    manifest["updatedAt"] = datetime.now(TURKEY_TZ).isoformat()
    raw = json.dumps(manifest, indent=2, ensure_ascii=False).encode('utf-8')
    ftp.storbinary(f'STOR {MANIFEST_FILE}', io.BytesIO(raw))

def archive_all():
    print(f"\n=======================================================")
    print(f"  📰 zen-haber-merkezi.zenrecord.workers.dev e-Gazete Arşivleme Başlatıldı")
    print(f"  🕒 Zaman: {datetime.now(TURKEY_TZ).strftime('%Y-%m-%d %H:%M:%S')} (TSI)")
    print(f"=======================================================\n")

    # 1. Canlı gazeteler listesini al
    api_url = "https://zen-haber-merkezi.zenrecord.workers.dev/api/gazeteler?fresh=1"
    print(f"[*] Canlı gazete verisi çekiliyor: {api_url}")
    api_raw = http_get(api_url)
    if not api_raw:
        print("[!] Gazete listesi API'sinden yanıt alınamadı, işlem durduruldu.")
        return

    data = json.loads(api_raw.decode('utf-8'))
    tam_sayi = data.get('tam_sayi', [])
    print(f"[✓] {len(tam_sayi)} adet gazete yayını tespit edildi.")

    # 2. FTP bağlantısı ve manifest
    print(f"[*] FTP alanına bağlanılıyor: {FTP_HOST}/{FTP_DIR}")
    ftp = connect_ftp()
    manifest = get_remote_manifest(ftp)
    existing_files = manifest.get("files", {})
    print(f"[✓] Mevcut arşivde {len(existing_files)} adet kayıtlı gazete var.\n")

    uploaded_count = 0
    skipped_count = 0
    failed_count = 0

    # 2.1 Dünya ve Nasıl Bir Ekonomi (NBE) Orijinal Vektörel PDF Çözüm ve Arşivleme
    now_iso = datetime.now(TURKEY_TZ).strftime('%Y-%m-%d')
    for srv_key, srv in PR_SERVICES.items():
        pdf_name = f"{srv['file_prefix']}_{now_iso}.pdf"
        cover_name = f"{srv['file_prefix']}_kapak.jpg"

        if pdf_name in existing_files:
            file_meta = existing_files[pdf_name]
            size_mb = round(file_meta.get('size', 0) / (1024 * 1024), 2)
            print(f"[*] [ATLANDI] {srv['name']} ({pdf_name}, {size_mb} MB) zaten arşivde mevcut.")
            skipped_count += 1
            continue

        print(f"[*] [İŞLENİYOR] {srv['name']} ({now_iso}) Orijinal Vektörel PDF çözülüyor...")
        dec_pdf, cover_bytes = fetch_pr_newspaper(srv, now_iso)
        if dec_pdf and len(dec_pdf) > 50000:
            try:
                print(f"    -> FTP'ye yükleniyor: {pdf_name} ({round(len(dec_pdf)/(1024*1024), 2)} MB)...")
                ftp.storbinary(f'STOR {pdf_name}', io.BytesIO(dec_pdf))

                if cover_bytes:
                    ftp.storbinary(f'STOR {cover_name}', io.BytesIO(cover_bytes))

                existing_files[pdf_name] = {
                    "name": srv['name'],
                    "date": now_iso,
                    "iso": now_iso,
                    "size": len(dec_pdf),
                    "url": f"{BASE_HTTP_URL}{pdf_name}",
                    "uploadedAt": datetime.now(TURKEY_TZ).isoformat()
                }
                uploaded_count += 1
                print(f"    [✓] YÜKLENDİ: {BASE_HTTP_URL}{pdf_name}\n")
            except Exception as e:
                print(f"    [!] FTP Yükleme hatası ({srv['name']}): {e}\n")
                failed_count += 1
        else:
            print(f"    [!] {srv['name']} vektörel PDF çözülemedi veya henüz basılmadı.\n")

    for idx, g in enumerate(tam_sayi, 1):
        name = g.get('name', 'Bilinmeyen')
        raw_date = g.get('date', '')
        pdf_name, iso_date = get_standard_pdf_name(name, raw_date)

        # Önceden yüklenmiş mi kontrol et
        if pdf_name in existing_files:
            file_meta = existing_files[pdf_name]
            size_mb = round(file_meta.get('size', 0) / (1024 * 1024), 2)
            print(f"[{idx}/{len(tam_sayi)}] [ATLANDI] {pdf_name} ({size_mb} MB) zaten arşivde mevcut.")
            skipped_count += 1
            continue

        print(f"[{idx}/{len(tam_sayi)}] [İŞLENİYOR] {name} ({raw_date}) -> {pdf_name}")
        pdf_bytes = None

        # 1. Hazır PDF var mı?
        direct_pdf = g.get('pdf')
        if direct_pdf and direct_pdf.startswith('http') and not 'zen-haber-merkezi.zenrecord.workers.dev' in direct_pdf:
            print(f"    -> Doğrudan PDF indiriliyor: {direct_pdf[:70]}...")
            pdf_bytes = http_get(direct_pdf, referer="https://zen-haber-merkezi.zenrecord.workers.dev")
            if pdf_bytes and len(pdf_bytes) > 20000 and pdf_bytes[:5].startswith(b'%PDF-'):
                print(f"    [✓] Orijinal PDF başarıyla indirildi ({round(len(pdf_bytes)/(1024*1024), 2)} MB)")
            else:
                pdf_bytes = None

        # 2. Çok sayfalı resimler var mı? (Sözcü, Posta, Yeniçağ, vb.)
        pages = g.get('pages', [])
        if not pdf_bytes and pages and len(pages) > 0:
            print(f"    -> Çok sayfalı baskı tespit edildi ({len(pages)} sayfa). Sayfalar indiriliyor...")
            page_buffers = []
            for p in pages:
                img_url = p.get('img') or p.get('thumb')
                if not img_url:
                    continue
                # Eğer vekil linki ise doğrudan veya çözerek indir
                img_buf = http_get(img_url, referer="https://zen-haber-merkezi.zenrecord.workers.dev")
                if img_buf and len(img_buf) > 3000:
                    page_buffers.append(img_buf)
            
            if len(page_buffers) >= max(1, int(len(pages) * 0.7)):
                print(f"    [*] {len(page_buffers)} sayfa birleştirilip PDF üretiliyor...")
                pdf_bytes = images_to_pdf(page_buffers)
                if pdf_bytes:
                    print(f"    [✓] {len(page_buffers)} sayfalık PDF üretildi ({round(len(pdf_bytes)/(1024*1024), 2)} MB)")

        # 3. PDF elde edildiyse FTP'ye yükle
        if pdf_bytes and len(pdf_bytes) > 20000:
            try:
                print(f"    -> FTP'ye yükleniyor: {pdf_name}...")
                ftp.storbinary(f'STOR {pdf_name}', io.BytesIO(pdf_bytes))
                
                # Manifest kaydı
                existing_files[pdf_name] = {
                    "name": name,
                    "date": raw_date,
                    "iso": iso_date,
                    "size": len(pdf_bytes),
                    "url": f"{BASE_HTTP_URL}{pdf_name}",
                    "uploadedAt": datetime.now(TURKEY_TZ).isoformat()
                }
                uploaded_count += 1
                print(f"    [✓] YÜKLENDİ: {BASE_HTTP_URL}{pdf_name}\n")
            except Exception as e:
                print(f"    [!] FTP Yükleme hatası: {e}\n")
                failed_count += 1
        else:
            print(f"    [!] PDF veya sayfa içeriği temin edilemedi.\n")
            failed_count += 1

    # 4. Manifest dosyasını kaydet
    manifest["files"] = existing_files
    try:
        save_remote_manifest(ftp, manifest)
        print(f"[✓] manifest.json başarıyla güncellendi ({len(existing_files)} dosya).")
    except Exception as e:
        print(f"[!] Manifest kaydedilemedi: {e}")

    try:
        ftp.quit()
    except Exception:
        pass

    print(f"\n=======================================================")
    print(f"  🏁 Arşivleme Tamamlandı")
    print(f"  • Yeni Yüklenen: {uploaded_count}")
    print(f"  • Zaten Mevcut (Atlanan): {skipped_count}")
    print(f"  • Başarısız/Eksik: {failed_count}")
    print(f"=======================================================\n")

if __name__ == '__main__':
    archive_all()
