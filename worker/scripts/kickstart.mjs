#!/usr/bin/env node
/**
 * ZEN Haber Merkezi — İlk Kurulum (Kickstart) Toplu Haber Derleyici.
 *
 * 7 kategoride (yapay-zeka, teknoloji, bilim, sinema, yabanci-dizi, edebiyat, kultur-sanat)
 * tüm yerli ve yabancı RSS kaynaklarını paralel tarar, tam metin ve görselleri çıkarır,
 * görselleri D1 (DB_IMAGES) üzerine yükler, yabancı kaynakları Gemini ile Türkçeye çevirir
 * ve yüzlerce kategorize haberi canlı Worker'a (/api/collect) gönderir.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { RSS_FEEDS } from '../src/config.js'
import { fetchFeed } from '../src/rss.js'
import { fetchArticle, downloadImage, sanitizeBodyParagraphs } from '../src/article.js'
import { detectCategory, scoreItem, isTopicRelevant } from '../src/classify.js'
import { dedupeKey, isSameStory, slugify, hash, normalizeTitleCase } from '../src/text.js'
import { collectForeign } from '../src/foreign.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..')
const envPath = path.join(root, 'worker', '.env')
const outFile = path.join(root, 'src', 'data', 'collected.json')

// worker/.env oku
const envMap = {}
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim())
    if (m) envMap[m[1]] = m[2].trim()
  }
}

const API = (process.env.VITE_API_URL || envMap.VITE_API_URL || '').replace(/\/$/, '')
const SECRET = process.env.COLLECT_SECRET || envMap.COLLECT_SECRET || ''
const GEMINI_KEYS = (process.env.GEMINI_API_KEYS || envMap.GEMINI_API_KEYS || '')
  .split(',')
  .map((k) => k.trim())
  .filter(Boolean)

if (!API || !SECRET) {
  console.error('VITE_API_URL veya COLLECT_SECRET eksik.')
  process.exit(1)
}

const MAX_TR_PER_FEED = 14
const MAX_TOTAL_TR = 230
const MAX_FOREIGN = 42

async function saveImage(imageUrl, referer, item) {
  try {
    const result = await downloadImage(imageUrl, referer)
    if (!result) return null
    const ext = result.type.includes('png') ? 'png' : result.type.includes('webp') ? 'webp' : 'jpg'
    const key = `${slugify(item?.title ?? imageUrl).slice(0, 56)}-${hash(imageUrl).slice(0, 6)}.${ext}`
    const res = await fetch(`${API}/api/image?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'content-type': result.type, 'x-collect-secret': SECRET },
      body: result.buffer,
    })
    if (!res.ok) return null
    return `/img/${key}`
  } catch {
    return null
  }
}

async function runPool(list, concurrency, fn) {
  const out = []
  let idx = 0
  async function worker() {
    while (idx < list.length) {
      const i = idx++
      const r = await fn(list[i], i)
      if (r) out.push(r)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, worker))
  return out
}

function bodyFromDesc(desc, title) {
  const clean = String(desc || '').replace(/\s+/g, ' ').trim()
  if (clean.length >= 60) return [clean]
  return [title]
}

console.log(`=== ZEN Haber Merkezi Kickstart -> ${API} ===`)

// 1) Tüm yerli RSS beslemelerini paralel çek
const feedResults = await Promise.allSettled(
  RSS_FEEDS.map(async (src) => {
    const items = await fetchFeed(src.url)
    return items.slice(0, MAX_TR_PER_FEED).map((i) => ({
      ...i,
      sourceName: i.sourceName || src.name,
      sourceUrl: src.url,
      direct: true,
      feedWeight: src.weight,
      feedCategory: src.category ?? null,
    }))
  }),
)

const rawTr = []
feedResults.forEach((res, idx) => {
  if (res.status === 'fulfilled') {
    console.log(`  [RSS OK] ${RSS_FEEDS[idx].name}: ${res.value.length}`)
    rawTr.push(...res.value)
  } else {
    console.log(`  [RSS ERR] ${RSS_FEEDS[idx].name}: ${String(res.reason).slice(0, 70)}`)
  }
})

// 2) Alaka + tekrar eleme (kategori dengeli)
const dedupedTr = []
const seenLinks = new Set()
const seenKeys = new Set()
for (const item of rawTr) {
  if (!item.link || !item.title || seenLinks.has(item.link)) continue
  if (!isTopicRelevant(item)) continue
  const key = dedupeKey(item.title)
  if (seenKeys.has(key)) continue
  if (dedupedTr.some((x) => isSameStory(x, item))) continue
  seenLinks.add(item.link)
  seenKeys.add(key)
  const score = scoreItem(item)
  if (score < 3.0) continue
  const category = detectCategory(`${item.title} ${item.description ?? ''}`, item.feedCategory || 'teknoloji')
  dedupedTr.push({ ...item, key, score, category })
}

// Kategoriler arası dengeli sıralama
const byCat = new Map()
for (const it of dedupedTr) {
  if (!byCat.has(it.category)) byCat.set(it.category, [])
  byCat.get(it.category).push(it)
}
for (const arr of byCat.values()) {
  arr.sort((a, b) => +new Date(b.publishedAt || 0) - +new Date(a.publishedAt || 0))
}
const balancedTr = []
let added = true
while (balancedTr.length < MAX_TOTAL_TR && added) {
  added = false
  for (const arr of byCat.values()) {
    if (balancedTr.length >= MAX_TOTAL_TR) break
    if (arr.length > 0) {
      balancedTr.push(arr.shift())
      added = true
    }
  }
}

console.log(`\nYerli adaylar işleniyor: ${balancedTr.length} haber (tam metin + görsel)...`)
let trDone = 0
const trArticles = await runPool(balancedTr, 10, async (c) => {
  try {
    const art = await fetchArticle(c.link)
    const imgRaw = c.image || art?.image || null
    const paras = sanitizeBodyParagraphs(art?.paragraphs || [])
    const finalImg = imgRaw ? (await saveImage(imgRaw, c.link, c)) || imgRaw : null
    if (!finalImg) return null
    const title = normalizeTitleCase(c.title, c.title, { bodyText: paras })
    const excerpt = (art?.description || c.description || paras[0] || title).slice(0, 320).trim()
    const body = paras.length >= 2 ? paras : bodyFromDesc(excerpt, title)
    trDone++
    if (trDone % 25 === 0) console.log(`  ... ${trDone} yerli haber hazır`)
    return {
      id: `n_${hash(c.key)}_${Date.now().toString(36)}`,
      slug: `${slugify(title)}-${c.key.slice(0, 6)}`,
      title,
      excerpt,
      body,
      category: c.category,
      tags: [c.sourceName, c.category.replace('-', ' ')],
      source: { name: art?.siteName || c.sourceName, url: c.link, image: finalImg },
      publishedAt: art?.publishedAt || c.publishedAt || new Date().toISOString(),
      views: 0,
      likes: 0,
      commentsCount: 0,
      featured: c.score >= 7.5,
      fullText: paras.length >= 2,
      score: c.score,
      dedupeKey: c.key,
      rawTitle: c.title,
      status: 'published',
      lang: 'tr',
    }
  } catch {
    return null
  }
})

console.log(`Yerli hazır: ${trArticles.length} görselli haber.`)

// 3) Yabancı haberler (7 kategori dengeli, Gemini ile Türkçeye çevrili)
let foreignArticles = []
if (GEMINI_KEYS.length > 0) {
  console.log(`\nYabancı haberler toplanıp Türkçeye çevriliyor (hedef: ${MAX_FOREIGN})...`)
  foreignArticles = await collectForeign({
    keys: GEMINI_KEYS,
    saveImage,
    knownUrls: seenLinks,
    max: MAX_FOREIGN,
    perSourceLimit: 3,
  })
} else {
  console.log('GEMINI_API_KEYS yok, yabancı çeviri atlandı.')
}

// 4) Birleştir ve son tekrar kontrolü yap
const all = []
for (const item of [...trArticles, ...foreignArticles]) {
  if (!all.some((x) => x.dedupeKey === item.dedupeKey || isSameStory(x, item))) {
    all.push(item)
  }
}
all.sort((a, b) => +new Date(b.publishedAt || 0) - +new Date(a.publishedAt || 0))

const catCounts = {}
for (const it of all) catCounts[it.category] = (catCounts[it.category] || 0) + 1
console.log('\nKategori dağılımı:', catCounts)
console.log(`Toplam yayınlanacak haber: ${all.length} (yerli: ${trArticles.length}, çeviri: ${foreignArticles.length})`)

fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(all, null, 2))

// 5) Canlı Worker'a gönder (/api/collect)
console.log('\nWorker D1 veritabanına yükleniyor...')
const CHUNK = 40
let inserted = 0
let skipped = 0
for (let i = 0; i < all.length; i += CHUNK) {
  const res = await fetch(`${API}/api/collect`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-collect-secret': SECRET },
    body: JSON.stringify({ items: all.slice(i, i + CHUNK) }),
  })
  if (!res.ok) {
    console.error(`HATA ${res.status}:`, (await res.text()).slice(0, 240))
    process.exit(1)
  }
  const r = await res.json()
  inserted += r.inserted || 0
  skipped += r.skipped || 0
}
console.log(`\nKICKSTART TAMAM! Eklenen: ${inserted}, Atlanan: ${skipped}, Toplam: ${all.length}`)
