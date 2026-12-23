# 🚀 EĞİTİM HABERLERİ & E-GAZETE PORTALI — AGENTS.MD (ANA PROJE REHBERİ)

> **BU DOSYA HAKKINDA:**  
> Bu belge, projeyi sıfırdan devralan veya Windows sıfırlandıktan sonra projeyi ilk kez inceleyen herhangi bir **Yapay Zeka Ajanı (AI Coding Agent)** veya **Yazılım Geliştirici** için hazırlanmış **nihai ve eksiksiz sistem referansıdır**.  
> Projenin tüm mimarisi, veritabanı ID'leri, API uç noktaları, hesap/anahtar yapılandırmaları, e-Gazete motoru ve dağıtım adımları aşağıda eksiksiz belgelenmiştir. Başka hiçbir kaynağa sormaya gerek kalmadan projenin tüm mantığına buradan hakim olabilirsiniz.

---

## 1. PROJE KİMLİĞİ VE CANLI SİSTEM ADRESLERİ

| Alan | Değer / Açıklama |
| :--- | :--- |
| **Proje Adı** | Eğitim Haberleri & e-Gazete Portalı |
| **Ana Canlı Alan Adı (Custom Domain)** | `https://corummesem.com.tr` |
| **Canlı Frontend (Cloudflare Workers Assets)** | `https://egitim.omerzen.workers.dev` |
| **Canlı API (Cloudflare Worker Backend)** | `https://egitim-haberleri-api.omerzen.workers.dev` |
| **Supabase Projesi (Kimlik & Kullanıcılar)** | `https://jbcwqlymikipgsuvineb.supabase.co` |
| **Yerel Çalışma Dizini (Ana Repo)** | `C:\Users\ZEN-ROG\Desktop\[ Eğitim Haberleri ]\egitim-haberleri` |
| **Yerel Ayna Dizin (Production Mirror)** | `C:\Users\ZEN-ROG\Desktop\[ Egitim.Store ]\public_html` |

> ⚠️ **AYNA DEPO KURALI:** Ana depoda (`egitim-haberleri`) yapılan kritik güncellemeler (özellikle `worker/src/gazeteler.js`, `src/pages/GazetePage.tsx`, `src/pages/HomePage.tsx`, `src/lib/api.ts`), ikinci ayna depoya (`C:\Users\ZEN-ROG\Desktop\[ Egitim.Store ]\public_html`) kopyalanarak senkron tutulmalıdır.

---

## 2. TEKNOLOJİ YIĞINI (TECH STACK)

### Frontend:
* **Çatı:** React 19 + TypeScript + Vite 8
* **Stil:** Tailwind CSS v4 (`@tailwindcss/vite`)
* **İkonlar:** Lucide React (`lucide-react`)
* **Veri Yönetimi & Önbellek:** TanStack React Query (`@tanstack/react-query`)
* **Uluslararasılaştırma (i18n):** `react-i18next` + `i18next` (Türkçe varsayılan, İngilizce destekli)
* **PDF İşlemleri:** `pdf-lib` (Tarayıcı tarafında sayfaları yüksek çözünürlükle birleştirip PDF üretir)
* **Tarih Kütüphanesi:** `date-fns` (Türkçe yerelleştirme ile)
* **Dağıtım Platformu:** Cloudflare Workers Static Assets (`wrangler deploy`)

### Backend / API:
* **Çatı:** Cloudflare Workers (Modern V8 V8 Isolates, `nodejs_compat` etkin)
* **Veritabanı:** Cloudflare D1 (Dağıtık SQLite motoru — toplam 10 adet D1 veritabanı)
* **Zamanlanmış Görevler (Crons):** Cloudflare Triggers (`0 */3 * * *` — 3 saatte bir)
* **Metin-Ses Dönüştürme (TTS):** Python 3 + `edge-tts` / `ema-lightning` (7 adet D1 veritabanına dağıtık 3.5 GB ses arşivi)
* **Haber Toplayıcı (Collector):** Node.js tabanlı modüler toplayıcı (`worker/scripts/collect-local.mjs` ve GitHub Actions)

---

