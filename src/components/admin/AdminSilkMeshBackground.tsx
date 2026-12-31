import { useEffect, useRef } from 'react'

interface MeshStrand {
  yOffset: number
  amp: number
  freq: number
  speed: number
  phase: number
  width: number
  alpha: number
  rgb: string
}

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
  rgb: string
}

// Layered fine silky weave strands matching the reference video's woven magenta mesh wave
const MESH_STRANDS: MeshStrand[] = Array.from({ length: 11 }, (_, idx) => {
  const ratio = idx / 10
  return {
    yOffset: (ratio - 0.5) * 95,
    amp: 58 + Math.sin(ratio * Math.PI) * 34,
    freq: 0.0018 + (idx % 3) * 0.00028,
    speed: 0.42 + (idx % 4) * 0.07,
    phase: idx * 0.42,
    width: idx === 5 ? 2.2 : idx % 3 === 0 ? 1.5 : 1.0,
    alpha: idx === 5 ? 0.52 : 0.22 + Math.sin(ratio * Math.PI) * 0.2,
    rgb:
      idx % 3 === 0
        ? '255, 77, 141' // #FF4D8D
        : idx % 2 === 0
          ? '244, 143, 177' // #F48FB1
          : '233, 30, 99', // #E91E63
  }
})

const DOT_PALETTE = [
  '255, 128, 171', // #FF80AB
  '244, 114, 182', // #F472B6
  '255, 228, 239', // #FFE4EF
  '255, 255, 255', // #FFFFFF
  '233, 30, 99', // #E91E63
]

const LIGHT_STRAND_PALETTE = [
  '216, 27, 96', // #D81B60
  '194, 24, 91', // #C2185B
  '233, 30, 99', // #E91E63
]

const LIGHT_DOT_PALETTE = [
  '216, 27, 96', // #D81B60
  '233, 30, 99', // #E91E63
  '244, 114, 182', // #F472B6
  '194, 24, 91', // #C2185B
  '240, 98, 146', // #F06292
]

function createDots(width: number, height: number): FloatingDot[] {
  const count = width < 700 ? 28 : 52
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx + 17) * 7919
    const rand = (offset: number) => {
      const x = Math.sin(seed + offset * 3571) * 10000
      return x - Math.floor(x)
    }
    const isOrb = idx % 7 === 0
    return {
      x: rand(1) * width,
      y: rand(2) * height,
      radius: isOrb ? 4.5 + rand(3) * 5.0 : 1.1 + rand(3) * 1.9,
      vx: (rand(4) - 0.5) * (isOrb ? 0.2 : 0.34),
      vy: (rand(5) - 0.5) * (isOrb ? 0.16 : 0.28),
      alphaBase: isOrb ? 0.16 + rand(6) * 0.12 : 0.35 + rand(6) * 0.28,
      alphaAmp: isOrb ? 0.08 : 0.2,
      pulseSpeed: 0.7 + rand(7) * 1.0,
      pulseOffset: rand(8) * Math.PI * 2,
      rgb: DOT_PALETTE[idx % DOT_PALETTE.length],
    }
  })
}

