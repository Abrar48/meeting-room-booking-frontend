import { useEffect, useRef } from 'react'

interface SilkLayer {
  startY: number
  endY: number
  cp1X: number
  cp1Y: number
  cp2X: number
  cp2Y: number
  width: number
  speed: number
  phase: number
  drift: number
  colors: [string, string, string, string, string]
}

interface BokehParticle {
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
  tier: 'pinpoint' | 'spark' | 'bokeh'
}

// Multi-layered sheer magenta silk chiffon wave sweeping diagonally like the reference video:
// Wide velvety base folds + mid silk folds + crisp luminous pink edge crests
const SILK_BODY_LAYERS: SilkLayer[] = [
  {
    startY: 0.24,
    endY: 0.78,
    cp1X: 0.26,
    cp1Y: 0.62,
    cp2X: 0.64,
    cp2Y: 0.14,
    width: 155,
    speed: 0.42,
    phase: 0,
    drift: 48,
    colors: [
      'rgba(136, 19, 55, 0)',
      'rgba(159, 18, 57, 0.36)',
      'rgba(216, 27, 96, 0.42)',
      'rgba(190, 24, 93, 0.3)',
      'rgba(136, 19, 55, 0)',
    ],
  },
  {
    startY: 0.46,
    endY: 0.68,
    cp1X: 0.22,
    cp1Y: 0.16,
    cp2X: 0.68,
    cp2Y: 0.88,
    width: 120,
    speed: 0.34,
    phase: 1.9,
    drift: 44,
    colors: [
      'rgba(136, 19, 55, 0)',
      'rgba(216, 27, 96, 0.32)',
      'rgba(233, 30, 99, 0.38)',
      'rgba(159, 18, 57, 0.28)',
      'rgba(136, 19, 55, 0)',
    ],
  },
  {
    startY: 0.34,
    endY: 0.86,
    cp1X: 0.32,
    cp1Y: 0.72,
    cp2X: 0.72,
    cp2Y: 0.32,
    width: 78,
    speed: 0.48,
    phase: 3.3,
    drift: 38,
    colors: [
      'rgba(233, 30, 99, 0)',
      'rgba(244, 114, 182, 0.28)',
      'rgba(233, 30, 99, 0.34)',
      'rgba(216, 27, 96, 0.24)',
      'rgba(136, 19, 55, 0)',
    ],
  },
]

// Subtle crisp crest highlights riding along the silk wave folds
const SILK_CREST_LAYERS: SilkLayer[] = [
  {
    startY: 0.22,
    endY: 0.76,
    cp1X: 0.26,
    cp1Y: 0.59,
    cp2X: 0.64,
    cp2Y: 0.11,
    width: 14,
    speed: 0.42,
    phase: 0,
    drift: 48,
    colors: [
      'rgba(255, 128, 171, 0)',
      'rgba(255, 128, 171, 0.42)',
      'rgba(255, 228, 239, 0.38)',
      'rgba(255, 77, 141, 0.3)',
      'rgba(255, 128, 171, 0)',
    ],
  },
  {
    startY: 0.48,
    endY: 0.7,
    cp1X: 0.22,
    cp1Y: 0.19,
    cp2X: 0.68,
    cp2Y: 0.91,
    width: 10,
    speed: 0.34,
    phase: 1.9,
    drift: 44,
    colors: [
      'rgba(255, 77, 141, 0)',
      'rgba(255, 128, 171, 0.36)',
      'rgba(249, 168, 212, 0.4)',
      'rgba(233, 30, 99, 0.28)',
      'rgba(255, 77, 141, 0)',
    ],
  },
]

// Pink-dominant glowing stardust palette matching the video
const STARDUST_PALETTE = [
  '255, 128, 171', // #FF80AB
  '244, 143, 177', // #F48FB1
  '255, 77, 141', // #FF4D8D
  '255, 228, 239', // #FFE4EF
  '255, 255, 255', // #FFFFFF
  '255, 128, 171',
  '249, 168, 212', // #F9A8D4
]

