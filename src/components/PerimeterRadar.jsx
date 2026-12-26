

export function PerimeterRadar({ checkpoint, bearing }) {
  const radius = checkpoint ? Math.min(43, checkpoint.distanceMeters / 400 * 43) : 0
  const radians = (bearing || 0) * Math.PI / 180
  const contactStyle = checkpoint && checkpoint.distanceMeters > 1 && bearing != null
    ? { left: `${50 + Math.sin(radians) * radius}%`, top: `${50 - Math.cos(radians) * radius}%` }
    : undefined

  return <div className="relative mx-auto aspect-square w-full max-w-[390px] overflow-hidden rounded-full border border-amber-400/35 bg-[#090d16] shadow-[inset_0_0_40px_rgba(217,119,6,0.2),0_0_24px_rgba(245,158,11,0.12)]" style={{ transform: 'perspective(900px) rotateX(18deg)' }} role="img" aria-label="Live 400 meter GPS perimeter radar">
    <span className="absolute inset-[3%] rounded-full" style={{ background: 'conic-gradient(from 0deg, transparent 0deg 305deg, rgba(251,191,36,0.42) 340deg, transparent 360deg)', animation: 'radar-sweep 7s linear infinite' }} aria-hidden="true" />
    <span className="absolute inset-[6%] rounded-full border border-amber-400/20" aria-hidden="true" />
    <span className="absolute left-1/2 top-1/2 h-[88%] w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-400/35" aria-hidden="true" />
    <span className="absolute left-1/2 top-1/2 h-[55%] w-[55%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-400/35" aria-hidden="true" />
    <span className="absolute left-1/2 top-1/2 h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-400/35" aria-hidden="true" />
    <span className="absolute left-[6%] top-1/2 h-px w-[88%] bg-amber-400/20" aria-hidden="true" />
    <span className="absolute left-1/2 top-[6%] h-[88%] w-px bg-amber-400/20" aria-hidden="true" />
    <span className="absolute left-1/2 top-[4%] -translate-x-1/2 text-[10px] font-black text-amber-200">N</span>
    <span className="absolute left-[96%] top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-amber-200">E</span>
    <span className="absolute left-1/2 top-[96%] -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-amber-200">S</span>
    <span className="absolute left-[4%] top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-black text-amber-200">W</span>
    <span className="absolute right-[24%] top-[9%] text-[9px] font-black text-amber-200/90">400m</span>
    <span className="absolute right-[30%] top-[25%] text-[9px] font-black text-amber-200/90">250m</span>
    <span className="absolute right-[36%] top-[41%] text-[9px] font-black text-amber-200/90">100m</span>
    <span className="absolute left-1/2 top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-100 bg-amber-400 shadow-[0_0_16px_#fbbf24]" aria-hidden="true" />
    {contactStyle && <span className="absolute z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-100 bg-amber-500 shadow-[0_0_14px_#fbbf24]" style={contactStyle} aria-hidden="true" />}
  </div>
}