## 3. VERİTABANI VE DEPOLAMA MİMARİSİ (CLOUDFLARE D1 & SUPABASE)

Cloudflare D1'in ücretsiz kademesinde veritabanı başına **500 MB**, hesap başına toplam **5 GB (10 Veritabanı)** sınırı vardır. Sistemimiz bu 10 veritabanının tamamını kusursuz şekilde bölümlendirmiştir:

```
                                 [ Cloudflare D1 (5 GB Toplam) ]
                                                │
         ┌──────────────────┬───────────────────┴───────────────────┬──────────────────┐
         ▼                  ▼                                       ▼                  ▼
  [ 1. DB (500 MB) ]  [ 2. DB_IMAGES (500 MB) ]             [ 4. DB_AUDIO (500 MB) ]  ... [ 10. DB_AUDIO_7 (500 MB) ]
  • Haber metinleri    • Haber kapak görselleri (Bölüm 1)    • MP3 Ses Dosyaları       • MP3 Ses Dosyaları (Bölüm 7)
  • Yorumlar, Beğeni   • /img/... endpoint'i                 • 24 kHz mono             • Biri dolunca sonrakine
  • Sistem Önbelleği  [ 3. DB_IMAGES_2 (500 MB) ]            • Biri dolunca sonrakine  • TOPLAM 7 DB = 3.5 GB SES!
  • e-Gazete önbellek  • Görseller taşınca Bölüm 2           • Hiçbir ses silinmez!
```

### 10 D1 Veritabanı Listesi ve Bağlayıcı (Binding) ID'leri:

| Binding Adı | Veritabanı Adı (D1 Database Name) | Database ID (UUID) | Kullanım Amacı |
| :--- | :--- | :--- | :--- |
| **`DB`** | `egitim-haberleri` | `6d96cbf2-3732-4d43-bc0f-db17b9bb2c12` | Temel veriler, haberler, yorumlar, analitik, `system_settings` önbelleği |
| **`DB_IMAGES`** | `egitim-haberleri-images` | `c384063d-731c-4a46-8284-9a84f6e8ac5a` | Görsel deposu Bölüm 1 (500 MB) |
| **`DB_IMAGES_2`** | `egitim-haberleri-images-2` | `8be988e5-f0c1-4fa1-8947-b5e9415b6a76` | Görsel deposu Bölüm 2 (500 MB - DB 1 dolunca otomatik devam eder) |
| **`DB_AUDIO`** | `egitim-haberleri-audio` | `45b0d7fe-eb3a-44bf-b976-1dddad94034b` | Ses deposu Bölüm 1 (500 MB) |
| **`DB_AUDIO_2`** | `egitim-haberleri-audio-2` | `ac4fce36-4c27-4a81-b2b7-bcf8a63685d7` | Ses deposu Bölüm 2 (500 MB) |
| **`DB_AUDIO_3`** | `egitim-haberleri-audio-3` | `23af8794-0657-43f0-857f-c10a1d283fd8` | Ses deposu Bölüm 3 (500 MB) |
| **`DB_AUDIO_4`** | `egitim-haberleri-audio-4` | `585e5a72-23f9-4829-88e6-57898a34e8ec` | Ses deposu Bölüm 4 (500 MB) |
| **`DB_AUDIO_5`** | `egitim-haberleri-audio-5` | `800d076d-4db6-41e3-a936-38e2f2aec5be` | Ses deposu Bölüm 5 (500 MB) |
| **`DB_AUDIO_6`** | `egitim-haberleri-audio-6` | `3a1c2f0b-f77d-4651-bde2-870e1eeb5c4f` | Ses deposu Bölüm 6 (500 MB) |
| **`DB_AUDIO_7`** | `egitim-haberleri-audio-7` | `1425a28a-8a85-4d1b-b40a-c943fcfc07ba` | Ses deposu Bölüm 7 (500 MB) |

> 🎙️ **SES (TTS) MİMARİSİ HAKKINDA:**  
> Sesler 7 ayrı veritabanına (`DB_AUDIO` .. `DB_AUDIO_7`) sırayla yazılır. Bir veritabanı 480 MB'a yaklaştığında otomatik olarak bir sonraki veritabanına geçer. Toplam 3.5 GB kapasite dolana kadar hiçbir ses silinmez.

