/**
 * ZEN Haber Merkezi — Kaynak ve Kategori Yapılandırması.
 *
 * 7 Ana Kategori:
 *   yapay-zeka   → Yapay Zeka
 *   teknoloji    → Teknoloji
 *   bilim        → Bilim
 *   sinema       → Sinema
 *   yabanci-dizi → Yabancı Dizi
 *   edebiyat     → Edebiyat
 *   kultur-sanat → Kültür Sanat
 */

/** Doğrudan Türkçe RSS beslemeleri (gerçek makale görselli kaynaklar). */
export const RSS_FEEDS = [
  // Yapay Zeka & Teknoloji
  { name: 'Webtekno', url: 'https://www.webtekno.com/rss.xml', weight: 4, category: 'teknoloji' },
  { name: 'ShiftDelete', url: 'https://shiftdelete.net/feed', weight: 4, category: 'teknoloji' },
  { name: 'DonanımHaber', url: 'https://www.donanimhaber.com/rss/tum/', weight: 3, category: 'teknoloji' },
  { name: 'LOG', url: 'https://www.log.com.tr/feed/', weight: 4, category: 'teknoloji' },
  { name: 'Technopat', url: 'https://www.technopat.net/feed/', weight: 4, category: 'teknoloji' },
  { name: 'Webrazzi', url: 'https://webrazzi.com/feed/', weight: 5, category: 'yapay-zeka' },
  { name: 'CHIP Online', url: 'https://www.chip.com.tr/rss', weight: 3, category: 'teknoloji' },
  { name: 'Swipeline', url: 'https://swipeline.co/feed/', weight: 4, category: 'yapay-zeka' },
  { name: 'Anadolu Ajansı Bilim', url: 'https://www.aa.com.tr/tr/rss/default?cat=bilim-teknoloji', weight: 5, category: 'bilim' },

  // Bilim
  { name: 'Evrim Ağacı', url: 'https://evrimagaci.org/rss.xml', weight: 6, category: 'bilim' },
  { name: 'Bilimfili', url: 'https://bilimfili.com/feed', weight: 5, category: 'bilim' },
  { name: 'Popular Science TR', url: 'https://popsci.com.tr/feed/', weight: 5, category: 'bilim' },
  { name: 'Arkeofili', url: 'https://arkeofili.com/feed/', weight: 5, category: 'bilim' },

  // Sinema & Yabancı Dizi
  { name: 'Kayıp Rıhtım', url: 'https://kayiprihtim.com/feed/', weight: 6, category: 'sinema' },
  { name: 'Bigumigu', url: 'https://bigumigu.com/feed/', weight: 5, category: 'kultur-sanat' },
  { name: 'Hürriyet Kültür Sanat', url: 'https://www.hurriyet.com.tr/rss/kultur-sanat', weight: 5, category: 'kultur-sanat' },
  { name: 'Sözcü Kültür Sanat', url: 'https://www.sozcu.com.tr/feeds-rss-category-kultur-sanat', weight: 5, category: 'kultur-sanat' },
  { name: 'NTV Sanat', url: 'https://www.ntv.com.tr/sanat.rss', weight: 5, category: 'kultur-sanat' },
  { name: 'NTV Teknoloji', url: 'https://www.ntv.com.tr/teknoloji.rss', weight: 4, category: 'teknoloji' },

  // Edebiyat & Kültür Sanat
  { name: 'Edebiyat Haber', url: 'https://www.edebiyathaber.net/feed/', weight: 6, category: 'edebiyat' },
  { name: 'Cumhuriyet Kültür', url: 'https://www.cumhuriyet.com.tr/rss/kultur-sanat', weight: 5, category: 'kultur-sanat' },
  { name: 'Anadolu Ajansı Kültür', url: 'https://www.aa.com.tr/tr/rss/default?cat=kultur', weight: 5, category: 'kultur-sanat' },
  { name: 'BirGün Kültür', url: 'https://www.birgun.net/rss/kategori/kultur-sanat-18', weight: 5, category: 'kultur-sanat' },
  { name: 'T24 Kültür Sanat', url: 'https://t24.com.tr/rss/haber/kultur-sanat', weight: 5, category: 'kultur-sanat' },
]

