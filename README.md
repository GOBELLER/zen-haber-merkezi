# ZEN Haber Merkezi

**Yapay Zeka, Teknoloji, Bilim, Sinema, Yabancı Dizi, Edebiyat ve Kültür Sanat** dünyasından yerli ve Türkçeye çevrilmiş global kaynaklarla çalışan, tamamen bağımsız modern haber platformu.

---

## Canlı Adresler (Cloudflare Altyapısı)
- **Web Sitesi (Frontend + SSR SEO Worker):** `https://zen-haber-merkezi.zenrecord.workers.dev`
- **API Worker (Backend + Cron + D1):** `https://zen-haber-merkezi-api.zenrecord.workers.dev`
- **Sağlık Kontrolü:** `https://zen-haber-merkezi-api.zenrecord.workers.dev/api/health`
- **GitHub Deposu:** `https://github.com/GOBELLER/zen-haber-merkezi`

*(İleride özel alan adı eklendiğinde Cloudflare Workers → `zen-haber-merkezi` → Custom Domains bölümünden tek tıkla bağlanabilir.)*

---

## 7 Ana Kategori
1. `yapay-zeka` — **Yapay Zeka** (Webrazzi, Swipeline, TechCrunch AI, MIT Tech Review, VentureBeat AI vb.)
2. `teknoloji` — **Teknoloji** (Webtekno, ShiftDelete, DonanımHaber, LOG, Technopat, CHIP, The Verge, Ars Technica, Wired)
3. `bilim` — **Bilim** (Evrim Ağacı, Bilimfili, Popular Science TR, Arkeofili, AA Bilim, ScienceDaily, Space.com, Nature, Phys.org)
4. `sinema` — **Sinema** (Filmloverss, Kayıp Rıhtım Sinema, IndieWire, Variety Film, Hollywood Reporter)
5. `yabanci-dizi` — **Yabancı Dizi** (Kayıp Rıhtım Dizi, Episode Dergi, Ranini TV, Variety TV, Deadline TV, Collider TV)
6. `edebiyat` — **Edebiyat** (Kayıp Rıhtım Edebiyat, Litera Edebiyat, Edebiyat Haber, K24 Kitap, Literary Hub, The Guardian Books)
7. `kultur-sanat` — **Kültür Sanat** (Artfulliving, Argonotlar, Bigumigu, Cumhuriyet Kültür, AA Kültür, BirGün Kültür, T24 Kültür, The Guardian Culture, Hyperallergic, Colossal)

---

## Mimari ve Veritabanları (Cloudflare Free Tier)
- **Hesap:** `galaxyv3rom@gmail.com` (Account ID: `f9090626a20a0a61201605735e2f3a32`)
- **D1 Veritabanları (5/10 slot kullanılıyor, 5 yedek slot boş):**
  - `zen-haber-merkezi` (`DB`): Haberler, köşe yazıları, yorumlar, beğeniler, podcastler, analitik
  - `zen-haber-merkezi-images` (`DB_IMAGES`) & `zen-haber-merkezi-images-2` (`DB_IMAGES_2`): Haber kapak görselleri
  - `zen-haber-merkezi-audio` (`DB_AUDIO`) & `zen-haber-merkezi-audio-2` (`DB_AUDIO_2`): Sesli haber ve podcast MP3'leri
- **D1 Kota Koruması:** `store.js` ve `columns.js` içinde akıllı ön-kontrol (`SELECT dedupe_key` ile değişmeyen satırlar yazılmaz), indeksli sütun koruması ve `index.js` bot filtresi aktiftir.
- **Tekrarlayan Haber Koruması:** `worker/src/text.js` içindeki Türkçe kök tabanlı `isSameStory()` + Gemini sonrası çift geçişli filtreleme farklı kaynaklardaki aynı olayları eler.

---

## Yerel Kimlik Dosyaları (Git'e Gönderilmez)
Yeni bir geliştirme oturumu açıldığında tüm erişim bilgileri bu klasörde yerel (ve `.gitignore` ile korunan) dosyalarda hazırdır:
- `cloudflare-token.txt` — Cloudflare e-posta, Account ID ve Global API Key (`X-Auth-Email` / `X-Auth-Key` veya `CLOUDFLARE_EMAIL` + `CLOUDFLARE_API_KEY`)
- `github-token.txt` — `GOBELLER` GitHub Fine-grained PAT
- `worker/.env` — `GEMINI_API_KEYS`, `COLLECT_SECRET`, `VITE_API_URL`
- `worker/.collect-secret` — Worker yazma parolası
- `CREDENTIALS_LOCAL.md` — Tüm token, D1 ID, secret ve komutların tek sayfalık yerel özeti

---

## Hızlı Geliştirme ve Yayın Komutları

### Yerel Geliştirme
```bash
npm install
npm run dev
```

### Toplu Haber Derleme (İlk Dolum / Manuel Güncelleme)
```bash
node worker/scripts/kickstart.mjs
```

### API Worker'ı Canlıya Alma (`zen-haber-merkezi-api`)
PowerShell:
```powershell
$env:CLOUDFLARE_EMAIL="galaxyv3rom@gmail.com"
$env:CLOUDFLARE_API_KEY="<cloudflare-token.txt içindeki GLOBAL_API_KEY>"
$env:CLOUDFLARE_ACCOUNT_ID="f9090626a20a0a61201605735e2f3a32"
npx wrangler deploy -c worker/wrangler.jsonc
```

### Frontend Sitesini Derleme ve Canlıya Alma (`zen-haber-merkezi`)
```powershell
npm run build
npx wrangler deploy -c wrangler.jsonc
```

---

## Yeni Proje Oturumunda Devam Edilecek Adımlar (Yol Haritası)
1. **GitHub Deposu & Otomasyon:** `https://github.com/GOBELLER` altında `zen-haber-merkezi` reposunu açıp bu klasörü `git push -u origin main` ile gönder; repo **Settings → Secrets and variables → Actions** içine `worker/.env`'deki `GEMINI_API_KEYS`, `COLLECT_SECRET` ve `VITE_API_URL` değerlerini ekle (böylece 3 saatte bir otomatik haber + ses + podcast derlemesi başlar).
2. **Özel Domain:** İleride alan adı alındığında Cloudflare DNS'e bağla ve `wrangler.jsonc` / `worker/wrangler.jsonc` / `index.html` içindeki `SITE_URL`'yi güncelle.
3. **Kullanıcı Girişi (Supabase):** Yorum/beğeni/kişiselleştirme için yeni bağımsız bir Supabase projesi açıp `SUPABASE_URL` ve `SUPABASE_ANON_KEY` değerlerini `worker/wrangler.jsonc` ve `.env.production`'a ekle.
4. **Görsel & Özellik Özelleştirme:** Hero düzeni, dergi/kart tipografisi, yeni kaynaklar, sinema/dizi puan kutuları veya özel podcast bölümü bu klasörde tamamen bağımsız olarak geliştirilebilir.
