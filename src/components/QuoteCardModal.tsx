import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

/**
 * Seçilen cümle veya haber başlığından 1080×1080 sosyal medya alıntı kartı üretir.
 * HTML5 Canvas kullanarak sunucuya gitmeden anında PNG indirilir/paylaşılır.
 */
export function QuoteCardModal({
  open,
  onClose,
  title,
  quote,
  categoryName,
  categoryColor,
  sourceName,
}: {
  open: boolean
  onClose: () => void
  title: string
  quote: string
  categoryName: string
  categoryColor: string
  sourceName: string
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [text, setText] = useState(quote || title)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (open) setText(quote || title)
  }, [open, quote, title])

  useEffect(() => {
    if (!open || !canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = 1080
    const H = 1080
    canvas.width = W
    canvas.height = H

    // Koyu editoryal arka plan + ince kategori ışığı
    const bg = ctx.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#141418')
    bg.addColorStop(1, '#1e1c1a')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    const glow = ctx.createRadialGradient(W * 0.85, H * 0.15, 20, W * 0.85, H * 0.15, 480)
    glow.addColorStop(0, `${categoryColor}38`)
    glow.addColorStop(1, 'transparent')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)

    // İnce dış çerçeve
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'
    ctx.lineWidth = 2
    ctx.strokeRect(56, 56, W - 112, H - 112)

    // Kategori etiketi
    ctx.fillStyle = categoryColor
    ctx.beginPath()
    ctx.arc(108, 134, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = '700 24px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = categoryColor
    ctx.fillText(categoryName.toLocaleUpperCase('tr'), 128, 142)

    // Büyük tırnak işareti
    ctx.font = '900 180px Georgia, serif'
    ctx.fillStyle = 'rgba(224, 109, 68, 0.25)'
    ctx.fillText('“', 88, 320)

    // Alıntı metnini satırlara sar
    const cleanText = (text || title).trim().slice(0, 320)
    const fontSize = cleanText.length > 180 ? 40 : cleanText.length > 110 ? 48 : 54
    const lineHeight = fontSize * 1.38
    ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`
    ctx.fillStyle = '#F7F4EE'

    const words = cleanText.split(/\s+/)
    const lines: string[] = []
    let current = ''
    const maxWidth = W - 200
    for (const w of words) {
      const test = current ? `${current} ${w}` : w
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current)
        current = w
      } else {
        current = test
      }
    }
    if (current) lines.push(current)

    const startY = Math.max(360, H / 2 - (lines.length * lineHeight) / 2 + 20)
    lines.slice(0, 9).forEach((line, idx) => {
      ctx.fillText(line, 100, startY + idx * lineHeight)
    })

    // Alt ayraç ve ZEN Haber Merkezi logosu
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(100, H - 180)
    ctx.lineTo(W - 100, H - 180)
    ctx.stroke()

    // Minimalist Enso ikonu
    ctx.save()
    ctx.translate(128, H - 122)
    ctx.strokeStyle = '#E06D44'
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, 0, 26, -Math.PI * 0.15, Math.PI * 1.45)
    ctx.stroke()
    ctx.strokeStyle = '#F7F4EE'
    ctx.lineWidth = 5
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-11, -10)
    ctx.lineTo(11, -10)
    ctx.lineTo(-10, 10)
    ctx.lineTo(11, 10)
    ctx.stroke()
    ctx.restore()

    ctx.font = '800 30px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = '#F7F4EE'
    ctx.fillText('ZEN HABER MERKEZİ', 176, H - 124)

    ctx.font = '500 22px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = 'rgba(247,244,238,0.62)'
    ctx.fillText(sourceName || 'zen-haber-merkezi.zenrecord.workers.dev', 176, H - 92)
  }, [open, text, title, categoryName, categoryColor, sourceName])

  if (!open) return null

  const downloadPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const a = document.createElement('a')
    a.download = `zen-haber-alinti.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
  }

  const copyImage = async () => {
    const canvas = canvasRef.current
    if (!canvas || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      downloadPng()
      return
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch {
        downloadPng()
      }
    }, 'image/png')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-line bg-surface p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-editorial text-lg font-bold text-fg">Görsel Alıntı Kartı</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <Icon name="X" size={16} />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="mx-auto aspect-square w-full max-w-[360px] rounded-xl border border-line shadow-md"
        />

        <label className="mt-4 block text-[0.72rem] font-semibold text-muted">
          Alıntı metnini düzenle
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-primary"
        />

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={copyImage}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-xs font-semibold text-fg transition hover:bg-surface-2"
          >
            <Icon name={copied ? 'Check' : 'Copy'} size={14} />
            {copied ? 'Kopyalandı' : 'Görseli Kopyala'}
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-fg transition hover:opacity-90"
          >
            <Icon name="Download" size={14} />
            PNG İndir
          </button>
        </div>
      </div>
    </div>
  )
}