/** Bölüm sayfası taraması (isteğe bağlı ek derinlik). */
export const SECTION_PAGES = [
  { name: 'Kayıp Rıhtım', url: 'https://kayiprihtim.com/haberler/', prefix: '/haberler/', weight: 4 },
  { name: 'T24 Kültür', url: 'https://t24.com.tr/haber/kultur-sanat', prefix: '/haber/', weight: 3 },
]

/** Google News — yalnızca kümeleme ve tekrar tespiti. */
export const GOOGLE_NEWS_QUERIES = [
  { q: 'yapay zeka OpenAI Gemini Claude when:2d', cat: 'yapay-zeka', w: 4 },
  { q: 'Gemini OR Claude OR Grok OR DeepSeek OR ChatGPT yeni model güncelleme when:2d', cat: 'yapay-zeka', w: 6 },
  { q: 'Anthropic Claude Sonnet Opus OR OpenAI GPT OR xAI Grok OR DeepSeek lansman when:3d', cat: 'yapay-zeka', w: 5 },
  { q: 'bilim uzay NASA keşif when:3d', cat: 'bilim', w: 3 },
  { q: 'sinema vizyon festival film when:3d', cat: 'sinema', w: 3 },
  { q: 'Netflix HBO yabancı dizi yeni sezon when:3d', cat: 'yabanci-dizi', w: 3 },
  { q: 'edebiyat roman kitap ödülü when:5d', cat: 'edebiyat', w: 3 },
]

export const BLOCK_SOURCES = ['sponsor', 'google haberler', 'ilan', 'advertorial']

/**
 * Yabancı dilde global kaynaklar — her biri kendi gerçek kategorisiyle etiketli.
 * Gemini ile eksiksiz Türkçeye çevrilerek ilgili kategoriye yayınlanır.
 */
