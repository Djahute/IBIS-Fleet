import { createContext, useContext, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Download, Menu, X } from 'lucide-react'
import { IBIS_WHATSAPP_NUMBER } from '../lib/catalog.js'
import { showFloatingToast } from '../lib/helpers.js'

export const AppShellContext = createContext({
  session: null,
  portalDriver: null,
  isInstalled: false,
  setPortalDriver: () => {},
  installAvailable: false,
  installPromptAvailable: false,
  installApp: async () => {},
  signOutEverywhere: async () => {}
})

const navLinks = [
  { label: 'Home', path: '/' },
  { label: 'Apply to Drive', path: '/apply' },
  { label: 'List Asset', path: '/list-vehicle' },
  { label: 'Driver Portal', path: '/driver-portal' }
]

export function Shell({ title, children, back }) {
  const location = useLocation()
  const { session, portalDriver, isInstalled, installPromptAvailable, installApp, signOutEverywhere } = useContext(AppShellContext)
  const [showInstallHelp, setShowInstallHelp] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isAdminWorkspace = location.pathname === '/admin'
    && session?.user?.app_metadata?.role === 'operations_admin'
    && session.user.email?.toLowerCase() === 'steinmetzdust@gmail.com'
  const isDriverWorkspace = location.pathname === '/driver-portal'
    && (Boolean(portalDriver) || Boolean(session?.user && session.user.app_metadata?.role !== 'operations_admin'))
  const workspaceMode = isAdminWorkspace ? 'admin' : isDriverWorkspace ? 'driver' : null

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    document.title = `${title} | Ibis Mobility & Fleet Services`
  }, [title])

  async function handleSignOut() {
    try {
      await signOutEverywhere()
    } catch (signOutError) {
      showFloatingToast(signOutError instanceof Error ? `Sign out failed: ${signOutError.message}` : 'Sign out failed. Please try again.')
    }
  }

  function navLinkClass(path, mobile = false) {
    const active = location.pathname === path
    const layout = mobile
      ? 'flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-sm font-semibold'
      : 'inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold transition xl:px-3 xl:text-sm'
    return `${layout} ${active ? 'bg-amber-400/10 text-amber-200' : 'text-slate-200 hover:bg-white/5 hover:text-amber-100'}`
  }

  const contactUrl = `https://wa.me/${IBIS_WHATSAPP_NUMBER}?text=${encodeURIComponent('Hello Ibis Mobility & Fleet Services, I would like to contact the Weija-Gbawe Operations Desk.')}`

  function renderInstallAction(idSuffix) {
    const helpId = `install-help-${idSuffix}`
    return <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (installPromptAvailable) {
            setShowInstallHelp(false)
            installApp()
          } else {
            setShowInstallHelp((open) => !open)
          }
        }}
        aria-expanded={showInstallHelp}
        aria-controls={showInstallHelp ? helpId : undefined}
        aria-label="Install App"
        className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-3 py-1.5 text-[10px] font-semibold text-slate-950 transition hover:brightness-110 sm:gap-1.5 sm:px-4 sm:text-xs"
      >
        <Download className="hidden sm:block" size={13} aria-hidden="true" />
        Install App
      </button>
      {showInstallHelp && <span id={helpId} role="status" aria-live="polite" className="absolute right-0 top-full z-[80] mt-2 w-64 rounded-xl border border-amber-400/30 bg-[#080E1E]/95 px-3 py-2.5 text-left text-xs font-medium text-amber-100 shadow-xl backdrop-blur-xl">Tap Browser Menu -&gt; Install App / Add to Home Screen</span>}
    </div>
  }

  function renderBrand(workspace = false) {
    return <div className="flex min-w-0 shrink-0 items-center">
      {back}
      <div className="flex min-w-0 items-center gap-2">
        <img className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11" src="/ibis-emblem-5d.png" alt="" />
        {workspace
          ? <span className="whitespace-nowrap bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-[9px] font-black tracking-[0.06em] text-transparent sm:text-xs">IBIS MOBILITY &amp; FLEET SERVICES</span>
          : <span className="flex min-w-0 flex-col text-left leading-tight">
            <span className="whitespace-nowrap bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-[11px] font-black tracking-[0.12em] text-transparent sm:text-sm">IBIS MOBILITY</span>
            <span className="whitespace-nowrap bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-[9px] font-bold tracking-[0.1em] text-transparent sm:text-[11px]">&amp; FLEET SERVICES</span>
            <span className="mt-0.5 whitespace-nowrap text-[8px] uppercase tracking-[0.16em] text-amber-400/80 sm:text-[9px]">WORK-AND-PAY | ACCRA</span>
          </span>}
      </div>
    </div>
  }

  function renderWorkspaceSignOut() {
    return <button type="button" onClick={handleSignOut} className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/30 bg-amber-400/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:border-amber-300/60 hover:bg-amber-400/10">
      Sign Out
    </button>
  }

  return (
    <div className="app-shell">
      <header className="app-header relative overflow-hidden text-white shadow-lg">
        <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-200" />
        {workspaceMode
          ? <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 sm:px-6 sm:py-3 md:flex-nowrap">
            {renderBrand(true)}
            <div className="order-3 flex basis-full justify-center md:order-none md:basis-auto md:flex-1">
              <span className="inline-flex min-h-8 items-center rounded-lg border border-amber-400/30 bg-[#171306] px-3 py-1 text-[9px] font-bold tracking-[0.12em] text-amber-200 sm:text-[10px]">
                {workspaceMode === 'admin' ? 'OPERATIONS ADMIN CONSOLE' : 'DRIVER FLEET PORTAL'}
              </span>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Link className="whitespace-nowrap px-1 py-2 text-xs font-medium text-slate-300 transition hover:text-amber-200" to="/">Public Site</Link>
              {renderWorkspaceSignOut()}
            </div>
          </div>
          : <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:flex-nowrap lg:gap-4">
            {renderBrand()}
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/30 bg-white/5 text-amber-100 lg:hidden"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-main-navigation"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
            </button>
            <nav className="hidden min-w-0 flex-1 items-center justify-center gap-3 lg:flex xl:gap-6" aria-label="Main navigation">
              {navLinks.map(({ label, path }) => <Link key={path} className={navLinkClass(path)} to={path} aria-current={location.pathname === path ? 'page' : undefined}>{label}</Link>)}
            </nav>
            <div className="hidden shrink-0 items-center gap-4 lg:flex">
              {!isInstalled && renderInstallAction('desktop')}
              <a className="whitespace-nowrap px-1 text-xs font-semibold text-slate-100 transition hover:text-amber-200" href={contactUrl} target="_blank" rel="noreferrer">Contact Us</a>
            </div>
            {mobileMenuOpen && <nav id="mobile-main-navigation" className="basis-full rounded-xl border border-amber-400/20 bg-[#080E1E]/95 p-2 shadow-xl lg:hidden" aria-label="Main navigation">
              <div className="space-y-1">
                {navLinks.map(({ label, path }) => <Link key={path} className={navLinkClass(path, true)} to={path} aria-current={location.pathname === path ? 'page' : undefined}>{label}</Link>)}
              </div>
              <div className={`mt-2 grid ${isInstalled ? 'grid-cols-1' : 'grid-cols-2'} gap-2 border-t border-slate-700 pt-2`}>
                {!isInstalled && renderInstallAction('mobile')}
                <a className="inline-flex min-h-9 items-center justify-center rounded-full border border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-amber-100" href={contactUrl} target="_blank" rel="noreferrer">Contact Us</a>
              </div>
            </nav>}
          </div>}
      </header>
      {children}
      <footer className="concierge-bar fixed inset-x-0 bottom-0 z-[70] border-t border-amber-400/20 bg-[#090d16]/95 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-3 py-2 sm:px-6">
          <div className="flex items-center justify-between gap-2">
          {title === 'Executive Ownership'
            ? <p className="w-full min-w-0 truncate whitespace-nowrap text-center text-[9px] font-semibold text-slate-200 sm:text-[10px]">Operations Desk: +233 59 286 7978 · Corridors: Weija-Mallam-Kasoa N1 | Abbosey Okai | Spintex | Tema · Platform: ibis-fleet.vercel.app</p>
            : <>
              <p className="min-w-0 truncate text-[10px] font-semibold text-slate-200 sm:text-xs">Weija Operations Desk • +233 59 286 7978</p>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <a className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2 py-1.5 text-[9px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20 sm:px-3 sm:text-xs" href={`https://wa.me/${IBIS_WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer">WhatsApp Concierge</a>
                <a className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-1.5 text-[9px] font-semibold text-amber-200 transition hover:bg-amber-500/20 sm:px-3 sm:text-xs" href="tel:+233592867978">Call Desk</a>
              </div>
            </>}
          </div>
          {!workspaceMode && <div className="mt-1 flex justify-end gap-3 text-[9px] text-slate-500">
            <Link className="transition hover:text-amber-200" to="/dealer-view">Dealer View</Link>
            <Link className="transition hover:text-amber-200" to="/admin">Admin</Link>
          </div>}
        </div>
      </footer>
    </div>
  )
}
