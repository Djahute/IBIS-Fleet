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
        <path d="M64 7 112 27v34c0 31-19 50-48 60-29-10-48-29-48-60V27L64 7Z" fill="url(#ibis-gold)" />
        <path d="M64 14 105 31v30c0 27-16 43-41 52-25-9-41-25-41-52V31l41-17Z" fill="#060B19" stroke="#FDE68A" strokeWidth="2" />
        <path d="M64 21 98 35v26c0 22-12 36-34 44-22-8-34-22-34-44V35l34-14Z" fill="url(#ibis-surface)" />
        <path d="M73 37c-10-9-25-4-29 8-3 10 3 18 12 22 8 4 12 9 9 18-3 10-13 17-24 20" fill="none" stroke="#FDE68A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M72 37c7 2 12 7 14 13-7-1-13 1-18 6" fill="none" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" />
        <circle cx="55" cy="45" r="4" fill="#060B19" />
        <path d="M43 47c-7 4-12 10-15 18 9-4 18-5 27-2" fill="#F59E0B" />
        <path d="M41 105c15-1 31-6 44-15" fill="none" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
        <path d="M51 94 35 112M56 96l-9 17M73 91l16 14" fill="none" stroke="#FDE68A" strokeWidth="4" strokeLinecap="round" />
      </svg>
      {!emblemOnly && (
        <span className="whitespace-nowrap text-xl font-black tracking-[0.08em] text-white sm:text-2xl">
          IBIS <span className="bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] bg-clip-text text-transparent">FLEET</span>
        </span>
      )}
    </div>
  )
}
