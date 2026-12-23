/**
 * Microsoft Edge Neural TTS istemcisi (Cloudflare Workers uyumlu, sıfır bağımlılık).
 *
 * Depolama yapmadan anlık olarak MP3 ses tamponu ve kelime-bazlı zaman damgaları
 * (WordBoundary) üretir.
 */

const BASE_HOST = 'speech.platform.bing.com/consumer/speech/synthesize/readaloud'
const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4'
const CHROMIUM_FULL_VERSION = '143.0.3650.75'
const CHROMIUM_MAJOR = '143'
const SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`

export const ALLOWED_EDGE_VOICES = {
  ahmet: 'Microsoft Server Speech Text to Speech Voice (tr-TR, AhmetNeural)',
  andrew: 'Microsoft Server Speech Text to Speech Voice (en-US, AndrewMultilingualNeural)',
  emel: 'Microsoft Server Speech Text to Speech Voice (tr-TR, EmelNeural)',
}

const SHA256_INITIAL = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]
const SHA256_STATE = [
  0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a,
  0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03effbd2,
]
const SHA256_SCHEDULE = [
  0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba,
  0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6,
  0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33,
  0xd258b060, 0x72766564,
]

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]
const SHA256_ADJ = 0xc9dc06a7
const SHA256_BLOCK_K = [...SHA256_K.slice(0, 14), SHA256_ADJ, ...SHA256_K.slice(15)]
const SHA256_SIGMA0_ADJ = 0x059c0b80
const SHA256_SIGMA1_ADJ = 0x000b92c0

const CS64_COEFFS = [
  [0xe82e91b1, 0xb32700d0], [0x44de24c6, 0x88dff51d],
  [0x3beb65bc, 0x29514038], [0xc89c5933, 0xb328cbdf],
  [0x8d1ec211, 0xd405b4d5], [0x314ef5d5, 0x26e55f3c],
  [0xe92491b1, 0x607801c6], [0xf0a5b9d5, 0x82b2c1fb],
  [0x06064cf3, 0xfa51a3da], [0xda79fa60, 0x207cc464],
  [0xbed20560, 0x3c3c74f3], [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1], [0xcb49e3c6, 0xc5626167],
]
const CS64_FACTOR = 0x82893933
const CS64_ADJ0 = 0xf2f90b1a
const CS64_ADJ1 = 0x0b1a0000

const rotr = (v, n) => ((v >>> n) | (v << (32 - n))) >>> 0
const rol16 = (v) => (((v << 16) | (v >>> 16)) >>> 0)
const sigma0 = (v) => (rotr(v, 7) ^ rotr(v, 18) ^ (v >>> 3)) >>> 0
const sigma1 = (v) => (rotr(v, 17) ^ rotr(v, 19) ^ (v >>> 10)) >>> 0

function sha256Rounds(state, words, firstRound = 0) {
  let [a, b, c, d, e, f, g, h] = state
  const K = firstRound === 14 ? SHA256_BLOCK_K : SHA256_K
  for (let i = firstRound; i < 64; i++) {
    const s1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0
    const ch = ((e & f) ^ (~e & g)) >>> 0
    const t1 = (h + s1 + ch + K[i] + words[i]) >>> 0
    const s0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0
    const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0
    const t2 = (s0 + maj) >>> 0
    h = g; g = f; f = e
    e = (d + t1) >>> 0
    d = c; c = b; b = a
    a = (t1 + t2) >>> 0
  }
  return [a, b, c, d, e, f, g, h]
}

function expandSchedule(words, firstWord = 16) {
  for (let i = firstWord; i < 64; i++) {
    words[i] = (sigma1(words[i - 2]) + words[i - 7] + sigma0(words[i - 15]) + words[i - 16]) >>> 0
  }
}

function sha256Init(data7) {
  const words = new Array(64).fill(0)
  words[14] = ((data7[0] << 16) | (data7[1] << 8) | data7[2]) >>> 0
  words[15] = ((data7[3] << 24) | (data7[4] << 16) | (data7[5] << 8) | data7[6]) >>> 0
  for (let i = 16; i < 30; i++) {
    let val = SHA256_SCHEDULE[i - 16]
    if (i - 2 >= 14) {
      val = (val + (i === 16 ? (sigma1(words[i - 2]) ^ SHA256_SIGMA1_ADJ) >>> 0 : sigma1(words[i - 2]))) >>> 0
    }
    if (i - 7 >= 14) {
      val = (val + words[i - 7]) >>> 0
    }
    if (i - 15 >= 14) {
      val = (val + (i === 29 ? (sigma0(words[i - 15]) ^ SHA256_SIGMA0_ADJ) >>> 0 : sigma0(words[i - 15]))) >>> 0
    }
    words[i] = val >>> 0
  }
  words[30] = (sigma1(words[28]) + words[23] + sigma0(words[15]) + words[14] + SHA256_ADJ - SHA256_K[14]) >>> 0
  expandSchedule(words, 31)
  const working = sha256Rounds(SHA256_STATE, words, 14)
  return SHA256_INITIAL.map((x, idx) => (x + working[idx]) >>> 0)
}

function sha256Digest(data) {
  const totalLen = 57 + data.length
  const rest = data.subarray(7)
  const zeroPadLen = (((55 - totalLen) % 64) + 64) % 64
  const padded = new Uint8Array(rest.length + 1 + zeroPadLen + 8)
  padded.set(rest, 0)
  padded[rest.length] = 0x80
  const bitLen = BigInt(totalLen) * 8n
  const dv = new DataView(padded.buffer)
  dv.setBigUint64(padded.length - 8, bitLen, false)

  let state = sha256Init(data.subarray(0, 7))
  for (let off = 0; off < padded.length; off += 64) {
    const words = new Array(64).fill(0)
    for (let j = 0; j < 16; j++) {
      words[j] = dv.getUint32(off + j * 4, false)
    }
    expandSchedule(words, 16)
    const working = sha256Rounds(state, words, 0)
    state = state.map((x, idx) => (x + working[idx]) >>> 0)
  }

  const out = new Uint8Array(32)
  const outDv = new DataView(out.buffer)
  for (let i = 0; i < 8; i++) outDv.setUint32(i * 4, state[i], false)
  return out
}

function wordsLe4Even(data) {
  const padLen = (4 - (data.length % 4)) % 4
  const buf = new Uint8Array(data.length + padLen)
  buf.set(data, 0)
  const dv = new DataView(buf.buffer)
  const words = []
  for (let i = 0; i < buf.length; i += 4) words.push(dv.getUint32(i, true))
  if (words.length % 2 === 1) words.push(0)
  return words
}

function cs64Digest(data, digest) {
  const dv = new DataView(digest.buffer, digest.byteOffset, 8)
  const keyA = (dv.getUint32(0, true) | 1) >>> 0
  const keyB = (dv.getUint32(4, true) | 1) >>> 0
  const factors = [Math.imul(keyA, CS64_FACTOR) >>> 0, Math.imul(keyB, CS64_FACTOR) >>> 0]

  const terms = CS64_COEFFS.map(([c], idx) => Math.imul(c, factors[idx % 2]) >>> 0)
  const offsets = CS64_COEFFS.map(([, o]) => o >>> 0)

  const prefixed = new Uint8Array(1 + data.length)
  prefixed[0] = 0
  prefixed.set(data, 1)
  const wList = wordsLe4Even(prefixed)
  for (let idx = 0; idx < wList.length; idx++) {
    const w = wList[idx]
    let term = Math.imul(w, idx % 2 === 0 ? keyA : keyB) >>> 0
    let offset = Math.imul(rol16(w), idx % 2 === 0 ? 0xef0569fb : 0xc31713db) >>> 0
    if (idx === 0) {
      term = (term + (Math.imul(CS64_ADJ0, factors[0]) >>> 0)) >>> 0
      offset = (offset + CS64_ADJ1) >>> 0
    }
    terms.push(term)
    offsets.push(offset)
  }

  let swapAcc = 0, swapLast = 0, state = 0, acc = 0
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i]
    const y = terms[i + 1]

    let t = rol16((offsets[i] + x) >>> 0)
    let q = Math.imul(t, 0x76f50f34) >>> 0
    swapAcc = (swapAcc + ((Math.imul(rol16(q), 0xc3efea97) + q) >>> 0)) >>> 0

    t = rol16((offsets[i + 1] + y) >>> 0)
    q = Math.imul(t, 0x1881ce3c) >>> 0
    swapLast = (Math.imul(rol16(q), 0x35bd1ec9) + q) >>> 0
    swapAcc = (swapAcc + swapLast) >>> 0

    state = (Math.imul(state, keyA) + x) >>> 0
    state = Math.imul(rol16(state), 0xcf98b111) >>> 0
    state = Math.imul(rol16(state), 0x87085b9f) >>> 0
    state = Math.imul(rol16(state), 0x12ceb96d) >>> 0
    state = Math.imul(rol16(state), 0x257e1d83) >>> 0
    acc = (acc + state) >>> 0

    t = (Math.imul(state, keyB) + y) >>> 0
    t = Math.imul(rol16(t), 0xa27416f5) >>> 0
    t = Math.imul(rol16(t), 0xd38396ff) >>> 0
    state = Math.imul(rol16(Math.imul(rol16(t), 0x7c932b89) >>> 0), 0xbfa49f69) >>> 0
    acc = (acc + state) >>> 0
  }

  const out = new Uint8Array(8)
  const outDv = new DataView(out.buffer)
  outDv.setUint32(0, (swapLast ^ state) >>> 0, true)
  outDv.setUint32(4, (swapAcc ^ acc) >>> 0, true)
  return out
}

function toHexUpper(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0')
  return s.toUpperCase()
}

export function generateSecMsGecV2(unixSec = Date.now() / 1000) {
  const sec = BigInt(Math.floor(unixSec)) + 11644473600n
  const rounded = sec - (sec % 300n)
  const ticks = rounded * 10000000n
  const str = `${ticks.toString()}${TRUSTED_CLIENT_TOKEN}`
  const data = new TextEncoder().encode(str)
  const digest = sha256Digest(data)
  const cs64 = cs64Digest(data, digest)
  return `${toHexUpper(cs64)}-${toHexUpper(digest)}`
}

function randomHex(byteLen) {
  const arr = new Uint8Array(byteLen)
  crypto.getRandomValues(arr)
  return toHexUpper(arr)
}

function sanitizeForEdgeTts(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/[/\\|*#_`~^<>\[\]{}=•·—–★☆▶►▸▪▫■□●○◆◇→←↑↓↔⇒⇐✓✔✕✖✗✘]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function escapeXml(str) {
  return str
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function edgeDateString() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${p(d.getUTCDate())} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} GMT+0000 (Coordinated Universal Time)`
}

function bytesToBase64(bytes) {
  let bin = ''
  for (let off = 0; off < bytes.length; off += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(off, Math.min(off + 0x8000, bytes.length)))
  }
  return btoa(bin)
}

/**
 * Verilen metni Microsoft Edge Neural TTS ile sentezler.
 * @returns {Promise<{ audioBase64: string, words: { text: string, offsetMs: number, durationMs: number }[], voice: string }>}
 */
export async function synthesizeEdgeTts({ text, voiceKey = 'ahmet', rate = '+0%' }) {
  const voice = ALLOWED_EDGE_VOICES[voiceKey] || ALLOWED_EDGE_VOICES.ahmet
  const cleanText = sanitizeForEdgeTts(text).slice(0, 1800)
  if (!cleanText) throw new Error('empty_text')

  const connId = randomHex(16).toLowerCase()
  const secMsGec = generateSecMsGecV2()
  const muid = randomHex(16)
  const wsHttpUrl =
    `https://${BASE_HOST}/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}` +
    `&ConnectionId=${connId}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}`

  const resp = await fetch(wsHttpUrl, {
    headers: {
      Upgrade: 'websocket',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache',
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR}.0.0.0`,
      'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      Cookie: `muid=${muid};`,
    },
  })

  const ws = resp.webSocket
  if (!ws) {
    throw new Error(`edge_ws_upgrade_${resp.status}`)
  }
  ws.accept()

  const audioChunks = []
  let totalBytes = 0
  const words = []
  const debugLog = []
  const reqId = randomHex(16).toLowerCase()
  const ts = edgeDateString()

  return await new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        try { ws.close(1000, 'timeout') } catch {}
        reject(new Error(`edge_tts_timeout:${debugLog.join(',')}`))
      }
    }, 15000)

    const finish = (err) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { ws.close(1000, 'done') } catch {}
      if (err) {
        reject(err)
      } else {
        const merged = new Uint8Array(totalBytes)
        let offset = 0
        for (const c of audioChunks) {
          merged.set(c, offset)
          offset += c.length
        }
        resolve({
          audioBase64: bytesToBase64(merged),
          words,
          voice,
        })
      }
    }

    let msgChain = Promise.resolve()
    ws.addEventListener('message', (ev) => {
      const rawData = ev.data
      msgChain = msgChain.then(async () => {
        if (settled) return
        try {
          if (typeof rawData === 'string') {
            const msg = rawData
            if (msg.includes('Path:turn.end')) {
              if (totalBytes === 0) finish(new Error(`edge_tts_no_audio:${debugLog.join(',')}`))
              else finish(null)
              return
            }
            if (msg.includes('Path:audio.metadata')) {
              const sepIdx = msg.indexOf('\r\n\r\n')
              if (sepIdx !== -1) {
                const json = JSON.parse(msg.slice(sepIdx + 4))
                for (const meta of json?.Metadata || []) {
                  if ((meta?.Type === 'WordBoundary' || meta?.Type === 'SentenceBoundary') && meta?.Data?.text?.Text) {
                    words.push({
                      type: meta.Type,
                      text: String(meta.Data.text.Text),
                      offsetMs: Math.round((meta.Data.Offset || 0) / 10000),
                      durationMs: Math.round((meta.Data.Duration || 0) / 10000),
                    })
                  }
                }
              }
            }
          } else {
            let u8 = null
            if (rawData instanceof ArrayBuffer) {
              u8 = new Uint8Array(rawData)
            } else if (ArrayBuffer.isView(rawData)) {
              u8 = new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength)
            } else if (rawData && typeof rawData.arrayBuffer === 'function') {
              u8 = new Uint8Array(await rawData.arrayBuffer())
            }
            if (u8 && u8.length > 2) {
              const headerLen = (u8[0] << 8) | u8[1]
              const audioStart = 2 + headerLen
              if (audioStart < u8.length) {
                const slice = u8.subarray(audioStart)
                audioChunks.push(slice)
                totalBytes += slice.length
              }
            }
          }
        } catch (e) {
          finish(e)
        }
      })
    })

    ws.addEventListener('error', () => {
      msgChain = msgChain.then(() => finish(new Error(`edge_ws_error:${debugLog.join(',')}`)))
    })
    ws.addEventListener('close', (ev) => {
      msgChain = msgChain.then(() => {
        if (!settled) {
          if (totalBytes > 0) finish(null)
          else finish(new Error(`edge_ws_closed_${ev?.code || 0}:${debugLog.join(',')}`))
        }
      })
    })

    const configMsg =
      `X-Timestamp:${ts}\r\n` +
      'Content-Type:application/json; charset=utf-8\r\n' +
      'Path:speech.config\r\n\r\n' +
      '{"context":{"synthesis":{"audio":{"metadataoptions":{' +
      '"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"true"},' +
      '"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n'

    const safeRate = /^[+-]\d+%$/.test(rate) ? rate : '+0%'
    const ssml =
      "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
      `<voice name='${voice}'>` +
      `<prosody pitch='+0Hz' rate='${safeRate}' volume='+0%'>` +
      escapeXml(cleanText) +
      '</prosody></voice></speak>'

    const ssmlMsg =
      `X-RequestId:${reqId}\r\n` +
      'Content-Type:application/ssml+xml\r\n' +
      `X-Timestamp:${ts}Z\r\n` +
      'Path:ssml\r\n\r\n' +
      ssml

    ws.send(configMsg)
    ws.send(ssmlMsg)
  })
}
