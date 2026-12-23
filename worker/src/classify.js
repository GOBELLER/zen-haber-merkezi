/**
 * ZEN Haber Merkezi — Konu Alaka Filtresi, 7 Kategori Tespiti ve Yayın Puanı.
 */
import { CATEGORY_RULES, TOPIC_TERMS, NOISE_TITLE, BLOCKED_PATH } from './config.js'
import { fold } from './text.js'

const hits = (text, terms) => terms.reduce((n, term) => (text.includes(fold(term)) ? n + 1 : n), 0)

/**
 * Haberin ZEN Haber Merkezi'nin 7 konusundan biriyle alakalı olup olmadığı.
 * Beslemenin kendi kategorisi zaten belli ise (örn. Evrim Ağacı, Filmloverss,
 * Litera Edebiyat) gürültü filtresinden geçtiği sürece doğrudan kabul edilir.
 */
export function isTopicRelevant({ title = '', description = '', link = '', feedCategory = null }) {
  if (BLOCKED_PATH.test(link)) return false
  if (NOISE_TITLE.test(title)) return false
  if (feedCategory && CATEGORY_RULES.some((r) => r.slug === feedCategory)) {
    return title.trim().length >= 16
  }
  const t = fold(title)
  const d = fold(description).slice(0, 450)
  const titleHits = hits(t, TOPIC_TERMS)
  if (titleHits >= 1) return true
  if (hits(d, TOPIC_TERMS) >= 2) return true
  return false
}

export const isEducationRelevant = isTopicRelevant

export function detectCategory(text, fallback = 'teknoloji') {
  const f = fold(text)
  let best = { slug: fallback || 'teknoloji', score: 0 }
  for (const rule of CATEGORY_RULES) {
    let score = 0
    for (const term of rule.terms) {
      if (f.includes(fold(term))) score += rule.weight
    }
    if (score > best.score) best = { slug: rule.slug, score }
  }
  return best.slug
}

export function detectExtraTags(text) {
  const f = fold(text)
  const tags = []
  if (f.includes('yapay zeka') || f.includes('openai') || f.includes('gemini') || f.includes('claude')) {
    tags.push('yapay-zeka')
  }
  return tags
}

export function detectProvince() {
  return null
}

const TRUSTED =
  /evrimagaci\.org|bilimfili\.com|popsci\.com\.tr|arkeofili\.com|webrazzi\.com|webtekno\.com|shiftdelete\.net|technopat\.net|log\.com\.tr|filmloverss\.com|kayiprihtim\.com|episodedergi\.com|literaedebiyat\.com|edebiyathaber\.net|artfulliving\.com\.tr|argonotlar\.com|bigumigu\.com|aa\.com\.tr|t24\.com\.tr|cumhuriyet\.com\.tr|birgun\.net|bbc\.co\.uk/i

export function scoreItem(item) {
  if (!isTopicRelevant(item)) return 0

  const text = `${item.title} ${item.description ?? ''}`
  const f = fold(text)
  let score = 2.0

  let ruleHits = 0
  for (const rule of CATEGORY_RULES) {
    if (rule.terms.some((term) => f.includes(fold(term)))) ruleHits += 1
  }
  score += Math.min(3.0, ruleHits * 1.1)

  if (item.feedCategory) score += 1.0

  const ageH = (Date.now() - new Date(item.publishedAt || Date.now()).getTime()) / 3600_000
  if (ageH <= 12) score += 2.0
  else if (ageH <= 36) score += 1.4
  else if (ageH <= 72) score += 0.9
  else if (ageH <= 168) score += 0.4

  if (TRUSTED.test(item.link ?? '') || TRUSTED.test(item.sourceName ?? '')) score += 1.0
  if (item.direct) score += 0.8
  if (item.description && item.description.length > 80) score += 0.3

  return Math.min(10, Math.round(score * 10) / 10)
}
