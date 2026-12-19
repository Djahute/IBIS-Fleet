export default function IbisLogo({ className = '', emblemOnly = false }) {
  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${className}`}>
      <svg
        className={emblemOnly ? 'h-full w-full' : 'h-12 w-12 shrink-0 sm:h-14 sm:w-14'}
        viewBox="0 0 128 128"
        role="img"
        aria-label="IBIS Fleet shield emblem"
      >
        <defs>
          <linearGradient id="ibis-gold" x1="18" y1="12" x2="110" y2="116" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FDE68A" />
            <stop offset="0.48" stopColor="#F59E0B" />
            <stop offset="1" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id="ibis-surface" x1="64" y1="18" x2="64" y2="112" gradientUnits="userSpaceOnUse">
            <stop stopColor="#111C32" />
            <stop offset="1" stopColor="#060B19" />
          </linearGradient>
        </defs>
        <circle cx="64" cy="64" r="58" fill="url(#ibis-gold)" />
        <circle cx="64" cy="64" r="51" fill="#060B19" stroke="#FDE68A" strokeWidth="3" />
        <circle cx="64" cy="64" r="45" fill="url(#ibis-surface)" stroke="#F59E0B" strokeWidth="2" />
        {/* Sacred Ibis profile: elongated neck, downward beak, spread wing, and standing legs */}
        <path d="M82 25c-9 0-17 5-21 12-5 9-3 18 4 24 7 6 11 14 8 24-3 11-15 19-28 23" fill="none" stroke="#FDE68A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M82 25c7 1 14 5 18 11-8 0-14 3-19 8" fill="none" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="73" cy="30" r="3.5" fill="#060B19" />
        <path d="M81 78c13 4 22 12 29 24-15-2-28-8-38-17" fill="#F59E0B" stroke="#FDE68A" strokeWidth="4" strokeLinejoin="round" />
        <path d="M67 96c-2 8-2 13 1 20M57 99c-5 6-6 12-5 19M68 116h11M52 118h10" fill="none" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" />
      </svg>
      {!emblemOnly && (
        <span className="whitespace-nowrap text-xl font-black tracking-[0.08em] text-white sm:text-2xl">
          IBIS <span className="bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] bg-clip-text text-transparent">FLEET</span>
        </span>
      )}
    </div>
  )
}
