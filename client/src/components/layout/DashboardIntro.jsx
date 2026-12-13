import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import '../../styles/dashboard-intro.css'

// Opening animation of the dashboard (plays once, right after login):
//   1. the BDRS logo pops in at the center of a dark screen
//   2. the logo shrinks and flies to its spot in the sidebar
//   3. a circle grows from that spot and opens the dashboard
//   4. the sidebar and the cards rise in one by one (CSS, see dashboard-intro.css)
// Click anywhere to skip it.
const FLY_AT = 1100        // ms the logo stays at the center
const REVEAL_AFTER = 450   // ms after the flight starts, the circle starts to grow
const REVEAL_MS = 900      // how long the circle takes to cover the screen

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

export default function DashboardIntro({ logoSrc, title, subtitle, targetRef, onReveal, onDone }) {
  const [phase, setPhase] = useState('center') // center -> fly -> reveal
  const [geo, setGeo] = useState(null)
  const bgRef = useRef(null)
  const raf = useRef(0)
  const timers = useRef([])
  const calls = useRef({ onReveal, onDone })
  calls.current = { onReveal, onDone }

  // Measure where the logo has to land (the real logo in the sidebar).
  useLayoutEffect(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const size = Math.min(150, Math.max(96, Math.min(vw, vh) * 0.28))
    let r = targetRef.current?.getBoundingClientRect()
    const visible = !!r && r.width > 0 && r.right > 0 && r.left < vw
    // On phones the sidebar is hidden, so the logo lands in the top-left corner and fades out.
    if (!visible) r = { left: 14, top: 12, width: 32, height: 32 }
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const startY = vh * 0.45
    setGeo({
      left: r.left, top: r.top, w: r.width, h: r.height, cx, cy, vw, vh,
      dx: vw / 2 - cx, dy: startY - cy, k: size / r.width, size, startY, fades: !visible,
    })
  }, [targetRef])

  useEffect(() => {
    if (!geo) return undefined
    const maxR = Math.hypot(Math.max(geo.cx, geo.vw - geo.cx), Math.max(geo.cy, geo.vh - geo.cy)) + 24

    const startReveal = () => {
      setPhase('reveal')
      calls.current.onReveal()
      const t0 = performance.now()
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / REVEAL_MS)
        bgRef.current?.style.setProperty('--r', `${ease(p) * maxR}px`)
        if (p < 1) raf.current = requestAnimationFrame(tick)
        else calls.current.onDone()
      }
      raf.current = requestAnimationFrame(tick)
    }

    timers.current = [
      setTimeout(() => setPhase('fly'), FLY_AT),
      setTimeout(startReveal, FLY_AT + REVEAL_AFTER),
    ]
    return () => {
      timers.current.forEach(clearTimeout)
      cancelAnimationFrame(raf.current)
    }
  }, [geo])

  const skip = () => {
    timers.current.forEach(clearTimeout)
    cancelAnimationFrame(raf.current)
    calls.current.onReveal()
    calls.current.onDone()
  }

  if (!geo) return null

  const logoStyle = {
    left: geo.left, top: geo.top, width: geo.w, height: geo.h,
    transform: phase === 'center'
      ? `translate(${geo.dx}px, ${geo.dy}px) scale(${geo.k})`
      : 'translate(0, 0) scale(1)',
  }

  return (
    <div
      className="di-root"
      data-phase={phase}
      style={{ '--cx': `${geo.cx}px`, '--cy': `${geo.cy}px`, '--y0': `${geo.startY}px` }}
      onClick={skip}
      role="presentation"
    >
      <div className="di-bg" ref={bgRef} />
      <div className="di-glow" />
      <div className="di-caption" style={{ top: geo.startY + geo.size / 2 + 22 }}>
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      <div className={`di-logo${geo.fades ? ' di-logo--fades' : ''}`} style={logoStyle}>
        <img src={logoSrc} alt="" />
      </div>
    </div>
  )
}