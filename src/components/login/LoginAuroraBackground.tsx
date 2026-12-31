import { useEffect, useRef } from 'react'

interface ArchRibbon {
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

interface CrispDot {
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
  isDepth: boolean
}

// Two bold sweeping high-arch ribbons + defined bright inner crest strokes
const ARCH_RIBBONS: ArchRibbon[] = [
  {
    startY: 0.86,
    endY: 0.94,
    cp1X: 0.24,
    cp1Y: 0.24,
    cp2X: 0.7,
    cp2Y: 0.2,
    width: 68,
    speed: 0.56,
    phase: 0,
    colors: [
      'rgba(159, 18, 57, 0)',
      'rgba(159, 18, 57, 0.58)',
      'rgba(190, 24, 93, 0.48)',
      'rgba(159, 18, 57, 0)',
    ],
  },
  {
    startY: 0.82,
    endY: 0.9,
    cp1X: 0.24,
    cp1Y: 0.19,
    cp2X: 0.7,
    cp2Y: 0.15,
    width: 12,
    speed: 0.56,
    phase: 0,
    colors: [
      'rgba(251, 207, 232, 0)',
      'rgba(251, 207, 232, 0.58)',
      'rgba(249, 168, 212, 0.5)',
      'rgba(251, 207, 232, 0)',
    ],
  },
  {
    startY: 0.98,
    endY: 0.76,
    cp1X: 0.3,
    cp1Y: 0.4,
    cp2X: 0.74,
    cp2Y: 0.32,
    width: 54,
    speed: 0.46,
    phase: 1.85,
    colors: [
      'rgba(190, 24, 93, 0)',
      'rgba(225, 29, 72, 0.36)',
      'rgba(190, 24, 93, 0.44)',
      'rgba(225, 29, 72, 0)',
    ],
  },
  {
    startY: 0.95,
    endY: 0.73,
    cp1X: 0.3,
    cp1Y: 0.37,
    cp2X: 0.74,
    cp2Y: 0.29,
    width: 8,
    speed: 0.46,
    phase: 1.85,
    colors: [
      'rgba(249, 168, 212, 0)',
      'rgba(251, 207, 232, 0.44)',
      'rgba(244, 63, 94, 0.38)',
      'rgba(251, 207, 232, 0)',
    ],
  },
]

// Warm blush-pink / rose / soft white palette (#fbcfe8, #f9a8d4, #f43f5e, #fff1f2)
const DOT_PALETTE = [
  '251, 207, 232', // #fbcfe8
  '249, 168, 212', // #f9a8d4
  '244, 63, 94', // #f43f5e
  '255, 241, 242', // #fff1f2
  '251, 207, 232',
  '249, 168, 212',
]

function archCenterY(u: number, height: number): number {
  const p0 = 0.84
  const p1 = 0.22
  const p2 = 0.18
  const p3 = 0.92
  const oneMinus = 1 - u
  const yNorm =
    oneMinus ** 3 * p0 +
    3 * oneMinus ** 2 * u * p1 +
    3 * oneMinus * u ** 2 * p2 +
    u ** 3 * p3
  return yNorm * height
}

function createDots(width: number, height: number): CrispDot[] {
  const count = width < 480 ? 42 : 70
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 7) * 7919
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 3571) * 10000
      return x - Math.floor(x)
    }

    const isDepth = idx % 10 === 0 // ~10% slightly larger for depth
    const clusterNearArch = idx % 2 === 0
    const x = rand(1) * width
    let y = rand(2) * height

    if (clusterNearArch) {
      const u = x / Math.max(1, width)
      const base = archCenterY(u, height)
      y = base + (rand(2) - 0.5) * (height * 0.22)
      y = Math.max(4, Math.min(height - 4, y))
    }

    return {
      x,
      y,
      radius: isDepth ? 3.5 + rand(3) * 2.0 : 1.2 + rand(3) * 1.8,
      vx: (rand(4) - 0.5) * (isDepth ? 0.34 : 0.46),
      vy: (rand(5) - 0.5) * (isDepth ? 0.28 : 0.38),
      alphaBase: isDepth ? 0.32 + rand(6) * 0.2 : 0.58 + rand(6) * 0.28,
      alphaAmp: isDepth ? 0.16 : 0.26,
      pulseSpeed: 1.05 + rand(7) * 1.05,
      pulseOffset: rand(8) * Math.PI * 2,
      rgb: DOT_PALETTE[idx % DOT_PALETTE.length],
      isDepth,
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
    let dots: CrispDot[] = []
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
      const intensity = isDark ? 1.0 : 0.78

      // 1. Sculpted, high-arch rose-crimson silk ribbons (sharp blur)
      auroraCtx.clearRect(0, 0, width, height)
      for (const r of ARCH_RIBBONS) {
        const dyStart = Math.sin(t * r.speed + r.phase) * 26
        const dyEnd = Math.cos(t * r.speed * 0.85 + r.phase) * 24
        const dyC1 = Math.sin(t * r.speed * 1.1 + r.phase + 0.8) * 34
        const dyC2 = Math.cos(t * r.speed * 0.95 + r.phase + 1.6) * 30

        const y0 = height * r.startY + dyStart
        const y3 = height * r.endY + dyEnd
        const cp1x = width * r.cp1X
        const cp1y = height * r.cp1Y + dyC1
        const cp2x = width * r.cp2X
        const cp2y = height * r.cp2Y + dyC2

        const grad = auroraCtx.createLinearGradient(-40, y0, width + 40, y3)
        grad.addColorStop(0, r.colors[0])
        grad.addColorStop(0.28, r.colors[1])
        grad.addColorStop(0.72, r.colors[2])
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

      // 2. Crisp pinpoint dots with tight, delicate radial glow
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
            0.08,
            Math.min(
              1.0,
              dot.alphaBase + Math.sin(t * dot.pulseSpeed + dot.pulseOffset) * dot.alphaAmp,
            ),
          ) * intensity

        const glowR = dot.radius * (dot.isDepth ? 2.8 : 2.3)
        const radial = bokehCtx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, glowR)
        radial.addColorStop(0, `rgba(${dot.rgb}, ${alpha * 0.85})`)
        radial.addColorStop(0.5, `rgba(${dot.rgb}, ${alpha * 0.35})`)
        radial.addColorStop(1, `rgba(${dot.rgb}, 0)`)

        bokehCtx.beginPath()
        bokehCtx.fillStyle = radial
        bokehCtx.arc(dot.x, dot.y, glowR, 0, Math.PI * 2)
        bokehCtx.fill()

        // Crisp bright pinpoint core
        bokehCtx.beginPath()
        bokehCtx.fillStyle = `rgba(${dot.rgb}, ${Math.min(1, alpha * (dot.isDepth ? 0.72 : 1.0))})`
        bokehCtx.arc(dot.x, dot.y, dot.radius * (dot.isDepth ? 0.65 : 0.9), 0, Math.PI * 2)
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
