/**
 * ZEN Haber Merkezi — Yabancı Kaynaklı Global Haberler (7 Kategori).
 *
 * TechCrunch AI, MIT Tech Review, The Verge, Ars Technica, Wired, ScienceDaily,
 * Space.com, Nature, IndieWire, Variety, Literary Hub, The Guardian, Hyperallergic
 * gibi saygın uluslararası kaynaklardan haberler çekilir, Gemini ile eksiksiz
 * Türkçeye çevrilir ve gerçek kategorisine yayınlanır.
 */
import { fetchFeed } from './rss.js'
import { fetchArticle, sanitizeBodyParagraphs } from './article.js'
import { createGemini } from './gemini.js'
import { detectCategory } from './classify.js'
import { hash } from './text.js'
import {
  FOREIGN_TOPIC_TERMS,
  FOREIGN_FEEDS,
  MAX_FOREIGN_PER_RUN,
  MAX_FOREIGN_PER_SOURCE,
  TRANSLATE_MODEL,
} from './config.js'

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
      title: { type: 'string' },
      excerpt: { type: 'string' },
      paragraphs: { type: 'array', items: { type: 'string' } },
      tags: { type: 'array', items: { type: 'string' } },
    },
    required: ['id', 'title', 'excerpt', 'paragraphs', 'tags'],
  },
}

const SYSTEM = `Sen ZEN Haber Merkezi'nin kıdemli teknoloji, bilim, sinema, dizi, edebiyat ve kültür-sanat editörüsün. Sana İngilizce haberler verilir.
GÖREV: Haberleri TAM ve doğal bir Türkçe haber diliyle çevir.
- Kaynak metindeki HER paragrafı çevir, özetleme veya atlama yapma.
- Başlık: Akıcı, merak uyandıran ama clickbait olmayan Türkçe haber başlığı (8-14 kelime). TÜM HARFLERİ BÜYÜK YAZMA.
- Özet: 2 doyurucu Türkçe cümle.
- Etiketler: 2-4 adet, Türkçe veya yaygın özgün terim (örn. "Yapay Zeka", "NASA", "Netflix", "Oscar"), en fazla 3 kelime.
- Özel adları, film/dizi/kitap özgün adlarını, kurumları, sayıları ve alıntıları doğru koru.
- Bülten aboneliği, reklam, telif veya "Sign up for our newsletter" gibi site çöplerini KESİNLİKLE çevirme ve ekleme.
JSON dizisi döndür; id alanı girdi numarasıyla aynı olmalı.`

const isRelevant = (item) => {
  if (item.feedCategory) return true
  const t = `${item.title} ${item.description ?? ''}`.toLowerCase()
  return FOREIGN_TOPIC_TERMS.some((term) => t.includes(term))
}

