import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const RATES = [1, 1.25, 1.5, 2]

export interface QueueTrack {
  id: string
  title: string
  subtitle?: string
  href?: string
  audioUrl?: string
  ttsText?: string
  voice?: 'ahmet' | 'emel' | 'andrew'
}

interface AudioQueueState {
  tracks: QueueTrack[]
  index: number
  current: QueueTrack | null
  playing: boolean
  loading: boolean
  rate: number
  progress: number
  currentTime: number
  duration: number
  startQueue: (tracks: QueueTrack[], startIndex?: number) => void
  togglePlay: () => void
  next: () => void
  prev: () => void
  cycleRate: () => void
  seek: (ratio: number) => void
  close: () => void
}

const Ctx = createContext<AudioQueueState | null>(null)

function splitTtsChunks(raw: string, maxLen = 650): string[] {
  const clean = raw.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const sentences = clean.split(/(?<=[.!?…])\s+/)
  const chunks: string[] = []
  let buf = ''
  for (const s of sentences) {
    if (!s) continue
    if (buf.length + s.length + 1 <= maxLen) {
      buf = buf ? `${buf} ${s}` : s
    } else {
      if (buf) chunks.push(buf)
      buf = s.slice(0, maxLen)
    }
  }
  if (buf) chunks.push(buf)
  return chunks
}

function base64ToBlobUrl(b64: string): string {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
}

