import { useEffect, useRef } from 'react'

interface SilkRibbon {
  startY: number
  endY: number
  cp1X: number
  cp1Y: number
  cp2X: number
  cp2Y: number
  width: number
  speed: number
  phase: number
  colors: [string, string, string, string]
}

interface BokehDot {
  x: number
  y: number
  radius: number
  vx: number
  vy: number
  alphaBase: number
  alphaAmp: number
  pulseSpeed: number
  pulseOffset: number
  rgb: string
  isSoftOrb: boolean
}

// 3 thin, semi-transparent flowing silk ribbons using #E91E63, #FF4D8D, #881337
const SILK_RIBBONS: SilkRibbon[] = [
  {
    startY: 0.72,
    endY: 0.34,
    cp1X: 0.28,
    cp1Y: 0.26,
    cp2X: 0.68,
    cp2Y: 0.78,
    width: 26,
    speed: 0.34,
    phase: 0,
    colors: [
      'rgba(136, 19, 55, 0)',
      'rgba(136, 19, 55, 0.34)',
      'rgba(233, 30, 99, 0.3)',
      'rgba(255, 77, 141, 0)',
    ],
  },
  {
    startY: 0.64,
    endY: 0.44,
    cp1X: 0.32,
    cp1Y: 0.18,
    cp2X: 0.66,
    cp2Y: 0.72,
    width: 14,
    speed: 0.28,
    phase: 1.5,
    colors: [
      'rgba(233, 30, 99, 0)',
      'rgba(255, 77, 141, 0.36)',
      'rgba(233, 30, 99, 0.26)',
      'rgba(136, 19, 55, 0)',
    ],
  },
  {
    startY: 0.84,
    endY: 0.56,
    cp1X: 0.26,
    cp1Y: 0.44,
    cp2X: 0.72,
    cp2Y: 0.88,
    width: 10,
    speed: 0.24,
    phase: 3.1,
    colors: [
      'rgba(136, 19, 55, 0)',
      'rgba(233, 30, 99, 0.24)',
      'rgba(255, 77, 141, 0.28)',
      'rgba(136, 19, 55, 0)',
    ],
  },
]

// Light pink (#FF80AB) and soft white (#FFFFFF)
const DOT_PALETTE = [
  '255, 128, 171', // #FF80AB
  '255, 128, 171',
  '255, 128, 171',
  '255, 255, 255', // #FFFFFF
  '255, 255, 255',
]

function ribbonCenterY(u: number, height: number): number {
  const oneMinus = 1 - u
  const yNorm =
    oneMinus ** 3 * 0.72 +
    3 * oneMinus ** 2 * u * 0.26 +
    3 * oneMinus * u ** 2 * 0.78 +
    u ** 3 * 0.34
  return yNorm * height
}

function createDots(width: number, height: number): BokehDot[] {
  const count = width < 480 ? 34 : 58
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 11) * 7919
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 3571) * 10000
      return x - Math.floor(x)
    }

    const isSoftOrb = idx % 7 === 0
    const nearRibbon = idx % 2 === 0
    const x = rand(1) * width
    let y = rand(2) * height

    if (nearRibbon) {
      const u = x / Math.max(1, width)
      const base = ribbonCenterY(u, height)
      y = Math.max(6, Math.min(height - 6, base + (rand(2) - 0.5) * (height * 0.26)))
    }

    const isWhite = DOT_PALETTE[idx % DOT_PALETTE.length] === '255, 255, 255'
    return {
      x,
      y,
      radius: isSoftOrb ? 3.8 + rand(3) * 3.0 : 1.1 + rand(3) * 2.0,
      vx: (rand(4) - 0.5) * (isSoftOrb ? 0.16 : 0.24),
      vy: (rand(5) - 0.5) * (isSoftOrb ? 0.14 : 0.2),
      alphaBase: isWhite ? 0.18 + rand(6) * 0.2 : isSoftOrb ? 0.2 + rand(6) * 0.15 : 0.34 + rand(6) * 0.24,
      alphaAmp: isWhite ? 0.12 : 0.18,
      pulseSpeed: 0.45 + rand(7) * 0.6,
      pulseOffset: rand(8) * Math.PI * 2,
      rgb: DOT_PALETTE[idx % DOT_PALETTE.length],
      isSoftOrb,
    }
  })
}