export const FOREIGN_FEEDS = [
  // Yapay Zeka (önde gelen modellerin resmî kaynakları + AI medyası)
  { name: 'OpenAI News', url: 'https://openai.com/news/rss.xml', weight: 7, category: 'yapay-zeka' },
  { name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml', weight: 7, category: 'yapay-zeka' },
  { name: 'Google AI Blog', url: 'https://blog.google/technology/ai/rss/', weight: 6, category: 'yapay-zeka' },
  { name: 'The Verge AI', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', weight: 6, category: 'yapay-zeka' },
  { name: 'TechCrunch AI', url: 'https://techcrunch.com/category/artificial-intelligence/feed/', weight: 6, category: 'yapay-zeka' },
  { name: 'MIT Tech Review', url: 'https://www.technologyreview.com/feed/', weight: 6, category: 'yapay-zeka' },
  { name: 'VentureBeat AI', url: 'https://venturebeat.com/category/ai/feed/', weight: 5, category: 'yapay-zeka' },

  // Teknoloji
  { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', weight: 5, category: 'teknoloji' },
  { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', weight: 5, category: 'teknoloji' },
  { name: 'Wired', url: 'https://www.wired.com/feed/rss', weight: 5, category: 'teknoloji' },

  // Bilim
  { name: 'ScienceDaily', url: 'https://www.sciencedaily.com/rss/top/science.xml', weight: 6, category: 'bilim' },
  { name: 'Space.com', url: 'https://www.space.com/feeds/all', weight: 5, category: 'bilim' },
  { name: 'Nature News', url: 'https://www.nature.com/nature.rss', weight: 6, category: 'bilim' },
  { name: 'Phys.org', url: 'https://phys.org/rss-feed/', weight: 5, category: 'bilim' },

  // Sinema
  { name: 'IndieWire', url: 'https://www.indiewire.com/feed/', weight: 6, category: 'sinema' },
  { name: 'Variety Film', url: 'https://variety.com/v/film/feed/', weight: 5, category: 'sinema' },
  { name: 'Hollywood Reporter', url: 'https://www.hollywoodreporter.com/c/movies/feed/', weight: 5, category: 'sinema' },

  // Yabancı Dizi
  { name: 'Variety TV', url: 'https://variety.com/v/tv/feed/', weight: 6, category: 'yabanci-dizi' },
  { name: 'Deadline TV', url: 'https://deadline.com/v/tv/feed/', weight: 5, category: 'yabanci-dizi' },
  { name: 'Collider TV', url: 'https://collider.com/feed/category/tv-news/', weight: 5, category: 'yabanci-dizi' },

  // Edebiyat
  { name: 'Literary Hub', url: 'https://lithub.com/feed/', weight: 6, category: 'edebiyat' },
  { name: 'The Guardian Books', url: 'https://www.theguardian.com/books/rss', weight: 6, category: 'edebiyat' },

  // Kültür Sanat
  { name: 'The Guardian Culture', url: 'https://www.theguardian.com/culture/rss', weight: 5, category: 'kultur-sanat' },
  { name: 'Hyperallergic', url: 'https://hyperallergic.com/feed/', weight: 6, category: 'kultur-sanat' },
  { name: 'Colossal', url: 'https://www.thisiscolossal.com/feed/', weight: 5, category: 'kultur-sanat' },
]

export const FOREIGN_TOPIC_TERMS = [
  'ai', 'artificial intelligence', 'openai', 'gemini', 'claude', 'anthropic', 'grok', 'xai', 'deepseek',
  'llm', 'chatgpt', 'gpt-4', 'gpt-5', 'sonnet', 'opus', 'haiku', 'o1', 'o3', 'flash', 'pro', 'reasoning model',
  'robot', 'model', 'agent', 'launch', 'release', 'update',
  'tech', 'apple', 'google', 'microsoft', 'nvidia', 'chip', 'quantum', 'software', 'cyber', 'space',
  'science', 'nasa', 'study', 'research', 'physics', 'biology', 'fossil', 'climate', 'astronomy', 'brain',
  'movie', 'film', 'cinema', 'oscar', 'cannes', 'director', 'box office', 'trailer', 'actor', 'festival',
  'series', 'season', 'netflix', 'hbo', 'apple tv', 'disney+', 'prime video', 'showrunner', 'episode', 'tv',
  'book', 'novel', 'author', 'poetry', 'literature', 'nobel', 'booker', 'writer', 'publishing', 'library',
  'art', 'museum', 'exhibition', 'opera', 'theater', 'theatre', 'architecture', 'design', 'gallery', 'music',
]

export const TRANSLATE_MODEL = 'gemini-2.5-flash-lite'
export const MAX_FOREIGN_PER_RUN = 14
export const MAX_FOREIGN_PER_SOURCE = 2

export const CATEGORY_RULES = [
  {
    slug: 'yapay-zeka',
    weight: 9,
    terms: [
      'yapay zeka', 'yapay zekâ', 'openai', 'chatgpt', 'gpt-4', 'gpt-5', 'o1', 'o3', 'gemini', 'claude',
      'anthropic', 'sonnet', 'opus', 'haiku', 'deepseek', 'grok', 'xai', 'llama', 'mistral', 'midjourney',
      'sora', 'perplexity', 'copilot', 'llm', 'büyük dil modeli', 'makine öğrenmesi', 'derin öğrenme',
      'otonom ajan', 'yapay zeka ajanı', 'reasoning model', 'lansman', 'yeni model', 'nöral ağ',
      'artificial intelligence', 'machine learning', 'generative ai', 'nvidia ai', 'sam altman', 'deepmind',
    ],
  },
  {
    slug: 'yabanci-dizi',
    weight: 8,
    terms: [
      'yabancı dizi', 'yeni sezon', 'sezon onay', 'sezon finali', 'netflix dizisi', 'hbo dizisi',
      'apple tv+', 'prime video', 'disney+', 'max dizisi', 'emmy', 'showrunner', 'mini dizi',
      'spin-off', 'dizi uyarlaması', 'dizi inceleme', '2. sezon', '3. sezon', '4. sezon', '5. sezon',
      'final sezonu', 'the last of us', 'stranger things', 'severence', 'severance', 'house of the dragon',
      'white lotus', 'black mirror', 'tv series', 'season',
    ],
  },
  {
    slug: 'sinema',
    weight: 8,
    terms: [
      'sinema', 'vizyon', 'gişe', 'box office', 'fragman', 'yönetmen', 'senarist', 'oscar', 'akademi ödülleri',
      'cannes', 'venedik film', 'berlinale', 'sundance', 'altın portakal', 'altın palmiye', 'altın ayı',
      'beyazperde', 'uzun metraj', 'belgesel', 'animasyon filmi', 'imax', 'başrol', 'film festivali',
      'nolan', 'scorsese', 'tarantino', 'villeneuve', 'nuri bilge ceylan', 'movie', 'cinema', 'film',
    ],
  },
  {
    slug: 'edebiyat',
    weight: 8,
    terms: [
      'edebiyat', 'roman', 'öykü', 'şiir', 'şair', 'yazar', 'kitap', 'yayınevi', 'çevirmen',
      'nobel edebiyat', 'booker', 'pulitzer', 'sait faik', 'orhan pamuk', 'yaşar kemal', 'sabahattin ali',
      'kütüphane', 'kitap fuarı', 'eleştiri', 'deneme', 'antoloji', 'biyografi', 'çizgi roman', 'manga',
      'novel', 'literature', 'poetry', 'author', 'book',
    ],
  },
  {
    slug: 'bilim',
    weight: 8,
    terms: [
      'bilim', 'uzay', 'nasa', 'esa', 'spacex', 'james webb', 'teleskop', 'gezegen', 'galaksi', 'kara delik',
      'kuantum', 'fizik', 'biyoloji', 'genetik', 'crispr', 'evrim', 'fosil', 'arkeoloji', 'kazı', 'antik kent',
      'nörobilim', 'beyin', 'tıp', 'kanser araştırması', 'iklim', 'astronomi', 'cern', 'nobel fizik',
      'nobel kimya', 'nobel tıp', 'mars', 'ay görevi', 'keşif', 'bilim insanları', 'araştırma', 'science',
    ],
  },
  {
    slug: 'kultur-sanat',
    weight: 7,
    terms: [
      'kültür sanat', 'kültür-sanat', 'sergi', 'müze', 'bienal', 'tiyatro', 'opera', 'bale', 'konser',
      'senfoni', 'resim', 'heykel', 'mimari', 'tasarım', 'fotoğraf sergisi', 'çağdaş sanat', 'galeri',
      'iksv', 'istanbul modern', 'pera müzesi', 'arter', 'salt', 'unesco', 'kültürel miras', 'sahne sanatları',
      'müzik festivali', 'caz', 'klasik müzik', 'exhibition', 'museum', 'gallery', 'architecture',
    ],
  },
  {
    slug: 'teknoloji',
    weight: 7,
    terms: [
      'teknoloji', 'apple', 'iphone', 'macbook', 'samsung', 'google', 'android', 'ios', 'windows', 'microsoft',
      'nvidia', 'amd', 'intel', 'işlemci', 'çip', 'yarı iletken', 'siber güvenlik', 'yazılım', 'donanım',
      'oyun', 'playstation', 'xbox', 'nintendo', 'steam', 'elektrikli otomobil', 'tesla', 'robotik',
      'akıllı telefon', 'uygulama', 'bulut bilişim', 'girişim', 'startup', 'yatırım', 'sosyal medya',
      'kulaklık', 'ekran kartı', 'vr', 'ar', 'teknofest', 'uzay aracı', '5g', '6g',
    ],
  },
]

export const BLOCKED_PATH =
  /\/(spor|futbol|magazin|astroloji|fal|yemek-tarifi|ilan|kariyer|video-galeri|foto-galeri|canli-yayin|bahis|iddaa)(?:\/|$|-)/i

export const NOISE_TITLE =
  /(süper lig|şampiyonlar ligi|derbi|penaltı|transfer haber|iddaa|burç yorum|günlük fal|tarifi nasıl yapılır|altın fiyatları|dolar ne kadar|euro kaç tl|borsa istanbul|hava durumu|son dakika deprem|cinayet|trafik kazası)/i

export const TOPIC_TERMS = CATEGORY_RULES.flatMap((r) => r.terms)

export const GEMINI_MODEL = 'gemini-2.5-flash'
export const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
]
export const MAX_AI_PER_RUN = 28
export const AUTO_PUBLISH_SCORE = 3.5