export function AdminSilkMeshBackground() {
  const glowRef = useRef<HTMLCanvasElement | null>(null)
  const meshRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const glowCanvas = glowRef.current
    const meshCanvas = meshRef.current
    if (!glowCanvas || !meshCanvas) return
    const glowCtx = glowCanvas.getContext('2d')
    const meshCtx = meshCanvas.getContext('2d')
    if (!glowCtx || !meshCtx) return

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let dots: FloatingDot[] = []
    let rafId: number | null = null
    let isDark = document.documentElement.classList.contains('dark')
    let startTime = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, window.innerWidth)
      height = Math.max(1, window.innerHeight)

      for (const c of [glowCanvas, meshCanvas]) {
        c.width = Math.floor(width * dpr)
        c.height = Math.floor(height * dpr)
        c.style.width = `${width}px`
        c.style.height = `${height}px`
      }
      glowCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      meshCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dots = createDots(width, height)
    }

    const drawFrame = (nowMs: number) => {
      const t = (nowMs - startTime) * 0.001
      const intensity = isDark ? 0.92 : 0.54
      const centerBaseY = height * 0.42

      // 1. Wide velvety magenta glow ribbon underneath the mesh
      glowCtx.clearRect(0, 0, width, height)
      const g = glowCtx.createLinearGradient(0, centerBaseY, width, centerBaseY)
      if (isDark) {
        g.addColorStop(0, 'rgba(136, 19, 55, 0)')
        g.addColorStop(0.28, 'rgba(136, 19, 55, 0.36)')
        g.addColorStop(0.55, 'rgba(216, 27, 96, 0.42)')
        g.addColorStop(0.82, 'rgba(255, 77, 141, 0.28)')
        g.addColorStop(1, 'rgba(136, 19, 55, 0)')
      } else {
        g.addColorStop(0, 'rgba(244, 114, 182, 0)')
        g.addColorStop(0.28, 'rgba(244, 114, 182, 0.14)')
        g.addColorStop(0.55, 'rgba(233, 30, 99, 0.16)')
        g.addColorStop(0.82, 'rgba(244, 143, 177, 0.12)')
        g.addColorStop(1, 'rgba(244, 114, 182, 0)')
      }

      glowCtx.save()
      glowCtx.globalAlpha = intensity
      glowCtx.strokeStyle = g
      glowCtx.lineWidth = isDark ? 140 : 165
      glowCtx.lineCap = 'round'
      glowCtx.beginPath()
      const step = 28
      for (let x = -40; x <= width + 40; x += step) {
        const y =
          centerBaseY +
          Math.sin(x * 0.0017 + t * 0.44) * 68 +
          Math.cos(x * 0.0011 - t * 0.32) * 34
        if (x === -40) glowCtx.moveTo(x, y)
        else glowCtx.lineTo(x, y)
      }
      glowCtx.stroke()
      glowCtx.restore()

      // 2. Crisp flowing criss-crossing silk weave mesh + bokeh particles
      meshCtx.clearRect(0, 0, width, height)
      for (let i = 0; i < MESH_STRANDS.length; i += 1) {
        const s = MESH_STRANDS[i]
        const rgb = isDark ? s.rgb : LIGHT_STRAND_PALETTE[i % LIGHT_STRAND_PALETTE.length]
        const strandAlpha = isDark ? s.alpha : s.alpha * 0.72
        const lineGrad = meshCtx.createLinearGradient(0, 0, width, 0)
        lineGrad.addColorStop(0, `rgba(${rgb}, 0)`)
        lineGrad.addColorStop(0.22, `rgba(${rgb}, ${strandAlpha * intensity})`)
        lineGrad.addColorStop(0.55, `rgba(${rgb}, ${Math.min(1, strandAlpha * 1.15) * intensity})`)
        lineGrad.addColorStop(0.86, `rgba(${rgb}, ${strandAlpha * 0.8 * intensity})`)
        lineGrad.addColorStop(1, `rgba(${rgb}, 0)`)

        meshCtx.beginPath()
        meshCtx.strokeStyle = lineGrad
        meshCtx.lineWidth = s.width
        for (let x = -20; x <= width + 20; x += 22) {
          const wave1 = Math.sin(x * s.freq + t * s.speed + s.phase) * s.amp
          const wave2 = Math.cos(x * s.freq * 0.68 - t * s.speed * 0.72 + s.phase * 1.3) * (s.amp * 0.5)
          const y = centerBaseY + s.yOffset + wave1 + wave2
          if (x === -20) meshCtx.moveTo(x, y)
          else meshCtx.lineTo(x, y)
        }
        meshCtx.stroke()
      }

      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i]
        if (!reduceMotionQuery.matches) {
          d.x += d.vx
          d.y += d.vy
          const pad = d.radius + 16
          if (d.x < -pad) d.x = width + pad
          if (d.x > width + pad) d.x = -pad
          if (d.y < -pad) d.y = height + pad
          if (d.y > height + pad) d.y = -pad
        }

        const dotRgb = isDark ? d.rgb : LIGHT_DOT_PALETTE[i % LIGHT_DOT_PALETTE.length]
        const alpha =
          Math.max(
            0.04,
            Math.min(
              isDark ? 0.92 : 0.62,
              d.alphaBase + Math.sin(t * d.pulseSpeed + d.pulseOffset) * d.alphaAmp,
            ),
          ) * (isDark ? intensity : 0.55)

        const glowR = d.radius * (isDark ? 3.0 : 3.2)
        const radial = meshCtx.createRadialGradient(d.x, d.y, 0, d.x, d.y, glowR)
        radial.addColorStop(0, `rgba(${dotRgb}, ${alpha})`)
        radial.addColorStop(0.45, `rgba(${dotRgb}, ${alpha * 0.35})`)
        radial.addColorStop(1, `rgba(${dotRgb}, 0)`)

        meshCtx.beginPath()
        meshCtx.fillStyle = radial
        meshCtx.arc(d.x, d.y, glowR, 0, Math.PI * 2)
        meshCtx.fill()

        meshCtx.beginPath()
        meshCtx.fillStyle = isDark
          ? `rgba(255, 244, 248, ${Math.min(1, alpha * 1.05)})`
          : `rgba(${dotRgb}, ${Math.min(0.85, alpha * 1.25)})`
        meshCtx.arc(d.x, d.y, d.radius * 0.65, 0, Math.PI * 2)
        meshCtx.fill()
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
      if (reduceMotionQuery.matches) drawFrame(startTime)
      else rafId = window.requestAnimationFrame(tick)
    }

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
    window.addEventListener('resize', resize, { passive: true })
    reduceMotionQuery.addEventListener('change', syncMotion)

    return () => {
      stopLoop()
      themeObserver.disconnect()
      window.removeEventListener('resize', resize)
      reduceMotionQuery.removeEventListener('change', syncMotion)
    }
  }, [])

  return (
    <div className="admin-silk-layer" aria-hidden="true">
      <canvas
        ref={glowRef}
        className="admin-silk-canvas"
        style={{ filter: 'blur(26px)' }}
      />
      <canvas ref={meshRef} className="admin-silk-mesh-canvas" />
    </div>
  )
}