export function AudioQueueProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<QueueTrack[]>([])
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [rate, setRate] = useState(1)
  const [progress, setProgress] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const blobUrlsRef = useRef<string[]>([])
  const ttsChunksRef = useRef<string[]>([])
  const ttsChunkIdxRef = useRef(0)
  const tracksRef = useRef<QueueTrack[]>([])
  const indexRef = useRef(0)
  const rateRef = useRef(1)
  const loadSeqRef = useRef(0)

  tracksRef.current = tracks
  indexRef.current = index
  rateRef.current = rate

  const cleanupBlobs = useCallback(() => {
    for (const u of blobUrlsRef.current) {
      try {
        URL.revokeObjectURL(u)
      } catch {}
    }
    blobUrlsRef.current = []
  }, [])

  const playTtsChunk = useCallback(
    async (track: QueueTrack, chunkIdx: number, seq: number) => {
      const el = audioRef.current
      if (!el) return
      const chunkText = ttsChunksRef.current[chunkIdx]
      if (!chunkText) return
      setLoading(true)
      try {
        const res = await fetch(`${API_BASE}/api/tts`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            text: chunkText,
            voice: track.voice || 'ahmet',
          }),
        })
        if (loadSeqRef.current !== seq) return
        if (!res.ok) throw new Error('tts_failed')
        const data = (await res.json()) as { audioBase64?: string }
        if (!data.audioBase64 || loadSeqRef.current !== seq) throw new Error('tts_empty')
        const blobUrl = base64ToBlobUrl(data.audioBase64)
        blobUrlsRef.current.push(blobUrl)
        el.src = blobUrl
        el.playbackRate = rateRef.current
        await el.play()
        setPlaying(true)
      } catch {
        if (loadSeqRef.current === seq) {
          setPlaying(false)
        }
      } finally {
        if (loadSeqRef.current === seq) setLoading(false)
      }
    },
    [],
  )

  const loadTrackAt = useCallback(
    async (list: QueueTrack[], targetIdx: number) => {
      const el = audioRef.current
      const track = list[targetIdx]
      if (!el || !track) return
      const seq = ++loadSeqRef.current
      cleanupBlobs()
      el.pause()
      el.currentTime = 0
      setProgress(0)
      setCurrentTime(0)
      setDuration(0)
      ttsChunksRef.current = []
      ttsChunkIdxRef.current = 0

      if (track.audioUrl) {
        setLoading(true)
        el.src = track.audioUrl
        el.playbackRate = rateRef.current
        try {
          await el.play()
          if (loadSeqRef.current === seq) {
            setPlaying(true)
            setLoading(false)
          }
          return
        } catch {
          if (loadSeqRef.current !== seq) return
        }
      }

      if (track.ttsText) {
        const chunks = splitTtsChunks(track.ttsText)
        ttsChunksRef.current = chunks
        ttsChunkIdxRef.current = 0
        if (chunks.length > 0) {
          await playTtsChunk(track, 0, seq)
          return
        }
      }

      setLoading(false)
      setPlaying(false)
    },
    [cleanupBlobs, playTtsChunk],
  )

  useEffect(() => {
    const el = new Audio()
    el.preload = 'auto'
    audioRef.current = el

    const onTimeUpdate = () => {
      setCurrentTime(el.currentTime || 0)
      const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0
      if (d > 0) {
        setDuration(d)
        setProgress(Math.min(1, Math.max(0, el.currentTime / d)))
      }
    }

    const onEnded = () => {
      const list = tracksRef.current
      const idx = indexRef.current
      const curTrack = list[idx]
      const seq = loadSeqRef.current
      if (curTrack && ttsChunksRef.current.length > 0 && ttsChunkIdxRef.current + 1 < ttsChunksRef.current.length) {
        const nextChunk = ttsChunkIdxRef.current + 1
        ttsChunkIdxRef.current = nextChunk
        void playTtsChunk(curTrack, nextChunk, seq)
        return
      }
      if (idx + 1 < list.length) {
        const nextIdx = idx + 1
        setIndex(nextIdx)
        void loadTrackAt(list, nextIdx)
      } else {
        setPlaying(false)
        setProgress(1)
      }
    }

    el.addEventListener('timeupdate', onTimeUpdate)
    el.addEventListener('ended', onEnded)
    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate)
      el.removeEventListener('ended', onEnded)
      el.pause()
      cleanupBlobs()
    }
  }, [cleanupBlobs, loadTrackAt, playTtsChunk])

  const startQueue = useCallback(
    (list: QueueTrack[], startIndex = 0) => {
      if (!list.length) return
      const clamped = Math.max(0, Math.min(list.length - 1, startIndex))
      setTracks(list)
      setIndex(clamped)
      void loadTrackAt(list, clamped)
    },
    [loadTrackAt],
  )

  const togglePlay = useCallback(() => {
    const el = audioRef.current
    if (!el || !tracksRef.current.length) return
    if (playing) {
      el.pause()
      setPlaying(false)
    } else {
      el.playbackRate = rateRef.current
      void el.play().then(() => setPlaying(true)).catch(() => {})
    }
  }, [playing])

  const next = useCallback(() => {
    const list = tracksRef.current
    const idx = indexRef.current
    if (idx + 1 >= list.length) return
    const nextIdx = idx + 1
    setIndex(nextIdx)
    void loadTrackAt(list, nextIdx)
  }, [loadTrackAt])

  const prev = useCallback(() => {
    const list = tracksRef.current
    const idx = indexRef.current
    if (idx <= 0) return
    const prevIdx = idx - 1
    setIndex(prevIdx)
    void loadTrackAt(list, prevIdx)
  }, [loadTrackAt])

  const cycleRate = useCallback(() => {
    const nextRate = RATES[(RATES.indexOf(rateRef.current) + 1) % RATES.length]
    setRate(nextRate)
    if (audioRef.current) audioRef.current.playbackRate = nextRate
  }, [])

  const seek = useCallback((ratio: number) => {
    const el = audioRef.current
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return
    el.currentTime = Math.max(0, Math.min(1, ratio)) * el.duration
  }, [])

  const close = useCallback(() => {
    loadSeqRef.current++
    const el = audioRef.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    cleanupBlobs()
    ttsChunksRef.current = []
    setTracks([])
    setIndex(0)
    setPlaying(false)
    setLoading(false)
    setProgress(0)
  }, [cleanupBlobs])

  // Kilit ekranı ve kulaklık tuşları için MediaSession API entegrasyonu
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const currentTrack = tracks[index] ?? null
    if (!currentTrack) {
      try { navigator.mediaSession.metadata = null } catch {}
      return
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.subtitle || 'ZEN Haber Merkezi',
        album: 'Günün Sesli Bülteni',
        artwork: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      })
      navigator.mediaSession.setActionHandler('play', () => {
        if (!playing) togglePlay()
      })
      navigator.mediaSession.setActionHandler('pause', () => {
        if (playing) togglePlay()
      })
      navigator.mediaSession.setActionHandler('nexttrack', next)
      navigator.mediaSession.setActionHandler('previoustrack', prev)
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        const el = audioRef.current
        if (el && typeof details.seekTime === 'number' && Number.isFinite(el.duration)) {
          el.currentTime = Math.max(0, Math.min(el.duration, details.seekTime))
        }
      })
    } catch {}
  }, [tracks, index, playing, togglePlay, next, prev])

  return (
    <Ctx.Provider
      value={{
        tracks,
        index,
        current: tracks[index] ?? null,
        playing,
        loading,
        rate,
        progress,
        currentTime,
        duration,
        startQueue,
        togglePlay,
        next,
        prev,
        cycleRate,
        seek,
        close,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useAudioQueue(): AudioQueueState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAudioQueue must be used inside AudioQueueProvider')
  return ctx
}
