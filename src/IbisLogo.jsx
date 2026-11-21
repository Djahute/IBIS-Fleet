export default function IbisLogo({ className = '' }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`}>
      <img
        className="h-12 w-12 shrink-0 rounded-full border border-amber-500/50 object-cover shadow-md sm:h-14 sm:w-14"
        src="/ibis-logo.png"
        alt="IBIS Fleet emblem"
      />
      <span className="whitespace-nowrap text-xl font-extrabold tracking-[0.12em] text-white sm:text-2xl">
        IBIS <span className="text-amber-400">FLEET</span>
      </span>
    </div>
  )
}
