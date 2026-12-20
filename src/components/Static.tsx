import { useEffect, useRef } from 'react'

const W = 64
const H = 80

/** Semut TV. Diam satu bingkai bila pengguna meminta gerak dikurangi. */
export function Static() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(W, H)
    const pixels = new Uint32Array(image.data.buffer)
    const draw = () => {
      for (let i = 0; i < pixels.length; i++) {
        const v = (Math.random() * 235) | 0
        pixels[i] = 0xff000000 | (v << 16) | (v << 8) | v
      }
      ctx.putImageData(image, 0, 0)
    }
    draw()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(draw, 80)
    return () => clearInterval(timer)
  }, [])
  return <canvas ref={ref} width={W} height={H} className="tv-static" aria-hidden="true" />
}
