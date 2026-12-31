import { useEffect, useRef } from 'react'

interface FloatingDot {
  x: number
  y: number
  radius: number
  vx: number
  vy: number
  alphaBase: number
  alphaAmp: number
  pulseSpeed: number
  pulseOffset: number
  color: 'pink' | 'magenta' | 'white'
}

interface SilkWave {
  baseYRatio: number
  amplitude: number
  frequency: number
  speed: number
  phaseOffset: number
  lineWidth: number
  opacity: number
  colorStops: [string, string, string]
}

const SILK_WAVES: SilkWave[] = [
  {
    baseYRatio: 0.24,
    amplitude: 34,
    frequency: 0.00145,
    speed: 0.22,
    phaseOffset: 0,
    lineWidth: 2.2,
    opacity: 0.28,
    colorStops: ['rgba(216, 27, 96, 0)', 'rgba(244, 114, 182, 0.9)', 'rgba(216, 27, 96, 0)'],
  },
  {
    baseYRatio: 0.34,
    amplitude: 42,
    frequency: 0.00115,
    speed: 0.16,
    phaseOffset: 1.7,
    lineWidth: 1.6,
    opacity: 0.22,
    colorStops: ['rgba(244, 143, 177, 0)', 'rgba(216, 27, 96, 0.85)', 'rgba(244, 143, 177, 0)'],
  },
  {
    baseYRatio: 0.56,
    amplitude: 38,
    frequency: 0.0013,
    speed: 0.19,
    phaseOffset: 3.1,
    lineWidth: 2.0,
    opacity: 0.24,
    colorStops: ['rgba(216, 27, 96, 0)', 'rgba(244, 143, 177, 0.88)', 'rgba(216, 27, 96, 0)'],
  },
  {
    baseYRatio: 0.72,
    amplitude: 48,
    frequency: 0.00105,
    speed: 0.14,
    phaseOffset: 4.6,
    lineWidth: 1.5,
    opacity: 0.2,
    colorStops: ['rgba(244, 114, 182, 0)', 'rgba(244, 114, 182, 0.78)', 'rgba(244, 114, 182, 0)'],
  },
  {
    baseYRatio: 0.84,
    amplitude: 30,
    frequency: 0.0016,
    speed: 0.2,
    phaseOffset: 2.4,
    lineWidth: 1.2,
    opacity: 0.18,
    colorStops: ['rgba(216, 27, 96, 0)', 'rgba(244, 143, 177, 0.75)', 'rgba(216, 27, 96, 0)'],
  },
]

function createDots(width: number, height: number, count: number): FloatingDot[] {
  const palette: FloatingDot['color'][] = ['pink', 'magenta', 'white']
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 1) * 9301
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 49297) * 10000
      return x - Math.floor(x)
    }
    return {
      x: rand(1) * width,
      y: rand(2) * height,
      radius: 1.2 + rand(3) * 2.8,
      vx: (rand(4) - 0.5) * 0.16,
      vy: (rand(5) - 0.5) * 0.14,
      alphaBase: 0.18 + rand(6) * 0.28,
      alphaAmp: 0.12 + rand(7) * 0.2,
      pulseSpeed: 0.35 + rand(8) * 0.45,
      pulseOffset: rand(9) * Math.PI * 2,
      color: palette[idx % palette.length],
    }
  })
}

export function AmbientBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let rafId: number | null = null
    let dots: FloatingDot[] = []
    let isDark = document.documentElement.classList.contains('dark')
    let startTime = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dots = createDots(width, height, width < 640 ? 24 : 40)
    }

    const drawFrame = (timeMs: number) => {
      const t = (timeMs - startTime) * 0.001
      const modeScale = isDark ? 1.0 : 0.72
      ctx.clearRect(0, 0, width, height)

      // 1. Flowing horizontal silk waves
      for (const wave of SILK_WAVES) {
        const baseY = height * wave.baseYRatio
        const gradient = ctx.createLinearGradient(0, 0, width, 0)
        gradient.addColorStop(0, wave.colorStops[0])
        gradient.addColorStop(0.5, wave.colorStops[1])
        gradient.addColorStop(1, wave.colorStops[2])

        ctx.save()
        ctx.beginPath()
        ctx.globalAlpha = wave.opacity * modeScale
        ctx.strokeStyle = gradient
        ctx.lineWidth = wave.lineWidth
        ctx.shadowColor = 'rgba(244, 114, 182, 0.55)'
        ctx.shadowBlur = isDark ? 14 : 8

        const step = 20
        for (let x = 0; x <= width + step; x += step) {
          const y =
            baseY +
            Math.sin(x * wave.frequency + t * wave.speed + wave.phaseOffset) *
              wave.amplitude +
            Math.cos(x * wave.frequency * 0.55 - t * wave.speed * 0.7 + wave.phaseOffset) *
              (wave.amplitude * 0.42)
          if (x === 0) {
            ctx.moveTo(x, y)
          } else {
            ctx.lineTo(x, y)
          }
        }
        ctx.stroke()

        // Soft ultra-thin secondary silk ribbon shimmer
        ctx.globalAlpha = wave.opacity * 0.35 * modeScale
        ctx.lineWidth = wave.lineWidth * 3.4
        ctx.stroke()
        ctx.restore()
      }

      // 2. Floating antigravity glowing dots
      for (const dot of dots) {
        if (!reduceMotionQuery.matches) {
          dot.x += dot.vx
          dot.y += dot.vy
          if (dot.x < -12) dot.x = width + 12
          if (dot.x > width + 12) dot.x = -12
          if (dot.y < -12) dot.y = height + 12
          if (dot.y > height + 12) dot.y = -12
        }

        const pulse =
          dot.alphaBase +
          Math.sin(t * dot.pulseSpeed + dot.pulseOffset) * dot.alphaAmp
        const alpha = Math.max(0.05, Math.min(0.85, pulse)) * modeScale

        const rgb =
          dot.color === 'magenta'
            ? '216, 27, 96'
            : dot.color === 'pink'
              ? '244, 143, 177'
              : '255, 255, 255'

        const glowRadius = dot.radius * 4.2
        const radial = ctx.createRadialGradient(
          dot.x,
          dot.y,
          0,
          dot.x,
          dot.y,
          glowRadius,
        )
        radial.addColorStop(0, `rgba(${rgb}, ${alpha})`)
        radial.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.45})`)
        radial.addColorStop(1, `rgba(${rgb}, 0)`)

        ctx.beginPath()
        ctx.fillStyle = radial
        ctx.arc(dot.x, dot.y, glowRadius, 0, Math.PI * 2)
        ctx.fill()

        ctx.beginPath()
        ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, alpha * 1.25)})`
        ctx.arc(dot.x, dot.y, dot.radius * 0.8, 0, Math.PI * 2)
        ctx.fill()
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

    const observer = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark')
      if (reduceMotionQuery.matches) {
        drawFrame(performance.now())
      }
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    resize()
    syncMotion()
    window.addEventListener('resize', resize, { passive: true })
    reduceMotionQuery.addEventListener('change', syncMotion)

    return () => {
      stopLoop()
      observer.disconnect()
      window.removeEventListener('resize', resize)
      reduceMotionQuery.removeEventListener('change', syncMotion)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="landing-ambient-canvas"
      aria-hidden="true"
    />
  )
}