### Supabase Kullanıcı ve Kimlik Yönetimi:
* **Proje URL:** `https://jbcwqlymikipgsuvineb.supabase.co`
* **Anon Key:**  
  `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpiY3dxbHltaWtpcGdzdXZpbmViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzODM4MjIsImV4cCI6MjEwNzk1OTgyMn0.ZlJpgeOf51-Wset59bLYRBdnmO3bi5xYWU7eKyYEnaU`
* **İşlev:** Kullanıcı girişi, kayıt, profil, oturum kontrolü ve favori takipleri.

---

## 4. E-GAZETE VE GÜNÜN MANŞETLERİ MOTORU (`worker/src/gazeteler.js`)

`/gazete` sayfasında **18 Adet Tam Sayı Gazete** ve **15 Ulusal Gazete Manşeti** listelenir.

### 18 Tam Sayı Gazete (Zorunlu Sıralama ve Çalışma Algoritmaları):

1. **AKŞAM**
   * **Tip:** Resmî Tek Parça PDF + Orijinal Kapak
   * **Kaynak:** Esmedya API (`https://members.esmedya.com.tr/`)
   * **Mekanizma:** En son sayının UUID'si ve `IssueDate` çekilir, doğrudan tam sayfa PDF linki verilir.

2. **CUMHURİYET**
   * **Tip:** Resmî Tek Parça PDF
   * **Kaynak:** Cumhuriyet e-Arşiv API (`https://egazete.cumhuriyet.com.tr/Archive/`)
   * **Mekanizma:** Bugün veya dünün sayısını tespit eder, doğrudan 30-40 MB tam baskı PDF'ini sunar.

3. **SÖZCÜ**
   * **Tip:** Çoklu Sayfa (20-22 Syf) + İstemci Tarafı PDF İndirme
   * **Kaynak:** `https://www.sozcu.com.tr/e-gazete`
   * **Mekanizma:** Bugün (`todayIso`) ve dün (`yesterdayIso`) ilk sayfa görsel kimlikleri karşılaştırılır. Gece saatlerinde 6 Kasım henüz çıkmamışsa dünün tarihi dinamik yazılır; sabah çıkınca otomatik yeni güne geçer.

4. **POSTA**
   * **Tip:** Çoklu Sayfa (16 Syf Ana Gazete) + İstemci Tarafı PDF İndirme
   * **Kaynak:** Demirören Voltran e-Gazete API (`voltran-egazeteapi.hurriyet.com.tr`)
   * **Mekanizma:** Çoklu gün ve `smartDate` taraması yapar. Bölge eklerini (İzmir, Aydın vb.) eler, 16 sayfalık ana gazeteyi seçer. Görseller Hurimg CDN'den dinamik ölçekleme ile çekilir.

5. **AYDINLIK**
   * **Tip:** Resmî Tek Parça PDF
   * **Kaynak:** `https://egazete.aydinlik.com.tr/`
   * **Mekanizma:** Tarih bazlı (`Aydinlik-YYMMDD.pdf`) otomatik URL probing stratejisi ile doğrudan orijinal PDF ve kapağı getirir.

6. **TÜRKGÜN**
   * **Tip:** Resmî Tek Parça PDF (27.4 MB Orijinal Baskı)
   * **Kaynak:** `https://www.turkgun.com/e-gazeteler`
   * **Mekanizma:** Detay sayfasını tarar, tam çözünürlüklü kapak ve doğrudan PDF dosyasını çeker.

7. **MİLLİ GAZETE**
   * **Tip:** Resmî Tek Parça Birleştirilmiş PDF (~9.2 MB)
   * **Kaynak:** `https://api.milligazete.com.tr/api/newspapers/publishDate?value=YYYY-MM-DD`
   * **Mekanizma:** `newspaperFile.path` üzerinden resmî `..._newspaper_merge.pdf` dosyasını çeker. Kapak görseli GZT / TE Bilişim üzerinden dinamik alınır. Eğer gece baskı revizyonu nedeniyle dosya geçici olarak çekilmişse (`newspaperFile: null`), kırık link vermemek için otomatik bir önceki güne döner.

