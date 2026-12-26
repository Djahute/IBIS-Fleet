import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, ChevronRight, LockKeyhole, ShieldCheck } from 'lucide-react'
import { supabase, supabaseSetupMessage } from '../lib/supabase.js'
import { AgreementModal, DealerPortrait } from '../components/DealerComponents.jsx'
import { Field, Notice, VehicleSpecStrip } from '../components/CommonUI.jsx'
import { FleetVehicleVisual } from '../components/FleetVehicleVisual.jsx'
import { Shell } from '../components/Shell.jsx'
import { buttonClass, inputClass, secondaryButtonClass } from '../lib/constants.js'
import { vehicleSummary } from '../lib/helpers.js'

export function DealerPage() {
  const navigate = useNavigate()
  const [unlocked, setUnlocked] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [drivers, setDrivers] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [assignmentSelections, setAssignmentSelections] = useState({})
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return
      if (!unlocked) {
        setPin('')
        setError('')
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [unlocked])

  async function verifyPin(candidate) {
    if (!supabase) throw new Error(supabaseSetupMessage)
    const { data, error: verifyError } = await supabase.rpc('verify_dealer_showcase_pin', { p_pin: candidate })
    if (verifyError) throw verifyError
    if (!data?.ok) throw new Error(data?.error || 'Dealer Showcase verification failed.')
    const { data: inventory, error: inventoryError } = await supabase
      .from('available_vehicles')
      .select('id, car_model, car_year, transmission, initial_deposit, driver_weekly_rate, driver_monthly_rate, contract_duration_months, photo_url, vehicle_category, condition, specs_summary, approval_status, owner_type')
      .order('car_model', { ascending: true })
    if (inventoryError) throw new Error(`Approved fleet inventory could not be loaded: ${inventoryError.message}`)
    return {
      drivers: Array.isArray(data?.drivers)
        ? data.drivers.map((driver) => ({
          ...driver,
          display_name: driver?.display_name || 'Verified Driver',
          assigned_vehicle: driver?.assigned_vehicle || 'Any Available Fleet Vehicle',
          vehicle_category: driver?.vehicle_category || 'Compact Car',
          vehicle_condition: driver?.vehicle_condition
        }))
        : [],
      vehicles: Array.isArray(inventory) ? inventory : []
    }
  }

  async function unlock(event) {
    event.preventDefault()
    if (!/^\d{4}$/.test(pin)) { setError('Enter the 4-digit Dealer Showcase PIN.'); return }
    setLoading(true)
    setError('')
    try {
      const showcase = await verifyPin(pin)
      setDrivers(showcase.drivers)
      setVehicles(showcase.vehicles)
      setUnlocked(true)
      setPin('')
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'Dealer Showcase verification failed.')
    } finally {
      setLoading(false)
    }
  }

  function startPlacementAgreement(driver, vehicle) {
    setSelected(vehicle ? {
      ...driver,
      assigned_vehicle: vehicleSummary(vehicle),
      weekly_rate: vehicle.driver_weekly_rate,
      monthly_rate: vehicle.driver_monthly_rate,
      initial_deposit: vehicle.initial_deposit,
      contract_duration_months: vehicle.contract_duration_months,
      vehicle_condition: vehicle.condition,
      agreement_vehicle_id: vehicle.id
    } : driver)
  }

  if (!unlocked) return (
    <Shell title="Asset Management">
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 shadow-2xl shadow-black/30">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
          <div className="p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10 text-amber-300"><LockKeyhole /></div>
            <h2 className="text-2xl font-bold text-white">Ibis Mobility &amp; Fleet Services Asset Management</h2>
            <p className="mt-2 text-sm text-slate-300">Enter the Dealer Showcase PIN set by Operations to view verified driver profiles.</p>
            <form className="mt-6 space-y-4" onSubmit={unlock}>
              <Field label="4-Digit PIN" icon={LockKeyhole}><input className={inputClass} type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required /></Field>
              {error && <Notice error>{error}</Notice>}
              <button className={`${buttonClass} w-full`} disabled={loading}>{loading ? 'Verifying…' : 'Unlock Showcase'}</button>
            </form>
          </div>
        </section>
      </main>
    </Shell>
  )

  return (
    <Shell title="Asset Management">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <section className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-700 bg-[#0d111a]/90 p-3 text-slate-100 shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm font-bold text-emerald-200"><ShieldCheck size={17} aria-hidden="true" />Verified drivers only</div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/5 px-3 py-2 text-xs font-semibold text-emerald-100"><span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 tabular-nums">{drivers.length}</span>Verified Operators</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-500/5 px-3 py-2 text-xs font-semibold text-amber-100"><span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 tabular-nums">{vehicles.length}</span>Approved Fleet Units</span>
            <button type="button" className={`${secondaryButtonClass} whitespace-nowrap`} onClick={() => navigate('/admin')}><ArrowLeft size={16} aria-hidden="true" />Return to Operations</button>
          </div>
        </section>
        {error && <div className="mb-5"><Notice error>{error}</Notice></div>}
        <section aria-labelledby="dealer-operators-title">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Placement Pipeline</p>
              <h2 id="dealer-operators-title" className="mt-1 text-lg font-black uppercase tracking-wide text-white">Verified Operators Ready for Placement</h2>
            </div>
            <span className="text-xs text-slate-400">{drivers.length} verified {drivers.length === 1 ? 'operator' : 'operators'}</span>
          </div>
          {drivers.length ? <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{drivers.map((driver) => <article key={driver.id} className="gold-rim min-w-0 rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-2xl shadow-black/20 sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <DealerPortrait driver={driver} />
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-lg font-bold text-white">{driver.display_name}</h3>
                <p className="mt-1 break-words text-xs text-slate-400">{driver.area_of_residence || 'Zone not provided'}{driver.license_class ? ` · Class ${driver.license_class}` : ''}</p>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-200"><BadgeCheck size={13} className="mr-1 inline" aria-hidden="true" />Verified</span>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-lg border border-slate-700 bg-[#080E1E] p-3"><dt className="text-[11px] font-medium text-slate-400">DVLA License Class</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-100">{driver.license_class || '—'}</dd></div>
              <div className="min-w-0 rounded-lg border border-slate-700 bg-[#080E1E] p-3"><dt className="text-[11px] font-medium text-slate-400">Rating</dt><dd className="mt-1 text-sm font-semibold tabular-nums text-amber-200">{driver.app_rating ?? '—'}{driver.app_rating != null && <span className="ml-1 text-amber-300" aria-label="stars">★</span>}</dd></div>
              <div className="min-w-0 rounded-lg border border-slate-700 bg-[#080E1E] p-3"><dt className="text-[11px] font-medium text-slate-400">Experience</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-100">{driver.years_experience == null ? '—' : `${driver.years_experience} years`}</dd></div>
              <div className="min-w-0 rounded-lg border border-slate-700 bg-[#080E1E] p-3"><dt className="text-[11px] font-medium text-slate-400">Deposit Readiness</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-100">{driver.deposit_ready || '—'}</dd></div>
            </dl>
            <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-500/5 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-200">Preferred Asset</p>
              <p className="mt-1 break-words text-sm font-bold text-white">{driver.assigned_vehicle || driver.preferred_vehicle || 'Any Available Fleet Vehicle'}</p>
            </div>
            <button type="button" className={`${buttonClass} gold-rim mt-4 w-full px-3 text-sm`} onClick={() => startPlacementAgreement(driver)}><span>Select Driver &amp; Sign Placement Agreement</span><ChevronRight size={17} aria-hidden="true" /></button>
          </article>)}</div> : <p className="rounded-xl border border-amber-400/20 bg-[#0d111a]/90 p-8 text-center text-slate-300">No verified drivers are currently available.</p>}
        </section>
        <section aria-labelledby="dealer-inventory-title" className="mt-9">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Live Available Inventory</p>
              <h2 id="dealer-inventory-title" className="mt-1 text-lg font-black uppercase tracking-wide text-white">Approved Fleet Inventory on Lot</h2>
            </div>
            <span className="text-xs text-slate-400">{vehicles.length} approved {vehicles.length === 1 ? 'unit' : 'units'}</span>
          </div>
          {vehicles.length ? <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{vehicles.map((vehicle) => {
            const selectedDriverId = assignmentSelections[String(vehicle.id)] || ''
            const selectedDriver = drivers.find((driver) => String(driver.id) === selectedDriverId)
            return <article key={vehicle.id} className="gold-rim min-w-0 overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 text-slate-100 shadow-2xl shadow-black/20">
              <FleetVehicleVisual name={`${vehicle.car_model || 'Fleet Vehicle'} ${vehicle.car_year || ''}`} category={vehicle.vehicle_category} className="w-full" />
              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words font-bold text-white">{vehicle.car_model || 'Fleet Vehicle'} {vehicle.car_year || ''}</h3>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-200">Approved · Available</span>
                </div>
                {vehicle.specs_summary && <p className="mt-2 break-words text-xs leading-relaxed text-slate-300">{vehicle.specs_summary}</p>}
                <VehicleSpecStrip
                  deposit={vehicle.initial_deposit}
                  weeklyRate={vehicle.driver_weekly_rate}
                  monthlyRate={vehicle.driver_monthly_rate}
                  term={vehicle.contract_duration_months}
                  condition={vehicle.condition}
                />
                <label className="mt-4 block text-sm font-semibold text-slate-200">
                  <span>Select verified operator</span>
                  <select
                    className={`${inputClass} mt-1.5`}
                    aria-label={`Select verified operator for ${vehicleSummary(vehicle)}`}
                    value={selectedDriverId}
                    onChange={(event) => setAssignmentSelections((current) => ({ ...current, [String(vehicle.id)]: event.target.value }))}
                  >
                    <option value="">Choose an operator</option>
                    {drivers.map((driver) => <option key={driver.id} value={String(driver.id)}>{driver.display_name} · {driver.area_of_residence || 'Zone not provided'}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  className={`${buttonClass} mt-3 w-full`}
                  disabled={!selectedDriver}
                  onClick={() => selectedDriver && startPlacementAgreement(selectedDriver, vehicle)}
                >
                  <span>Assign Verified Operator</span><ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
            </article>
          })}</div> : <p className="rounded-xl border border-amber-400/20 bg-[#0d111a]/90 p-8 text-center text-slate-300">No approved fleet units are currently available on the lot.</p>}
        </section>
      </main>
      {selected && <AgreementModal key={`${selected.id}:${selected.agreement_vehicle_id || selected.selected_vehicle_id || ''}`} driver={selected} onClose={() => setSelected(null)} />}
    </Shell>
  )
}

export default DealerPage
