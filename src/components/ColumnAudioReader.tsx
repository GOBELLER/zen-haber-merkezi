import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { Icon } from './Icon'

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export type EdgeVoiceKey = 'ahmet' | 'andrew' | 'emel'

const VOICES: { key: EdgeVoiceKey; label: string; title: string }[] = [
  { key: 'ahmet', label: 'Ahmet', title: 'Türkçe Erkek (Ahmet Neural)' },
  { key: 'andrew', label: 'Andrew', title: 'Çok Dilli Erkek (Andrew Multilingual)' },
  { key: 'emel', label: 'Emel', title: 'Türkçe Kadın (Emel Neural)' },
]

const RATES = [1, 1.25, 1.5, 1.75, 2, 2.5, 3]

// iOS Safari ses kilidini kullanıcı tıklaması içinde senkron açmak için minimal sessiz WAV
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'

export interface ActiveWord {
  paraIdx: number
  wordIdx: number
}

export interface ParaToken {
  raw: string
  isWord: boolean
  wordIdx: number
}

interface TtsChunk {
  chunkIdx: number
  paraIdx: number
  startWordIdx: number
  endWordIdx: number
  text: string
  wordsInChunk: { wordIdx: number; norm: string }[]
}

interface AlignedWord {
  wordIdx: number
  offsetMs: number
  durationMs: number
}

interface SynthesizedChunk {
  blobUrl: string
  aligned: AlignedWord[]
}

function normalizeWord(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/[^a-z0-9çğıöşü]/g, '')
}

export function tokenizeParagraph(rawText: string): ParaToken[] {
  const clean = rawText.startsWith('## ') ? rawText.slice(3).trim() : rawText
  const parts = clean.split(/(\s+)/)
  let wordIdx = 0
  return parts.map((part) => {
    const isWord = /[a-zA-Z0-9çğıöşüÇĞİÖŞÜ]/.test(part)
    if (isWord) {
      return { raw: part, isWord: true, wordIdx: wordIdx++ }
    }
    return { raw: part, isWord: false, wordIdx: -1 }
  })
}

