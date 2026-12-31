import { useEffect, useRef } from 'react'

interface AuroraRibbon {
  startY: number
  endY: number
  amp: number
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
  isOrb: boolean
}

const RIBBONS: AuroraRibbon[] = [
  {
    startY: 0.72,
    endY: 0.34,
    amp: 0.32,
    width: 96,
    speed: 0.56,
    phase: 0,
    colors: [
      'rgba(216, 27, 96, 0)',
      'rgba(216, 27, 96, 0.44)',
      'rgba(244, 114, 182, 0.28)',
      'rgba(244, 143, 177, 0)',
    ],
  },
  {
    startY: 0.84,
    endY: 0.46,
    amp: 0.26,
    width: 72,
    speed: 0.46,
    phase: 1.9,
    colors: [
      'rgba(194, 24, 91, 0)',
      'rgba(194, 24, 91, 0.38)',
      'rgba(244, 143, 177, 0.24)',
      'rgba(216, 27, 96, 0)',
    ],
  },
  {
    startY: 0.69,
    endY: 0.31,
    amp: 0.31,
    width: 30,
    speed: 0.58,
    phase: 0.12,
    colors: [
      'rgba(244, 114, 182, 0)',
      'rgba(249, 168, 212, 0.46)',
      'rgba(244, 114, 182, 0.38)',
      'rgba(255, 228, 239, 0)',
    ],
  },
]

const DOT_PALETTE = [
  '244, 114, 182', // #f472b6
  '244, 143, 177', // #f48fb1
  '216, 27, 96', // #d81b60
  '244, 114, 182',
  '244, 143, 177',
  '216, 27, 96',
  '255, 228, 239', // #ffe4ef
  '255, 255, 255', // #ffffff
  '255, 228, 239',
  '255, 255, 255',
]

function createBokehDots(width: number, height: number): BokehDot[] {
  const count = width < 480 ? 42 : 74
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 5) * 7919
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 3571) * 10000
      return x - Math.floor(x)
    }

    const isOrb = idx % 5 === 0
    const clusterAlongWave = idx % 2 === 0
    const x = rand(1) * width
    let y = rand(2) * height

    if (clusterAlongWave) {
      const u = x / Math.max(1, width)
      const waveCenterY =
        height * (0.72 + (0.34 - 0.72) * u) -
        Math.sin(u * Math.PI * 1.65) * (height * 0.16)
      y = waveCenterY + (rand(2) - 0.5) * (height * 0.28)
      y = Math.max(0, Math.min(height, y))
    }

    return {
      x,
      y,
      radius: isOrb ? 4 + rand(3) * 5 : 1 + rand(3) * 1.5,
      vx: (rand(4) - 0.5) * (isOrb ? 0.34 : 0.46),
      vy: (rand(5) - 0.5) * (isOrb ? 0.28 : 0.38),
      alphaBase: isOrb ? 0.18 + rand(6) * 0.16 : 0.42 + rand(6) * 0.3,
      alphaAmp: isOrb ? 0.12 : 0.24,
      pulseSpeed: 1.0 + rand(7) * 1.1,
      pulseOffset: rand(8) * Math.PI * 2,
      rgb: DOT_PALETTE[idx % DOT_PALETTE.length],
      isOrb,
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
      dots = createBokehDots(width, height)
    }

    const drawFrame = (nowMs: number) => {
      const t = (nowMs - startTime) * 0.001
      const intensity = isDark ? 1.0 : 0.72

      // 1. Sharper, sculpted magenta/pink S-curve silk ribbons
      auroraCtx.clearRect(0, 0, width, height)
      for (const r of RIBBONS) {
        const y0 = height * r.startY + Math.sin(t * r.speed + r.phase) * 34
        const y3 = height * r.endY + Math.cos(t * r.speed * 0.85 + r.phase) * 32
        const ampPx = height * r.amp

        const cp1x = width * 0.28
        const cp1y = y0 - ampPx + Math.sin(t * r.speed * 1.15 + r.phase + 1) * 28
        const cp2x = width * 0.66
        const cp2y = y3 + ampPx + Math.cos(t * r.speed * 0.95 + r.phase + 2) * 28

        const grad = auroraCtx.createLinearGradient(-40, y0, width + 40, y3)
        grad.addColorStop(0, r.colors[0])
        grad.addColorStop(0.3, r.colors[1])
        grad.addColorStop(0.68, r.colors[2])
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

      // 2. Dense pink/magenta & white-pink glowing bokeh dots
      bokehCtx.clearRect(0, 0, width, height)
      for (const dot of dots) {
        if (!reduceMotionQuery.matches) {
          dot.x += dot.vx
          dot.y += dot.vy
          const pad = dot.radius + 18
          if (dot.x < -pad) dot.x = width + pad
          if (dot.x > width + pad) dot.x = -pad
          if (dot.y < -pad) dot.y = height + pad
          if (dot.y > height + pad) dot.y = -pad
        }

        const alpha =
          Math.max(
            0.05,
            Math.min(
              0.96,
              dot.alphaBase + Math.sin(t * dot.pulseSpeed + dot.pulseOffset) * dot.alphaAmp,
            ),
          ) * intensity

        const glowR = dot.isOrb ? dot.radius * 2.5 : dot.radius * 4.5
        const radial = bokehCtx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, glowR)
        radial.addColorStop(0, `rgba(${dot.rgb}, ${alpha})`)
        radial.addColorStop(0.4, `rgba(${dot.rgb}, ${alpha * 0.45})`)
        radial.addColorStop(1, `rgba(${dot.rgb}, 0)`)

        bokehCtx.beginPath()
        bokehCtx.fillStyle = radial
        bokehCtx.arc(dot.x, dot.y, glowR, 0, Math.PI * 2)
        bokehCtx.fill()

        bokehCtx.beginPath()
        bokehCtx.fillStyle = `rgba(${dot.rgb}, ${Math.min(1, alpha * (dot.isOrb ? 0.65 : 1.35))})`
        bokehCtx.arc(dot.x, dot.y, dot.isOrb ? dot.radius * 0.6 : dot.radius * 0.85, 0, Math.PI * 2)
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
        style={{ filter: 'blur(16px)' }}
      />
      <canvas ref={bokehRef} className="login-bokeh-canvas" />
    </div>
  )
}
