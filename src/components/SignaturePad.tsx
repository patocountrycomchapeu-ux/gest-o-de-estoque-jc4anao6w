import { useRef, useState, useCallback, useEffect } from 'react'

/**
 * Assinatura digital desenhada em canvas (mouse e toque), igual à usada na
 * página de auditoria de equipe. Devolve a assinatura como data URL quando
 * existe traço desenhado.
 */
export function SignaturePad({ onChange }: { onChange: (value: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  // Só considera assinado depois de pelo menos um traço real no canvas.
  const hasDrawnRef = useRef(false)

  const getPoint = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
  ) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    return { x: clientX - rect.left, y: clientY - rect.top }
  }

  const startDrawing = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
  ) => {
    const p = getPoint(e)
    const ctx = canvasRef.current?.getContext('2d')
    if (!p || !ctx) return
    setIsDrawing(true)
    hasDrawnRef.current = true
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#111827'
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    const p = getPoint(e)
    const ctx = canvasRef.current?.getContext('2d')
    if (!p || !ctx) return
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
  }

  const stopDrawing = useCallback(() => {
    setIsDrawing(false)
    const canvas = canvasRef.current
    if (canvas && hasDrawnRef.current) onChange(canvas.toDataURL())
  }, [onChange])

  const clearSignature = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    hasDrawnRef.current = false
    onChange('')
  }

  // Garante que ao terminar o traço (fora do canvas também) a assinatura é lida.
  useEffect(() => {
    if (!isDrawing) return
    const end = () => stopDrawing()
    window.addEventListener('mouseup', end)
    window.addEventListener('touchend', end)
    return () => {
      window.removeEventListener('mouseup', end)
      window.removeEventListener('touchend', end)
    }
  }, [isDrawing, stopDrawing])

  return (
    <div className="space-y-3">
      <div className="border rounded-md bg-white w-full max-w-md mx-auto overflow-hidden shadow-sm">
        <canvas
          ref={canvasRef}
          width={400}
          height={150}
          className="w-full touch-none cursor-crosshair"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseOut={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
      </div>
      <div className="flex justify-center">
        <button
          type="button"
          className="text-sm text-muted-foreground hover:text-foreground underline"
          onClick={clearSignature}
        >
          Limpar assinatura
        </button>
      </div>
    </div>
  )
}
