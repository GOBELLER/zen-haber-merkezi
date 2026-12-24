/**
 * Arayüz sesleri (Web Audio).
 *
 * Beğeni/kaydetme düğmelerinde kısa, yumuşak bir "tık" duyulur. Harici
 * dosya yoktur; ses çalım anında üretilir. Tarayıcı sesi engellerse
 * sessizce vazgeçilir.
 */

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    if (!ctx) ctx = new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(
  ac: AudioContext,
  freq: number,
  start: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'sine',
) {
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ac.currentTime + start)
  amp.gain.setValueAtTime(0.0001, ac.currentTime + start)
  amp.gain.exponentialRampToValueAtTime(gain, ac.currentTime + start + 0.012)
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + duration)
  osc.connect(amp).connect(ac.destination)
  osc.start(ac.currentTime + start)
  osc.stop(ac.currentTime + start + duration + 0.02)
}

let lastSpecialSoundAt = 0

/** Beğeni: kalp atışını andıran iki yükselen nota. */
export function playLike() {
  const ac = audio()
  if (!ac) return
  lastSpecialSoundAt = performance.now()
  tone(ac, 620, 0, 0.1, 0.06)
  tone(ac, 880, 0.07, 0.14, 0.05)
}

/** Kaydetme: tek yumuşak nota. */
export function playSave() {
  const ac = audio()
  if (!ac) return
  lastSpecialSoundAt = performance.now()
  tone(ac, 480, 0, 0.11, 0.05, 'triangle')
}

/** Yorum beğenisi: kısa "pık". */
export function playTick() {
  const ac = audio()
  if (!ac) return
  lastSpecialSoundAt = performance.now()
  tone(ac, 940, 0, 0.055, 0.035)
}

/** Genel düğme tıklaması: zarif, çok hafif mikro dokunma sesi. */
export function playClick() {
  const now = performance.now()
  if (now - lastSpecialSoundAt < 80) return
  const ac = audio()
  if (!ac) return
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(760, ac.currentTime)
  osc.frequency.exponentialRampToValueAtTime(340, ac.currentTime + 0.024)
  amp.gain.setValueAtTime(0.0001, ac.currentTime)
  amp.gain.exponentialRampToValueAtTime(0.024, ac.currentTime + 0.004)
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.028)
  osc.connect(amp).connect(ac.destination)
  osc.start(ac.currentTime)
  osc.stop(ac.currentTime + 0.035)
}

/** Ana eylem (CTA, oynat, gönder): sıcak harmonik pop. */
export function playPrimaryClick() {
  const now = performance.now()
  if (now - lastSpecialSoundAt < 80) return
  lastSpecialSoundAt = now
  const ac = audio()
  if (!ac) return
  tone(ac, 520, 0, 0.065, 0.045, 'sine')
  tone(ac, 780, 0.028, 0.08, 0.032, 'triangle')
}

/** Menü ve kategori sekmeleri: tok, kısa mekanik tık. */
export function playNavClick() {
  const now = performance.now()
  if (now - lastSpecialSoundAt < 80) return
  lastSpecialSoundAt = now
  const ac = audio()
  if (!ac) return
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(420, ac.currentTime)
  osc.frequency.exponentialRampToValueAtTime(190, ac.currentTime + 0.032)
  amp.gain.setValueAtTime(0.0001, ac.currentTime)
  amp.gain.exponentialRampToValueAtTime(0.042, ac.currentTime + 0.003)
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.038)
  osc.connect(amp).connect(ac.destination)
  osc.start(ac.currentTime)
  osc.stop(ac.currentTime + 0.045)
}

/** Tema / filtre / anahtar düğmeleri: berrak kristal geçiş sesi. */
export function playToggleClick() {
  const now = performance.now()
  if (now - lastSpecialSoundAt < 80) return
  lastSpecialSoundAt = now
  const ac = audio()
  if (!ac) return
  tone(ac, 980, 0, 0.04, 0.028, 'sine')
  tone(ac, 1320, 0.025, 0.055, 0.02, 'sine')
}

/** Haber kartı ve makale bağlantıları: yumuşak kağıt dokunuşu. */
export function playCardClick() {
  const now = performance.now()
  if (now - lastSpecialSoundAt < 80) return
  lastSpecialSoundAt = now
  const ac = audio()
  if (!ac) return
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(310, ac.currentTime)
  osc.frequency.exponentialRampToValueAtTime(145, ac.currentTime + 0.038)
  amp.gain.setValueAtTime(0.0001, ac.currentTime)
  amp.gain.exponentialRampToValueAtTime(0.03, ac.currentTime + 0.004)
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.042)
  osc.connect(amp).connect(ac.destination)
  osc.start(ac.currentTime)
  osc.stop(ac.currentTime + 0.05)
}

/** Kapat, geri, iptal düğmeleri: hafif alçalan tık. */
export function playDismissClick() {
  const now = performance.now()
  if (now - lastSpecialSoundAt < 80) return
  lastSpecialSoundAt = now
  const ac = audio()
  if (!ac) return
  tone(ac, 540, 0, 0.045, 0.03, 'triangle')
  tone(ac, 360, 0.022, 0.05, 0.025, 'sine')
}

/** Story / kart değişiminde ipeksi hafif "woosh" geçiş sesi. */
export function playWhoosh(direction: 1 | -1 = 1) {
  const ac = audio()
  if (!ac) return
  lastSpecialSoundAt = performance.now()
  try {
    const dur = 0.17
    const sr = ac.sampleRate
    const len = Math.max(1, Math.floor(sr * dur))
    const buf = ac.createBuffer(1, len, sr)
    const ch = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.08 * white) / 1.08
      const env = Math.sin((i / len) * Math.PI)
      ch[i] = last * env * 2.4
    }
    const src = ac.createBufferSource()
    src.buffer = buf

    const filter = ac.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.6
    const t0 = ac.currentTime
    if (direction >= 0) {
      filter.frequency.setValueAtTime(340, t0)
      filter.frequency.exponentialRampToValueAtTime(1450, t0 + dur * 0.55)
      filter.frequency.exponentialRampToValueAtTime(520, t0 + dur)
    } else {
      filter.frequency.setValueAtTime(1250, t0)
      filter.frequency.exponentialRampToValueAtTime(360, t0 + dur)
    }

    const gain = ac.createGain()
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.09, t0 + dur * 0.35)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)

    src.connect(filter).connect(gain).connect(ac.destination)
    src.start(t0)
    src.stop(t0 + dur + 0.02)
  } catch {}
}