function primaryWaveY(u: number, height: number): number {
  const oneMinus = 1 - u
  const yNorm =
    oneMinus ** 3 * 0.28 +
    3 * oneMinus ** 2 * u * 0.56 +
    3 * oneMinus * u ** 2 * 0.32 +
    u ** 3 * 0.78
  return yNorm * height
}

function createParticles(width: number, height: number): BokehParticle[] {
  const count = width < 480 ? 54 : 104
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 13) * 7919
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 3571) * 10000
      return x - Math.floor(x)
    }

    const tier: BokehParticle['tier'] =
      idx % 9 === 0 ? 'bokeh' : idx % 3 === 0 ? 'spark' : 'pinpoint'
    const followWave = idx % 5 !== 0 // ~80% drift along/near the shimmering silk wave
    const x = rand(1) * width
    let y = rand(2) * height

    if (followWave) {
      const u = x / Math.max(1, width)
      const base = primaryWaveY(u, height)
      const spread = tier === 'bokeh' ? 0.52 : 0.34
      y = Math.max(4, Math.min(height - 4, base + (rand(2) - 0.5) * (height * spread)))
    }

    const radius =
      tier === 'bokeh'
        ? 5.5 + rand(3) * 6.5
        : tier === 'spark'
          ? 2.2 + rand(3) * 1.6
          : 0.9 + rand(3) * 1.1

    return {
      x,
      y,
      radius,
      vx: (rand(4) - 0.5) * (tier === 'bokeh' ? 0.24 : 0.42),
      vy: (rand(5) - 0.5) * (tier === 'bokeh' ? 0.2 : 0.34),
      alphaBase:
        tier === 'bokeh'
          ? 0.14 + rand(6) * 0.14
          : tier === 'spark'
            ? 0.55 + rand(6) * 0.28
            : 0.38 + rand(6) * 0.36,
      alphaAmp: tier === 'bokeh' ? 0.1 : 0.26,
      pulseSpeed: 0.8 + rand(7) * 1.35,
      pulseOffset: rand(8) * Math.PI * 2,
      rgb: STARDUST_PALETTE[idx % STARDUST_PALETTE.length],
      tier,
    }
  })
}

function drawRibbon(
  ctx: CanvasRenderingContext2D,
  layer: SilkLayer,
  width: number,
  height: number,
  t: number,
  intensity: number,
) {
  const y0 = height * layer.startY + Math.sin(t * layer.speed + layer.phase) * layer.drift
  const y3 = height * layer.endY + Math.cos(t * layer.speed * 0.88 + layer.phase) * layer.drift
  const cp1x = width * layer.cp1X
  const cp1y = height * layer.cp1Y + Math.sin(t * layer.speed * 1.08 + layer.phase + 1.1) * (layer.drift * 1.15)
  const cp2x = width * layer.cp2X
  const cp2y = height * layer.cp2Y + Math.cos(t * layer.speed * 0.92 + layer.phase + 2.2) * (layer.drift * 1.15)

  const grad = ctx.createLinearGradient(-40, y0, width + 40, y3)
  grad.addColorStop(0, layer.colors[0])
  grad.addColorStop(0.24, layer.colors[1])
  grad.addColorStop(0.52, layer.colors[2])
  grad.addColorStop(0.78, layer.colors[3])
  grad.addColorStop(1, layer.colors[4])

  ctx.save()
  ctx.globalAlpha = intensity
  ctx.strokeStyle = grad
  ctx.lineWidth = layer.width
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-70, y0)
  ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, width + 70, y3)
  ctx.stroke()
  ctx.restore()
}