8. **YENİÇAĞ**
   * **Tip:** Çoklu Sayfa (16 Syf HD) + İstemci Tarafı PDF İndirme
   * **Kaynak:** `https://www.yenicaggazetesi.com/egazete`
   * **Mekanizma:** Slug analizi ve arşiv taramasıyla 16 sayfanın tamamını yüksek çözünürlükte çeker.

9. **SONSÖZ**
   * **Tip:** Resmî Tek Parça PDF (7.15 MB)
   * **Kaynak:** `https://sonsoz.com.tr/egazete/`
   * **Mekanizma:** Güncel günün detay sayfasına gider, TE Bilişim CDN'indeki tam PDF ve 600x900 kapağı alır.

10. **FANATİK**
    * **Tip:** Çoklu Sayfa (6 Syf Spor Baskısı) + İstemci Tarafı PDF İndirme
    * **Kaynak:** Demirören Voltran API (`voltran-egazeteapi.hurriyet.com.tr`)
    * **Mekanizma:** `fullNameUrl` üzerinden dinamik `/75/600x1015/` kapak görseli türetir (404 vermez).

11. **ANALİZ**
    * **Tip:** Çoklu Sayfa (16 Syf HD) + İstemci Tarafı PDF İndirme
    * **Kaynak:** `https://www.analizgazetesi.com.tr/gazete/`
    * **Mekanizma:** Liste sayfasından güncel sayının detay linkini yakalar, 16 sayfanın tüm yüksek çözünürlüklü görsellerini ve thumbmaker kapaklarını çeker.

12. **ANAYURT**
    * **Tip:** Çoklu Sayfa (8 Syf WebP) + İstemci Tarafı PDF İndirme
    * **Kaynak:** `https://anayurtgazetesi.com/arsiv`
    * **Mekanizma:** Son 4 günün arşiv sayfalarını tarar, `daktilo.com` CDN'indeki tam çözünürlüklü sayfa görsellerini sıralı çeker.

13. **BATMAN SONSÖZ**
    * **Tip:** Çoklu Sayfa (6 Syf WebP) + İstemci Tarafı PDF İndirme
    * **Kaynak:** `https://www.batmansonsoz.net/galeriler/e-gazete/`
    * **Mekanizma:** Güncel galeri sayfasından `newsdata.com.tr` CDN'indeki 6 sayfanın tamamını çeker, pazar hariç her gün yayınlanır.

14. **BAŞKENT**
    * **Tip:** Resmî Tek Parça PDF
    * **Kaynak:** `https://www.baskentgazete.com.tr/egazete`
    * **Mekanizma:** TE Bilişim altyapısından doğrudan güncel tarihli PDF'i ve 600x900 kapak görselini çeker.

15. **GÜNDEM (Giresun Gündem)**
    * **Tip:** Resmî Tek Parça PDF + Orijinal Kapak
    * **Kaynak:** `https://giresungundem.com/e-gazete/`
    * **Mekanizma:** Güncel sayının doğrudan PDF dosyasını ve WordPress `-pdf-707x1024.jpg` kapak görselini çeker.

16. **KADIKÖY (Gazete Kadıköy)**
    * **Tip:** Resmî Tek Parça Haftalık PDF + Orijinal Kapak
    * **Kaynak:** `https://www.gazetekadikoy.com.tr/e-gazete`
    * **Mekanizma:** Haftalık Cuma baskılarının tam PDF dosyasını ve orijinal sayfa kapağını çeker.

17. **HAKİMİYET (Çorum Hakimiyet)**
    * **Tip:** Resmî Tek Parça PDF
    * **Kaynak:** `https://www.corumhakimiyet.net/egazete`
    * **Mekanizma:** TE Bilişim altyapısından doğrudan güncel tarihli PDF'i çeker.

18. **ÇORUM HABER**
    * **Tip:** Resmî Tek Parça PDF
    * **Kaynak:** `https://corumhaber.net/e-gazete`
    * **Mekanizma:** TE Bilişim altyapısından doğrudan günün tam baskı PDF'ini çeker.

---

## 5. ÇEVRİMDIŞI KURULUM VE ARAÇLAR DİZİNİ (`tools/`)

