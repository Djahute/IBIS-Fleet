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
        className={`ibis-logo-frame ibis-logo-reveal ${frameSize} ring-1 ring-amber-400/35 shadow-[0_0_28px_rgba(245,158,11,0.22)]`}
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
          className="h-full w-full rounded-full object-cover"
          src="/ibis-emblem-3d.jpg.jpg"
          alt="Ibis Mobility & Fleet Services Sacred Ibis emblem"
          draggable="false"
        />
      </div>
      {!emblemOnly && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="whitespace-nowrap text-[15px] font-black tracking-[0.08em] text-white sm:text-lg">IBIS MOBILITY</span>
          <span className="mt-1 whitespace-nowrap text-[9px] font-bold tracking-[0.18em] text-amber-300 sm:text-[10px]">&amp; FLEET SERVICES</span>
        </span>
      )}
    </div>
  )
}
