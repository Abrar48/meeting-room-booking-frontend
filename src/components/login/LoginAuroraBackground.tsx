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
  kind: 'white' | 'pink' | 'orb'
}

const RIBBONS: AuroraRibbon[] = [
  {
    startY: 0.78,
    endY: 0.18,
    amp: 0.3,
    width: 125,
    speed: 0.22,
    phase: 0,
    colors: [
      'rgba(216, 27, 96, 0)',
      'rgba(216, 27, 96, 0.34)',
      'rgba(244, 114, 182, 0.22)',
      'rgba(244, 143, 177, 0)',
    ],
  },
  {
    startY: 0.9,
    endY: 0.28,
    amp: 0.26,
    width: 150,
    speed: 0.16,
    phase: 2.1,
    colors: [
      'rgba(244, 114, 182, 0)',
      'rgba(194, 24, 91, 0.28)',
      'rgba(244, 143, 177, 0.18)',
      'rgba(216, 27, 96, 0)',
    ],
  },
  {
    startY: 0.52,
    endY: 0.08,
    amp: 0.24,
    width: 95,
    speed: 0.19,
    phase: 4.0,
    colors: [
      'rgba(216, 27, 96, 0)',
      'rgba(244, 143, 177, 0.22)',
      'rgba(216, 27, 96, 0.16)',
      'rgba(244, 114, 182, 0)',
    ],
  },
]

function createBokehDots(width: number, height: number): BokehDot[] {
  const count = width < 480 ? 18 : 30
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 3) * 7919
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 3571) * 10000
      return x - Math.floor(x)
    }
    const isOrb = idx % 6 === 0
    const kind: BokehDot['kind'] = isOrb
      ? 'orb'
      : idx % 2 === 0
        ? 'pink'
        : 'white'
    return {
      x: rand(1) * width,
      y: rand(2) * height,
      radius: isOrb ? 10 + rand(3) * 14 : 1.1 + rand(3) * 2.4,
      vx: (rand(4) - 0.5) * (isOrb ? 0.1 : 0.16),
      vy: (rand(5) - 0.5) * (isOrb ? 0.08 : 0.14),
      alphaBase: isOrb ? 0.09 + rand(6) * 0.09 : 0.24 + rand(6) * 0.28,
      alphaAmp: isOrb ? 0.05 : 0.18,
      pulseSpeed: 0.35 + rand(7) * 0.45,
      pulseOffset: rand(8) * Math.PI * 2,
      kind,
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
      const intensity = isDark ? 1.0 : 0.78

      // 1. Wide blurred diagonal S-wave aurora ribbons
      auroraCtx.clearRect(0, 0, width, height)
      for (const r of RIBBONS) {
        const y0 = height * r.startY + Math.sin(t * r.speed + r.phase) * 26
        const y3 = height * r.endY + Math.cos(t * r.speed * 0.85 + r.phase) * 26
        const ampPx = height * r.amp

        const cp1x = width * 0.3
        const cp1y = y0 - ampPx + Math.sin(t * r.speed * 1.1 + r.phase + 1) * 22
        const cp2x = width * 0.68
        const cp2y = y3 + ampPx + Math.cos(t * r.speed * 0.9 + r.phase + 2) * 22

        const grad = auroraCtx.createLinearGradient(-40, y0, width + 40, y3)
        grad.addColorStop(0, r.colors[0])
        grad.addColorStop(0.32, r.colors[1])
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

      // 2. Crisp pinpoints & soft bokeh orbs
      bokehCtx.clearRect(0, 0, width, height)
      for (const dot of dots) {
        if (!reduceMotionQuery.matches) {
          dot.x += dot.vx
          dot.y += dot.vy
          const pad = dot.radius + 16
          if (dot.x < -pad) dot.x = width + pad
          if (dot.x > width + pad) dot.x = -pad
          if (dot.y < -pad) dot.y = height + pad
          if (dot.y > height + pad) dot.y = -pad
        }

        const alpha =
          Math.max(
            0.03,
            Math.min(
              0.9,
              dot.alphaBase + Math.sin(t * dot.pulseSpeed + dot.pulseOffset) * dot.alphaAmp,
            ),
          ) * intensity

        const rgb =
          dot.kind === 'white'
            ? '255, 255, 255'
            : dot.kind === 'orb'
              ? '216, 27, 96'
              : '244, 143, 177'

        const glowR = dot.kind === 'orb' ? dot.radius * 2.2 : dot.radius * 4
        const radial = bokehCtx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, glowR)
        radial.addColorStop(0, `rgba(${rgb}, ${alpha})`)
        radial.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.4})`)
        radial.addColorStop(1, `rgba(${rgb}, 0)`)

        bokehCtx.beginPath()
        bokehCtx.fillStyle = radial
        bokehCtx.arc(dot.x, dot.y, glowR, 0, Math.PI * 2)
        bokehCtx.fill()

        if (dot.kind !== 'orb') {
          bokehCtx.beginPath()
          bokehCtx.fillStyle = `rgba(${rgb}, ${Math.min(1, alpha * 1.3)})`
          bokehCtx.arc(dot.x, dot.y, dot.radius * 0.72, 0, Math.PI * 2)
          bokehCtx.fill()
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
      <canvas ref={auroraRef} className="login-aurora-canvas" />
      <canvas ref={bokehRef} className="login-bokeh-canvas" />
    </div>
  )
}