export async function collectForeign({
  keys,
  logger = console,
  saveImage = null,
  knownUrls = new Set(),
  max = MAX_FOREIGN_PER_RUN,
  perSourceLimit = MAX_FOREIGN_PER_SOURCE,
} = {}) {
  const results = await Promise.allSettled(
    FOREIGN_FEEDS.map(async (src) => {
      const items = await fetchFeed(src.url)
      return items.map((i) => ({
        ...i,
        sourceName: src.name,
        sourceUrl: src.url,
        weight: src.weight,
        feedCategory: src.category,
      }))
    }),
  )

  const buckets = new Map()
  results.forEach((r, idx) => {
    if (r.status === 'fulfilled') {
      for (const item of r.value) {
        if (!item.link || knownUrls.has(item.link)) continue
        if (!isRelevant(item)) continue
        const cat = item.feedCategory || 'teknoloji'
        if (!buckets.has(cat)) buckets.set(cat, [])
        buckets.get(cat).push(item)
      }
    } else {
      logger.log(`[foreign] ${FOREIGN_FEEDS[idx].name}: ${String(r.reason).slice(0, 60)}`)
    }
  })

  // Tüm 7 kategoriden dengeli yuvarlak dağıtım (round-robin)
  const selected = []
  const perSource = new Map()
  const catOrder = [...buckets.keys()]
  let progress = true
  while (selected.length < max && progress) {
    progress = false
    for (const cat of catOrder) {
      if (selected.length >= max) break
      const arr = buckets.get(cat)
      while (arr && arr.length > 0) {
        const cand = arr.shift()
        const cnt = perSource.get(cand.sourceName) ?? 0
        if (cnt >= perSourceLimit) continue
        perSource.set(cand.sourceName, cnt + 1)
        selected.push(cand)
        progress = true
        break
      }
    }
  }

  if (!selected.length) {
    logger.log('[foreign] uygun yeni yabancı haber yok')
    return []
  }
  logger.log(`[foreign] ${selected.length} yabancı haber (7 kategori dengeli) çevrilecek`)

  await Promise.all(
    selected.map(async (c) => {
      try {
        const art = await fetchArticle(c.link)
        if (!art) return
        if (!c.image && art.image) c.image = art.image
        c.paragraphs = sanitizeBodyParagraphs(art.paragraphs)
        c.siteName = c.sourceName
        c.publishedAt = art.publishedAt ?? c.publishedAt
        if (c.image && saveImage) {
          const saved = await saveImage(c.image, c.link, c)
          if (saved) c.localImage = saved
        }
      } catch {}
    }),
  )

  const withImage = selected.filter((c) => c.localImage || c.image)
  if (!withImage.length) {
    logger.log('[foreign] görselli yabancı haber bulunamadı')
    return []
  }

  const gemini = createGemini(keys, [TRANSLATE_MODEL, 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-flash-latest'])
  const allItems = []
  const BATCH = 6

  for (let offset = 0; offset < withImage.length; offset += BATCH) {
    const slice = withImage.slice(offset, offset + BATCH)
    const input = slice
      .map((c, i) => {
        const paras = (c.paragraphs ?? [])
          .slice(0, 12)
          .map((p, k) => `[${k + 1}] ${p}`)
          .join('\n')
        return `${i + 1}. CATEGORY: ${c.feedCategory}\n   TITLE: ${c.title}\n   SUMMARY: ${(c.description || '').slice(0, 400)}\n   BODY:\n${paras || `[1] ${(c.description || c.title).slice(0, 600)}`}\n   SOURCE: ${c.siteName ?? c.sourceName}\n   DATE: ${c.publishedAt}`
      })
      .join('\n\n')

    let out = []
    try {
      out = await gemini.call({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: `${input}\n\n${slice.length} haberi eksiksiz Türkçeye çevir.` }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 32768,
          responseMimeType: 'application/json',
          responseSchema: SCHEMA,
        },
      })
    } catch (err) {
      logger.log(`[foreign] çeviri grubu başarısız: ${String(err?.message ?? err).slice(0, 100)}`)
      continue
    }

    const byIndex = new Map(slice.map((c, i) => [i + 1, c]))
    for (const d of out ?? []) {
      const c = byIndex.get(d.id)
      if (!c || !d.title) continue
      const img = c.localImage || c.image
      if (!img) continue
      const rawParas = (d.paragraphs ?? [])
        .map((p) => String(p ?? '').replace(/^\s*\[\d+\]\s*/, '').trim())
        .filter((p) => p.length >= 30)
      const paras = sanitizeBodyParagraphs(rawParas)
      const cat = c.feedCategory || detectCategory(`${d.title} ${d.excerpt ?? ''}`, 'teknoloji')
      allItems.push({
        id: `f_${hash(c.link)}_${Date.now().toString(36)}`,
        slug: `${slugifyTr(d.title)}-${hash(c.link).slice(0, 6)}`,
        title: d.title,
        excerpt: d.excerpt || d.title,
        body: paras.length ? paras : [d.excerpt || d.title],
        category: cat,
        tags: [...new Set([c.siteName ?? c.sourceName, ...(d.tags ?? [])])].slice(0, 5),
        source: { name: c.siteName ?? c.sourceName, url: c.link, image: img },
        publishedAt: c.publishedAt ?? new Date().toISOString(),
        views: 0,
        likes: 0,
        commentsCount: 0,
        featured: false,
        province: undefined,
        fullText: paras.length >= 2,
        score: 5.5,
        dedupeKey: `foreign:${hash(c.link)}`,
        rawTitle: c.title,
        status: 'published',
        lang: 'en',
      })
    }
  }

  logger.log(`[foreign] ${allItems.length} yabancı haber Türkçeye çevrildi`)
  return allItems
}

function slugifyTr(s) {
  return String(s ?? '')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
