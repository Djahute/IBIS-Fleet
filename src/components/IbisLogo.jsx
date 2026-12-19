import { useRef, useState } from 'react'

export default function IbisLogo({ className = '', emblemOnly = false }) {
  const frameRef = useRef(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0, px: 50, py: 50 })

  function handlePointerMove(event) {
    const frame = frameRef.current
    if (!frame) return
    const bounds = frame.getBoundingClientRect()
    const px = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100))
    const py = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100))
    setTilt({
      x: ((py - 50) / 50) * -7,
      y: ((px - 50) / 50) * 7,
      px,
      py,
    })
  }

  function resetTilt() {
    setTilt({ x: 0, y: 0, px: 50, py: 50 })
  }

  const frameSize = emblemOnly ? 'h-full w-full' : 'h-10 w-10 shrink-0'

  return (
    <div className={`ibis-logo flex min-w-0 items-center gap-2.5 ${className}`}>
      <div
        ref={frameRef}
        className={`ibis-logo-frame ibis-logo-reveal ${frameSize}`}
        style={{
          '--ibis-rotate-x': `${tilt.x}deg`,
          '--ibis-rotate-y': `${tilt.y}deg`,
          '--ibis-specular-x': `${tilt.px}%`,
          '--ibis-specular-y': `${tilt.py}%`,
        }}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        onPointerCancel={resetTilt}
      >
        <img
          className="h-full w-full object-contain"
          src="/ibis-logo.jpg"
          alt="Ibis Mobility & Fleet Services Sacred Ibis emblem"
          draggable="false"
        />
      </div>
      {!emblemOnly && (
        <span className="whitespace-nowrap text-xl font-black tracking-[0.08em] text-white sm:text-2xl">
          IBIS <span className="bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] bg-clip-text text-transparent">FLEET</span>
        </span>
      )}
    </div>
  )
}