export function LoginAuroraBackground() {
  const layerRef = useRef<HTMLDivElement | null>(null)
  const auroraRef = useRef<HTMLCanvasElement | null>(null)
  const bokehRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const layer = layerRef.current
    const auroraCanvas = auroraRef.current
    const bokehCanvas = bokehRef.current
    if (!layer || !auroraCanvas || !bokehCanvas) return
    const auroraCtx = auroraCanvas.getContext('2d')
    const bokehCtx = bokehCanvas.getContext('2d')
    if (!auroraCtx || !bokehCtx) return

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let dots: BokehDot[] = []
    let rafId: number | null = null
    let isDark = document.documentElement.classList.contains('dark')
    let startTime = performance.now()

    const resize = () => {
      const rect = layer.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)

      for (const c of [auroraCanvas, bokehCanvas]) {
        c.width = Math.floor(width * dpr)
        c.height = Math.floor(height * dpr)
      }
      auroraCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bokehCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dots = createDots(width, height)
    }

    const drawFrame = (nowMs: number) => {
      const t = (nowMs - startTime) * 0.001
      const intensity = isDark ? 1.0 : 0.72

      // 1. Soft semi-transparent silk ribbons (#E91E63, #FF4D8D, #881337)
      auroraCtx.clearRect(0, 0, width, height)
      for (const r of SILK_RIBBONS) {
        const y0 = height * r.startY + Math.sin(t * r.speed + r.phase) * 20
        const y3 = height * r.endY + Math.cos(t * r.speed * 0.9 + r.phase) * 18
        const cp1x = width * r.cp1X
        const cp1y = height * r.cp1Y + Math.sin(t * r.speed * 1.1 + r.phase + 0.9) * 26
        const cp2x = width * r.cp2X
        const cp2y = height * r.cp2Y + Math.cos(t * r.speed * 0.95 + r.phase + 1.8) * 24

        const grad = auroraCtx.createLinearGradient(-40, y0, width + 40, y3)
        grad.addColorStop(0, r.colors[0])
        grad.addColorStop(0.3, r.colors[1])
        grad.addColorStop(0.7, r.colors[2])
        grad.addColorStop(1, r.colors[3])

        auroraCtx.save()
        auroraCtx.globalAlpha = intensity
        auroraCtx.strokeStyle = grad
        auroraCtx.lineWidth = r.width
        auroraCtx.lineCap = 'round'
        auroraCtx.beginPath()
        auroraCtx.moveTo(-60, y0)
        auroraCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, width + 60, y3)
        auroraCtx.stroke()
        auroraCtx.restore()
      }

      // 2. Floating bokeh particles (#FF80AB & soft #FFFFFF)
      bokehCtx.clearRect(0, 0, width, height)
      for (const dot of dots) {
        if (!reduceMotionQuery.matches) {
          dot.x += dot.vx
          dot.y += dot.vy
          const pad = dot.radius + 14
          if (dot.x < -pad) dot.x = width + pad
          if (dot.x > width + pad) dot.x = -pad
          if (dot.y < -pad) dot.y = height + pad
          if (dot.y > height + pad) dot.y = -pad
        }

        const alpha =
          Math.max(
            0.04,
            Math.min(
              0.92,
              dot.alphaBase + Math.sin(t * dot.pulseSpeed + dot.pulseOffset) * dot.alphaAmp,
            ),
          ) * intensity

        const glowR = dot.radius * (dot.isSoftOrb ? 2.6 : 2.4)
        const radial = bokehCtx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, glowR)
        radial.addColorStop(0, `rgba(${dot.rgb}, ${alpha * 0.8})`)
        radial.addColorStop(0.45, `rgba(${dot.rgb}, ${alpha * 0.3})`)
        radial.addColorStop(1, `rgba(${dot.rgb}, 0)`)

        bokehCtx.beginPath()
        bokehCtx.fillStyle = radial
        bokehCtx.arc(dot.x, dot.y, glowR, 0, Math.PI * 2)
        bokehCtx.fill()

        bokehCtx.beginPath()
        bokehCtx.fillStyle = `rgba(${dot.rgb}, ${Math.min(1, alpha * (dot.isSoftOrb ? 0.6 : 0.95))})`
        bokehCtx.arc(dot.x, dot.y, dot.radius * (dot.isSoftOrb ? 0.6 : 0.82), 0, Math.PI * 2)
        bokehCtx.fill()
      }
    }

    const tick = (now: number) => {
      drawFrame(now)
      rafId = window.requestAnimationFrame(tick)
    }

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const syncMotion = () => {
      stopLoop()
      startTime = performance.now()
      if (reduceMotionQuery.matches) {
        drawFrame(startTime)
      } else {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      resize()
      if (reduceMotionQuery.matches) drawFrame(performance.now())
    })
    resizeObserver.observe(layer)

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark')
      if (reduceMotionQuery.matches) drawFrame(performance.now())
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    resize()
    syncMotion()
    reduceMotionQuery.addEventListener('change', syncMotion)

    return () => {
      stopLoop()
      resizeObserver.disconnect()
      themeObserver.disconnect()
      reduceMotionQuery.removeEventListener('change', syncMotion)
    }
  }, [])

  return (
    <div ref={layerRef} className="login-aurora-layer" aria-hidden="true">
      <canvas
        ref={auroraRef}
        className="login-aurora-canvas"
        style={{ filter: 'blur(7px)' }}
      />
      <canvas ref={bokehRef} className="login-bokeh-canvas" />
    </div>
  )
}
