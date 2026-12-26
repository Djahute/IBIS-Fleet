

export function BootSplash({ crestLoaded, onCrestLoad, isFadingOut }) {
  return (
    <div
      role="status"
      aria-label="Loading Ibis Mobility & Fleet Services"
      className="fixed inset-0 z-[200] flex min-h-screen items-center justify-center overflow-hidden px-6 text-center text-white"
      style={{
        opacity: isFadingOut ? 0 : 1,
        pointerEvents: isFadingOut ? 'none' : 'auto',
        transition: 'opacity 250ms ease',
        backgroundColor: '#060911',
        backgroundImage: 'radial-gradient(ellipse at 50% 43%, rgba(190, 145, 61, 0.16), transparent 34%), radial-gradient(ellipse at 50% 50%, #111827 0%, #060911 72%)'
      }}
    >
      <div className="flex w-full max-w-md flex-col items-center">
        <div className="relative aspect-square w-[min(68vw,34vh,280px)]">
          <div className="absolute inset-[12%] rounded-full bg-amber-300/20 blur-3xl" />
          <img
            src="/ibis-emblem-5d.png"
            alt=""
            loading="eager"
            decoding="sync"
            onLoad={onCrestLoad}
            onError={onCrestLoad}
            className={`relative h-full w-full object-contain ${crestLoaded ? 'ibis-logo-reveal' : 'opacity-0'}`}
          />
        </div>
        <h1 className="mt-2 text-xl font-medium uppercase leading-tight tracking-[0.16em] text-slate-100 sm:text-2xl">
          Ibis Mobility &amp; Fleet Services
        </h1>
        <p className="mt-3 text-xs font-medium uppercase tracking-[0.14em] text-amber-200/80 sm:text-sm">
          Greater Accra <span aria-hidden="true">•</span> Work-and-Pay
        </p>
      </div>
      <div className="absolute bottom-[8%] left-1/2 w-[min(72vw,340px)] -translate-x-1/2">
        <div
          role="progressbar"
          aria-label="Loading"
          className="h-1 overflow-hidden rounded-full bg-amber-100/15"
        >
          <div className="ibis-boot-progress h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-200 to-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)]" />
        </div>
      </div>
    </div>
  )
}