export function LoginAuroraBackground() {
  const layerRef = useRef<HTMLDivElement | null>(null)
  const bodyCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const crestCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const dotsCanvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const layer = layerRef.current
    const bodyCanvas = bodyCanvasRef.current
    const crestCanvas = crestCanvasRef.current
    const dotsCanvas = dotsCanvasRef.current
    if (!layer || !bodyCanvas || !crestCanvas || !dotsCanvas) return

    const bodyCtx = bodyCanvas.getContext('2d')
    const crestCtx = crestCanvas.getContext('2d')
    const dotsCtx = dotsCanvas.getContext('2d')
    if (!bodyCtx || !crestCtx || !dotsCtx) return

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let particles: BokehParticle[] = []
    let rafId: number | null = null
    let isDark = document.documentElement.classList.contains('dark')
    let startTime = performance.now()

    const resize = () => {
      const rect = layer.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)

      for (const c of [bodyCanvas, crestCanvas, dotsCanvas]) {
        c.width = Math.floor(width * dpr)
        c.height = Math.floor(height * dpr)
      }
      bodyCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      crestCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dotsCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      particles = createParticles(width, height)
    }

    const drawFrame = (nowMs: number) => {
      const t = (nowMs - startTime) * 0.001
      const intensity = isDark ? 1.0 : 0.78

      // 1. Wide velvety silk chiffon wave layers
      bodyCtx.clearRect(0, 0, width, height)
      for (const silk of SILK_BODY_LAYERS) {
        drawRibbon(bodyCtx, silk, width, height, t, intensity)
      }

      // 2. Crisp luminous pink edge crests along the silk folds
      crestCtx.clearRect(0, 0, width, height)
      for (const crest of SILK_CREST_LAYERS) {
        drawRibbon(crestCtx, crest, width, height, t, intensity)
      }

      // 3. Shimmering pink & white-pink bokeh stardust particles
      dotsCtx.clearRect(0, 0, width, height)
      for (const p of particles) {
        if (!reduceMotionQuery.matches) {
          p.x += p.vx
          p.y += p.vy
          const pad = p.radius + 18
          if (p.x < -pad) p.x = width + pad
          if (p.x > width + pad) p.x = -pad
          if (p.y < -pad) p.y = height + pad
          if (p.y > height + pad) p.y = -pad
        }

        const alpha =
          Math.max(
            0.05,
            Math.min(
              1.0,
              p.alphaBase + Math.sin(t * p.pulseSpeed + p.pulseOffset) * p.alphaAmp,
            ),
          ) * intensity

        const glowR =
          p.tier === 'bokeh'
            ? p.radius * 2.1
            : p.tier === 'spark'
              ? p.radius * 3.8
              : p.radius * 2.8

        const radial = dotsCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR)
        radial.addColorStop(0, `rgba(${p.rgb}, ${alpha * (p.tier === 'bokeh' ? 0.65 : 0.9)})`)
        radial.addColorStop(0.42, `rgba(${p.rgb}, ${alpha * 0.36})`)
        radial.addColorStop(1, `rgba(${p.rgb}, 0)`)

        dotsCtx.beginPath()
        dotsCtx.fillStyle = radial
        dotsCtx.arc(p.x, p.y, glowR, 0, Math.PI * 2)
        dotsCtx.fill()

        if (p.tier !== 'bokeh') {
          dotsCtx.beginPath()
          dotsCtx.fillStyle = `rgba(255, 245, 249, ${Math.min(1, alpha * 1.1)})`
          dotsCtx.arc(p.x, p.y, p.radius * 0.72, 0, Math.PI * 2)
          dotsCtx.fill()
        }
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
        ref={bodyCanvasRef}
        className="login-aurora-canvas"
        style={{ filter: 'blur(18px)' }}
      />
      <canvas
        ref={crestCanvasRef}
        className="login-aurora-canvas"
        style={{ filter: 'blur(4px)' }}
      />
      <canvas ref={dotsCanvasRef} className="login-bokeh-canvas" />
    </div>
  )
}