function buildChunks(paragraphs: string[]): TtsChunk[] {
  const chunks: TtsChunk[] = []
  const MAX_CHARS = 340

  paragraphs.forEach((rawPara, paraIdx) => {
    const tokens = tokenizeParagraph(rawPara)
    const wordTokens = tokens.filter((t) => t.isWord)
    if (wordTokens.length === 0) return

    let bufWords: { raw: string; wordIdx: number; norm: string }[] = []
    let bufLen = 0

    const flush = () => {
      if (bufWords.length === 0) return
      const text = bufWords.map((w) => w.raw).join(' ').trim()
      if (text) {
        chunks.push({
          chunkIdx: chunks.length,
          paraIdx,
          startWordIdx: bufWords[0].wordIdx,
          endWordIdx: bufWords[bufWords.length - 1].wordIdx,
          text,
          wordsInChunk: bufWords.map((w) => ({ wordIdx: w.wordIdx, norm: w.norm })),
        })
      }
      bufWords = []
      bufLen = 0
    }

    for (let i = 0; i < wordTokens.length; i++) {
      const wt = wordTokens[i]
      bufWords.push({ raw: wt.raw, wordIdx: wt.wordIdx, norm: normalizeWord(wt.raw) })
      bufLen += wt.raw.length + 1

      const endsSentence = /[.!?…]["'”’)]?$/.test(wt.raw)
      const endsClause = /[,;:—]["'”’)]?$/.test(wt.raw)

      if ((bufLen >= 180 && endsSentence) || (bufLen >= MAX_CHARS && (endsSentence || endsClause)) || bufLen >= 460) {
        flush()
      }
    }
    flush()
  })

  return chunks
}

function alignWords(
  chunk: TtsChunk,
  apiWords: { text: string; offsetMs: number; durationMs: number }[],
): AlignedWord[] {
  const aligned: AlignedWord[] = []
  const targets = chunk.wordsInChunk
  if (!targets.length || !apiWords.length) return aligned

  let cursor = 0
  for (const aw of apiWords) {
    const nw = normalizeWord(aw.text)
    if (!nw) continue

    let matched = -1
    const limit = Math.min(targets.length, cursor + 6)
    for (let j = cursor; j < limit; j++) {
      const tn = targets[j].norm
      if (tn === nw || (tn.length >= 2 && nw.length >= 2 && (tn.startsWith(nw) || nw.startsWith(tn) || tn.includes(nw)))) {
        matched = j
        break
      }
    }

    if (matched !== -1) {
      aligned.push({ wordIdx: targets[matched].wordIdx, offsetMs: aw.offsetMs, durationMs: aw.durationMs })
      // Aynı bileşik/kesmeli kelimenin devam parçası gelirse aynı kelimede kalabilmek için yalnızca tam eşleşmede ilerle
      if (targets[matched].norm === nw || targets[matched].norm.endsWith(nw)) {
        cursor = matched + 1
      } else {
        cursor = matched
      }
    } else if (cursor < targets.length) {
      aligned.push({ wordIdx: targets[cursor].wordIdx, offsetMs: aw.offsetMs, durationMs: aw.durationMs })
      cursor++
    }
  }
  return aligned
}

function base64ToBlobUrl(b64: string): string {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const blob = new Blob([bytes], { type: 'audio/mpeg' })
  return URL.createObjectURL(blob)
}

export function ColumnAudioReader({
  paragraphs,
  activeWord,
  onActiveWordChange,
  jumpRequest,
  className,
}: {
  paragraphs: string[]
  activeWord: ActiveWord | null
  onActiveWordChange: (w: ActiveWord | null) => void
  jumpRequest?: { paraIdx: number; nonce: number } | null
  className?: string
}) {
  const chunks = useMemo(() => buildChunks(paragraphs), [paragraphs])

  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle')
  const [voiceIdx, setVoiceIdx] = useState<number>(0) // Varsayılan: Ahmet
  const [rate, setRate] = useState<number>(1)
  const [autoScroll, setAutoScroll] = useState<boolean>(true)
  const [currentChunkIdx, setCurrentChunkIdx] = useState<number>(0)
  const [usingFallback, setUsingFallback] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string>('')

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const cacheRef = useRef<Map<string, Promise<SynthesizedChunk>>>(new Map())
  const blobUrlsRef = useRef<Set<string>>(new Set())
  const sessionRef = useRef<number>(0)
  const activeAlignedRef = useRef<{ paraIdx: number; aligned: AlignedWord[] } | null>(null)
  const lastWordKeyRef = useRef<string>('')
  const lastScrollAtRef = useRef<number>(0)
  const rateRef = useRef<number>(rate)
  const voiceRef = useRef<EdgeVoiceKey>(VOICES[0].key)
  const autoScrollRef = useRef<boolean>(autoScroll)

  rateRef.current = rate
  voiceRef.current = VOICES[voiceIdx].key
  autoScrollRef.current = autoScroll

  const clearCache = useCallback(() => {
    cacheRef.current.clear()
    blobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    blobUrlsRef.current.clear()
  }, [])

  // Sayfadan çıkınca veya yazı değişince tüm kaynakları ve bellek içi Blob URL'leri temizle
  useEffect(() => {
    sessionRef.current++
    window.speechSynthesis?.cancel()
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.removeAttribute('src')
    }
    clearCache()
    setStatus('idle')
    setCurrentChunkIdx(0)
    setUsingFallback(false)
    setErrorMsg('')
    activeAlignedRef.current = null
    lastWordKeyRef.current = ''
    onActiveWordChange(null)
  }, [paragraphs, clearCache, onActiveWordChange])

  useEffect(() => {
    return () => {
      sessionRef.current++
      window.speechSynthesis?.cancel()
      if (audioRef.current) audioRef.current.pause()
      clearCache()
    }
  }, [clearCache])

  const fetchChunk = useCallback(
    (idx: number, voice: EdgeVoiceKey): Promise<SynthesizedChunk> => {
      const key = `${voice}:${idx}`
      const existing = cacheRef.current.get(key)
      if (existing) return existing

      const chunk = chunks[idx]
      const endpoints = [API_BASE ? `${API_BASE}/api/tts` : '', '/api/tts'].filter(Boolean)

      const promise = (async (): Promise<SynthesizedChunk> => {
        let lastErr = 'tts_failed'
        for (const ep of endpoints) {
          try {
            const res = await fetch(ep, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: chunk.text, voice }),
            })
            if (!res.ok) {
              lastErr = `HTTP ${res.status}`
              continue
            }
            const data = await res.json()
            if (!data?.ok || !data?.audioBase64) {
              lastErr = data?.error || 'no_audio'
              continue
            }
            const blobUrl = base64ToBlobUrl(data.audioBase64)
            blobUrlsRef.current.add(blobUrl)
            const aligned = alignWords(chunk, data.words || [])
            return { blobUrl, aligned }
          } catch (e: any) {
            lastErr = e?.message || 'network_error'
          }
        }
        cacheRef.current.delete(key)
        throw new Error(lastErr)
      })()

      cacheRef.current.set(key, promise)
      return promise
    },
    [chunks],
  )

  const prefetchAhead = useCallback(
    (fromIdx: number, voice: EdgeVoiceKey) => {
      for (let offset = 1; offset <= 2; offset++) {
        const nextIdx = fromIdx + offset
        if (nextIdx < chunks.length) {
          void fetchChunk(nextIdx, voice).catch(() => {})
        }
      }
    },
    [chunks.length, fetchChunk],
  )

  const stopAll = useCallback(() => {
    sessionRef.current++
    window.speechSynthesis?.cancel()
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setStatus('idle')
    setUsingFallback(false)
    setErrorMsg('')
    activeAlignedRef.current = null
    lastWordKeyRef.current = ''
    onActiveWordChange(null)
  }, [onActiveWordChange])

  // Tarayıcı yerleşik Web Speech API yedeği (yalnızca /api/tts erişilemezse)
  const playFallbackChunk = useCallback(
    (idx: number, sessionId: number) => {
      if (sessionRef.current !== sessionId || idx >= chunks.length) {
        if (sessionRef.current === sessionId) stopAll()
        return
      }
      if (!('speechSynthesis' in window)) {
        setErrorMsg('Sesli okuma bu tarayıcıda desteklenmiyor.')
        setStatus('idle')
        return
      }
      const chunk = chunks[idx]
      setUsingFallback(true)
      setCurrentChunkIdx(idx)
      window.speechSynthesis.cancel()

      const u = new SpeechSynthesisUtterance(chunk.text)
      u.lang = 'tr-TR'
      u.rate = Math.min(2, rateRef.current)
      const trVoice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('tr'))
      if (trVoice) u.voice = trVoice

      u.onboundary = (e) => {
        if (sessionRef.current !== sessionId) return
        if (typeof e.charIndex === 'number') {
          const prefix = chunk.text.slice(0, e.charIndex).trim()
          const wc = prefix ? prefix.split(/\s+/).length : 0
          const target = chunk.wordsInChunk[Math.min(wc, chunk.wordsInChunk.length - 1)]
          if (target) {
            onActiveWordChange({ paraIdx: chunk.paraIdx, wordIdx: target.wordIdx })
          }
        }
      }
      u.onend = () => {
        if (sessionRef.current !== sessionId) return
        if (idx + 1 < chunks.length) {
          playFallbackChunk(idx + 1, sessionId)
        } else {
          stopAll()
        }
      }
      u.onerror = () => {
        if (sessionRef.current === sessionId) stopAll()
      }

      setStatus('playing')
      window.speechSynthesis.speak(u)
    },
    [chunks, onActiveWordChange, stopAll],
  )

  const playChunk = useCallback(
    async (idx: number, sessionId: number, voice: EdgeVoiceKey) => {
      if (sessionRef.current !== sessionId) return
      if (idx >= chunks.length) {
        stopAll()
        return
      }

      setCurrentChunkIdx(idx)
      setErrorMsg('')
      setUsingFallback(false)
      setStatus('loading')

      // Sonraki 2 bloğu arka planda hemen ön-yükle
      prefetchAhead(idx, voice)

      try {
        const synth = await fetchChunk(idx, voice)
        if (sessionRef.current !== sessionId) return

        const el = audioRef.current
        if (!el) return

        const chunk = chunks[idx]
        activeAlignedRef.current = { paraIdx: chunk.paraIdx, aligned: synth.aligned }
        if (chunk.wordsInChunk.length > 0) {
          onActiveWordChange({ paraIdx: chunk.paraIdx, wordIdx: chunk.wordsInChunk[0].wordIdx })
        }

        el.onended = () => {
          if (sessionRef.current !== sessionId) return
          if (idx + 1 < chunks.length) {
            void playChunk(idx + 1, sessionId, voiceRef.current)
          } else {
            stopAll()
          }
        }

        el.src = synth.blobUrl
        el.playbackRate = rateRef.current
        await el.play()
        if (sessionRef.current === sessionId) {
          setStatus('playing')
        }
      } catch {
        if (sessionRef.current !== sessionId) return
        playFallbackChunk(idx, sessionId)
      }
    },
    [chunks, fetchChunk, onActiveWordChange, playFallbackChunk, prefetchAhead, stopAll],
  )

  // iOS Safari için tıklama anında senkron <audio> kilidi açma
  const unlockAudioSync = () => {
    const el = audioRef.current
    if (!el) return
    document.querySelectorAll('audio').forEach((a) => {
      if (a !== el) a.pause()
    })
    window.speechSynthesis?.cancel()
    if (!el.src) {
      el.src = SILENT_WAV
      void el.play().then(() => el.pause()).catch(() => {})
    }
  }

  const startFromChunk = useCallback(
    (idx: number, voiceOverride?: EdgeVoiceKey) => {
      if (chunks.length === 0) return
      unlockAudioSync()
      const sid = ++sessionRef.current
      const clamped = Math.max(0, Math.min(idx, chunks.length - 1))
      void playChunk(clamped, sid, voiceOverride ?? voiceRef.current)
    },
    [chunks.length, playChunk],
  )

  const handleTogglePlay = () => {
    if (status === 'playing') {
      if (usingFallback) {
        window.speechSynthesis?.pause()
      } else {
        audioRef.current?.pause()
      }
      setStatus('paused')
    } else if (status === 'paused') {
      if (usingFallback) {
        window.speechSynthesis?.resume()
        setStatus('playing')
      } else if (audioRef.current) {
        audioRef.current.playbackRate = rateRef.current
        void audioRef.current.play().then(() => setStatus('playing')).catch(() => {
          startFromChunk(currentChunkIdx)
        })
      }
    } else if (status === 'loading') {
      stopAll()
    } else {
      startFromChunk(currentChunkIdx)
    }
  }

  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]
    setRate(next)
    rateRef.current = next
    if (audioRef.current) {
      audioRef.current.playbackRate = next
    }
  }

  const cycleVoice = () => {
    const nextIdx = (voiceIdx + 1) % VOICES.length
    const nextVoice = VOICES[nextIdx].key
    setVoiceIdx(nextIdx)
    voiceRef.current = nextVoice
    if (status === 'playing' || status === 'paused' || status === 'loading') {
      startFromChunk(currentChunkIdx, nextVoice)
    }
  }

  // Paragrafa tıklayıp oradan okuma desteği
  useEffect(() => {
    if (!jumpRequest) return
    const targetChunk = chunks.findIndex((c) => c.paraIdx === jumpRequest.paraIdx)
    if (targetChunk !== -1) {
      startFromChunk(targetChunk)
    }
  }, [jumpRequest, chunks, startFromChunk])

  // 60fps kelime zaman damgası takibi
  useEffect(() => {
    if (status !== 'playing' || usingFallback) return
    let rafId = 0

    const tick = () => {
      const el = audioRef.current
      const meta = activeAlignedRef.current
      if (el && meta && meta.aligned.length > 0) {
        const nowMs = el.currentTime * 1000 + 35
        let activeIdx = meta.aligned[0].wordIdx
        for (let i = 0; i < meta.aligned.length; i++) {
          if (meta.aligned[i].offsetMs <= nowMs) {
            activeIdx = meta.aligned[i].wordIdx
          } else {
            break
          }
        }
        const key = `${meta.paraIdx}:${activeIdx}`
        if (key !== lastWordKeyRef.current) {
          lastWordKeyRef.current = key
          onActiveWordChange({ paraIdx: meta.paraIdx, wordIdx: activeIdx })
        }
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [status, usingFallback, onActiveWordChange])

  // Otomatik yumuşak kaydırma: okunan kelimeyi ekranın ortasında tutar
  useEffect(() => {
    if (!activeWord || !autoScrollRef.current || status !== 'playing') return
    const el = document.querySelector<HTMLElement>(
      `[data-tts-word="${activeWord.paraIdx}-${activeWord.wordIdx}"]`,
    )
    if (!el) return
    const rect = el.getBoundingClientRect()
    const viewportCenter = window.innerHeight * 0.48
    const dist = Math.abs(rect.top + rect.height / 2 - viewportCenter)
    const now = Date.now()
    if (dist > 48 && now - lastScrollAtRef.current > 360) {
      lastScrollAtRef.current = now
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [activeWord, status])

  if (chunks.length === 0) return null

  const progressPct =
    status === 'idle' ? 0 : Math.min(100, Math.round(((currentChunkIdx + 1) / chunks.length) * 100))
  const currentVoice = VOICES[voiceIdx]

  return (
    <div
      className={clsx(
        'rounded-2xl border border-line bg-surface/95 p-3 sm:p-3.5 shadow-sm backdrop-blur-md transition-all',
        status !== 'idle' && 'sticky top-14 sm:top-16 z-20 border-primary/35 shadow-md',
        className,
      )}
    >
      <audio ref={audioRef} playsInline className="hidden" />

      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        {/* Oynat / Duraklat */}
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={status === 'playing' ? 'Duraklat' : 'Köşe Yazısını Dinle'}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-fg text-bg transition hover:opacity-90 active:scale-95"
        >
          {status === 'loading' ? (
            <Icon name="Loader2" size={16} className="animate-spin" />
          ) : (
            <Icon name={status === 'playing' ? 'Pause' : 'Play'} size={16} />
          )}
        </button>

        {/* Durum ve İlerleme */}
        <div className="min-w-[140px] flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg">
              <Icon name="Volume2" size={13} className="text-primary" />
              {status === 'idle' && 'Yazıyı Sesli Dinle'}
              {status === 'loading' && 'Ses hazırlanıyor…'}
              {status === 'playing' && (usingFallback ? 'Tarayıcı sesiyle okunuyor…' : 'Canlı okunuyor…')}
              {status === 'paused' && 'Duraklatıldı'}
            </span>
            {status !== 'idle' && (
              <span className="tnum text-[0.6875rem] text-faint">
                {currentChunkIdx + 1} / {chunks.length}
              </span>
            )}
          </div>

          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {errorMsg && <p className="mt-1 text-[0.6875rem] text-red-500">{errorMsg}</p>}
        </div>

        {/* Minik Kontrol Düğmeleri: Ses (Ahmet-Andrew-Emel), Hız (1x-3x), Otomatik Kaydırma, Durdur */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Ses Seçici */}
          <button
            type="button"
            onClick={cycleVoice}
            title={`Ses değiştir (${currentVoice.title})`}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[0.6875rem] font-semibold text-fg transition hover:border-primary/50 hover:text-primary active:scale-95"
          >
            <Icon name="User" size={11} className="text-primary" />
            <span>{currentVoice.label}</span>
          </button>

          {/* Hız Seçici (1x - 3x) */}
          <button
            type="button"
            onClick={cycleRate}
            title="Okuma hızını değiştir (1× – 3×)"
            className="tnum rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[0.6875rem] font-semibold text-muted transition hover:border-primary/50 hover:text-fg active:scale-95"
          >
            {rate}×
          </button>

          {/* Otomatik Kaydırma */}
          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            title={autoScroll ? 'Otomatik kaydırma açık (okunan satır ortalanır)' : 'Otomatik kaydırma kapalı'}
            className={clsx(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold transition active:scale-95',
              autoScroll
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-line bg-surface-2 text-muted hover:text-fg',
            )}
          >
            <Icon name="Compass" size={11} />
            <span className="hidden xs:inline sm:inline">Takip</span>
          </button>

          {status !== 'idle' && (
            <button
              type="button"
              onClick={stopAll}
              title="Okumayı durdur"
              className="rounded-full border border-line px-2.5 py-1 text-[0.6875rem] font-medium text-muted transition hover:text-fg active:scale-95"
            >
              Durdur
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