Windows sıfırlandığında bilgisayara sıfırdan geliştirme ortamı kurmak için `tools/` klasörü hazırlanmıştır:

* **`tools/node-v22.14.0-x64.msi`** → Node.js LTS 64-bit Kurulum Paketi (İnternetsiz kurulabilir)
* **`tools/python-3.12.9-amd64.exe`** → Python 3.12 64-bit Kurulum Paketi (İnternetsiz kurulabilir)
* **`tools/Git-2.48.1-64-bit.exe`** → Git for Windows 64-bit Kurulum Paketi (İnternetsiz kurulabilir)
* **`tools/KURULUM.bat`** → Tek tıkla tüm ortamı sessizce (silent) kuran, PATH değişkenlerini ayarlayan ve bağımlılıkları yükleyen ana betik.
* **`tools/GELISTIRME_BASLAT.bat`** → Tek tıkla yerel geliştirme sunucularını (`npm run dev` ve `npm run dev:worker`) başlatan betik.
* **`tools/CANLIYA_DAGIT.bat`** → Tek tıkla hem Worker API'yi hem de Frontend'i Cloudflare'a dağıtan (`deploy`) betik.

---

## 6. SIK KULLANILAN KOMUTLAR VE ÇALIŞMA YÖNERGELERİ

### 1. Bağımlılıkları Yükleme:
```bash
npm install
```

### 2. Yerel Geliştirme (Local Dev):
* **Frontend:**
  ```bash
  npm run dev
  ```
  *(Genellikle `http://localhost:5173` adresinde açılır)*
* **Worker API:**
  ```bash
  npm run dev:worker
  ```
  *(Genellikle `http://localhost:8787` adresinde açılır)*

### 3. Canlıya Dağıtım (Production Deployment):
* **Sadece Worker API'yi güncellemek ve dağıtmak:**
  ```bash
  npm run deploy:worker
  ```
* **Frontend ve Statik Arayüzü güncellemek ve dağıtmak:**
  ```bash
  npm run deploy
  ```

### 4. Haber Toplayıcıyı Elle Çalıştırma:
```bash
node worker/scripts/collect-local.mjs
```

### 5. Ses (TTS) Sentezleyicisini Çalıştırma:
```bash
python worker/scripts/tts_generate.py
```

---

## 7. YENİ YAPAY ZEKA AJANLARI İÇİN ALTIN KURALLAR

1. **D1 Audio Veritabanlarını Silmeyin veya Birleştirmeyin:**  
   7 adet audio veritabanı (`DB_AUDIO` .. `DB_AUDIO_7`), ücretsiz Cloudflare kotasında 3.5 GB ses depolamak için özel olarak tasarlanmıştır. Bu bağlayıcıları tek bir veritabanına indirmeyin.
2. **e-Gazete Sıralamasını Bozmayın:**  
   Kullanıcının belirlediği 18'li gazete sıralaması sabittir: `Akşam, Cumhuriyet, Sözcü, Posta, Aydınlık, Türkgün, Milli Gazete, Yeniçağ, Sonsöz, Fanatik, Analiz, Anayurt, Batman Sonsöz, Başkent, Gündem, Kadıköy, Hakimiyet, Çorum Haber`. Yeni gazete eklenirken sırası kullanıcıdan onay alınarak belirlenmelidir.
3. **Önbellek (Cache) Geçerliliğini Koruyun:**  
   `worker/src/gazeteler.js` içindeki `cachedData.data.tam_sayi.length >= 16` kuralı korunmalıdır. Gazete sayısı değiştikçe bu sayı güncellenmelidir.
4. **Ana Sayfa "Son Haberler" (Top 5) Prensibi:**  
   Ana sayfadaki `Son Haberler` kartı her zaman en son yayınlanan (`publishedAt` azalan sıralı) haberleri listelemelidir. Eski `views` sıralaması kullanılmamalıdır.
5. **Ayna Depoyu Unutmayın:**  
   Kod değişiklikleri yapıldığında `C:\Users\ZEN-ROG\Desktop\[ Egitim.Store ]\public_html` dizini ile senkronize edildiğinden emin olun.
