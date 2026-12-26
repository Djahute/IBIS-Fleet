import { useEffect, useState } from 'react'
import { Check, CircleCheck, MapPin, MessageCircle } from 'lucide-react'
import { supabase, supabaseSetupMessage } from '../lib/supabase.js'
import { DIASPORA_COUNTRIES, GREATER_ACCRA_ZONES, VEHICLE_PHOTO_BUCKET, buttonClass, inputClass, secondaryButtonClass } from '../lib/constants.js'
import { Field, Notice } from '../components/CommonUI.jsx'
import { GhanaPhoneField, InternationalPhoneField } from '../components/PhoneFields.jsx'
import { Shell } from '../components/Shell.jsx'
import { compressImage } from '../lib/helpers.js'
import { isValidE164PhoneNumber, isValidGhanaPhoneNumber, phoneCountryForResidence, phoneValueForCountry } from '../lib/phoneUtils.js'

export function ListVehiclePage() {
  const OWNER_TRACKS = [
    ['Private Car Owner (Ghana)', '1', 'Private Car Owner', 'Compact cars & EVs'],
    ['Private Motorbike Owner (Ghana)', '2', 'Private Motorbike Owner', 'Commercial bikes'],
    ['Diaspora / Overseas Vehicle Owner', '3', 'Diaspora / Overseas Owner', 'Local caretaker & overseas owner'],
    ['Commercial Dealership / Lot', '4', 'Commercial Dealership', 'Showroom & lot inventory'],
  ]
  const [ownerTrack, setOwnerTrack] = useState('')
  const [form, setForm] = useState({
    dealer_name: '', dealer_phone: '', lot_location: '', vehicle_category: 'Compact Car',
    condition: 'Slightly Used', make_model_year: '', specs_summary: '', base_deposit: '',
    base_weekly_rate: '', contract_months: '24', insurance_gps_terms: 'GPS tracking and comprehensive commercial insurance required',
    owner_ghana_card: '', plate_number: '', owner_home_address: '', digital_address: '',
    diaspora_country: '', overseas_home_address: '', local_caretaker_name: '', local_caretaker_phone: '',
    diaspora_owner_name: '', diaspora_owner_phone: '', diaspora_owner_email: '', diaspora_postal_code: '',
    has_form_c: false, has_commercial_insurance: false, has_gps_tracker: false,
    inspection_lat: null, inspection_lng: null, google_maps_url: ''
  })
  const [confirmed, setConfirmed] = useState(false)
  const [vehiclePhoto, setVehiclePhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [photoWarning, setPhotoWarning] = useState('')

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  function chooseTrack(track) {
    setOwnerTrack(track)
    setSubmitted(false)
    setError('')
    setConfirmed(false)
    setPhotoWarning('')
    setForm((current) => ({
      ...current,
      vehicle_category: track === 'Private Motorbike Owner (Ghana)' ? 'Motorbike'
        : track === 'Private Car Owner (Ghana)' ? 'Compact Car'
          : 'Compact Car',
      make_model_year: '',
      owner_ghana_card: '', plate_number: '', owner_home_address: '', digital_address: '',
      diaspora_country: '', overseas_home_address: '', local_caretaker_name: '', local_caretaker_phone: '',
      diaspora_owner_name: '', diaspora_owner_phone: '', diaspora_owner_email: '', diaspora_postal_code: '',
      has_form_c: false, has_commercial_insurance: false, has_gps_tracker: false,
      inspection_lat: null, inspection_lng: null, google_maps_url: ''
    }))
  }

  function changeDiasporaCountry(event) {
    const country = event.target.value
    const countryIso2 = phoneCountryForResidence(country)
    setForm((current) => ({
      ...current,
      diaspora_country: country,
      diaspora_owner_phone: countryIso2
        ? phoneValueForCountry(current.diaspora_owner_phone, countryIso2)
        : current.diaspora_owner_phone
    }))
  }

  function choosePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) { setVehiclePhoto(null); setPhotoPreview(''); return }
    if (!file.type.startsWith('image/')) { setError('Choose a valid image file for the vehicle photo.'); return }
    setError('')
    setVehiclePhoto(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  function pinInspectionLocation() {
    if (!navigator.geolocation) { setError('Location services are not supported by this browser.'); return }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        setForm((current) => ({
          ...current,
          inspection_lat: lat,
          inspection_lng: lng,
          google_maps_url: `https://maps.google.com/?q=${lat},${lng}`
        }))
        setError('')
      },
      () => setError('We could not access this device location. Enable location permission and try again.')
    )
  }

  function presetCategories() {
    if (ownerTrack === 'Private Motorbike Owner (Ghana)') return ['Motorbike']
    if (ownerTrack === 'Private Car Owner (Ghana)') return ['Compact Car', 'Electric Vehicle (EV)']
    return ['Compact Car', 'Electric Vehicle (EV)', 'Motorbike']
  }

  async function submit(event) {
    event.preventDefault()
    if (submissionInProgress.current) return
    setError('')
    if (isDiaspora && !isValidE164PhoneNumber(form.diaspora_owner_phone)) {
      setError('Enter the overseas owner phone in strict international E.164 format, for example +447700900077.')
      return
    }
    if ((isGhanaTrack || isDealer) && form.dealer_phone && !isValidGhanaPhoneNumber(form.dealer_phone)) {
      setError('Enter a valid Ghana mobile number for the owner or dealership contact.')
      return
    }
    if (isDiaspora && !isValidGhanaPhoneNumber(form.local_caretaker_phone)) {
      setError('Enter a valid Ghana mobile number for the local caretaker.')
      return
    }
    if (!confirmed) { setError('Confirm ownership, registration, insurance and GPS readiness before submitting.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    submissionInProgress.current = true
    setBusy(true)
    setPhotoWarning('')
    let photoPath = ''
    let photoUploadFailed = false
    let photoCleanupWarning = ''
    let photoFailureMessage = ''
    try {
      let photoUrl = ''
      if (vehiclePhoto) {
        try {
          const compressedPhoto = await compressImage(vehiclePhoto)
          photoPath = `owner-submissions/${crypto.randomUUID()}.jpg`
          const { error: uploadError } = await supabase.storage
            .from(VEHICLE_PHOTO_BUCKET)
            .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
          if (uploadError) throw uploadError
          photoUrl = supabase.storage.from(VEHICLE_PHOTO_BUCKET).getPublicUrl(photoPath).data.publicUrl
        } catch (photoError) {
          photoFailureMessage = photoError instanceof Error ? ` ${photoError.message}` : ' The photo upload failed.'
          if (photoPath) {
            try {
              const { error: cleanupError } = await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove([photoPath])
              if (cleanupError) photoCleanupWarning = ` The incomplete upload could not be removed: ${cleanupError.message}`
            } catch (cleanupError) {
              photoCleanupWarning = ` The incomplete upload could not be removed: ${cleanupError instanceof Error ? cleanupError.message : 'storage cleanup failed.'}`
            }
          }
          photoPath = ''
          photoUploadFailed = true
        }
      }
      const { data: vehicleId, error: submitError } = await supabase.rpc('submit_owner_vehicle', {
        p_owner_type: ownerTrack,
        p_dealer_name: form.dealer_name.trim(),
        p_dealer_phone: form.dealer_phone.trim(),
        p_lot_location: form.lot_location.trim(),
        p_vehicle_category: form.vehicle_category,
        p_condition: form.condition,
        p_make_model_year: form.make_model_year.trim(),
        p_specs_summary: form.specs_summary.trim(),
        p_base_deposit: Number(form.base_deposit || 0),
        p_base_weekly_rate: Number(form.base_weekly_rate || 0),
        p_contract_months: Number(form.contract_months),
        p_insurance_gps_terms: form.insurance_gps_terms.trim(),
        p_owner_ghana_card: form.owner_ghana_card.trim(),
        p_plate_number: form.plate_number.trim(),
        p_owner_home_address: form.owner_home_address.trim(),
        p_digital_address: form.digital_address.trim(),
        p_diaspora_country: form.diaspora_country.trim(),
        p_overseas_home_address: form.overseas_home_address.trim(),
        p_local_caretaker_name: form.local_caretaker_name.trim(),
        p_local_caretaker_phone: form.local_caretaker_phone.trim(),
        p_has_form_c: form.has_form_c,
        p_has_commercial_insurance: form.has_commercial_insurance,
        p_has_gps_tracker: form.has_gps_tracker,
        p_inspection_lat: form.inspection_lat,
        p_inspection_lng: form.inspection_lng,
        p_google_maps_url: form.google_maps_url,
        p_diaspora_owner_name: form.diaspora_owner_name,
        p_diaspora_owner_phone: form.diaspora_owner_phone,
        p_diaspora_owner_email: form.diaspora_owner_email,
        p_diaspora_postal_code: form.diaspora_postal_code,
        p_photo_url: photoUrl || null
      })
      if (submitError) {
        if (photoPath) await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove([photoPath])
        throw submitError
      }
      if (!vehicleId) throw new Error('The vehicle was submitted, but the submission record could not be confirmed.')
      if (photoUploadFailed) {
        setPhotoWarning(`The vehicle listing was saved, but the optional photo could not be uploaded.${photoFailureMessage} You can contact Operations to add it later.${photoCleanupWarning}`)
      }
      setSubmitted(true)
    } catch (submitError) {
      if (photoPath) await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove([photoPath])
      setError(submitError instanceof Error ? submitError.message : 'The vehicle could not be submitted.')
    } finally {
      submissionInProgress.current = false
      setBusy(false)
    }
  }

  const isGhanaTrack = ownerTrack === 'Private Car Owner (Ghana)' || ownerTrack === 'Private Motorbike Owner (Ghana)'
  const isDiaspora = ownerTrack === 'Diaspora / Overseas Vehicle Owner'
  const isDealer = ownerTrack === 'Commercial Dealership / Lot'
  const diasporaCountry = DIASPORA_COUNTRIES[form.diaspora_country]

  return (
    <Shell title="Vehicle Intake">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="overflow-hidden rounded-[2rem] border border-amber-400/30 shadow-2xl shadow-black/40">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
          <div className="bg-[#0B1120] p-6 sm:p-8">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">Greater Accra &amp; Diaspora Operations</p>
            <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">List Asset</h1>
            {ownerTrack && <nav className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Owner onboarding tracks">
              {OWNER_TRACKS.map(([track, number, title]) => <button key={track} type="button" onClick={() => chooseTrack(track)} aria-pressed={ownerTrack === track} className={`min-w-0 rounded-xl border px-2 py-3 text-left text-xs font-semibold transition sm:px-3 ${ownerTrack === track ? 'border-amber-400 bg-amber-500/15 text-amber-100' : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-amber-400/50'}`}>
                <span className="mr-1 font-black text-amber-300">{number}</span><span className="leading-tight">{title}</span>
              </button>)}
            </nav>}
            {!ownerTrack ? (
              <div className="mt-7 grid gap-4 md:grid-cols-2">
                {OWNER_TRACKS.map(([track, number, title, detail]) => (
                  <button key={track} type="button" onClick={() => chooseTrack(track)} className="group rounded-2xl border border-slate-700 bg-slate-900/70 p-5 text-left transition hover:border-amber-400/70 hover:bg-amber-400/5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 font-black text-slate-950">{number}</span>
                    <h2 className="mt-4 text-lg font-black text-white">{title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{detail}</p>
                  </button>
                ))}
              </div>
            ) : (
              submitted ? (
                <div className="mt-7 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-6 text-center">
                  <CircleCheck className="mx-auto text-emerald-300" size={38} />
                  <h2 className="mt-3 text-xl font-bold text-white">Submission received</h2>
                  <p className="mt-2 text-sm text-slate-300">Your vehicle is pending Admin review.</p>
                  {photoWarning && <p className="mx-auto mt-3 max-w-lg rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{photoWarning}</p>}
                </div>
              ) : (
                <>
                  <div className="mt-6 flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-amber-200">{ownerTrack}</p>
                    <button type="button" className={secondaryButtonClass} onClick={() => setOwnerTrack('')}>← Switch Owner Track</button>
                  </div>
                  <form className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" onSubmit={submit}>
                    {isGhanaTrack && (
                      <>
                        <Field label={ownerTrack.includes('Motorbike') ? 'Bike Owner Full Name' : 'Owner Full Name'}><input className={inputClass} value={form.dealer_name} onChange={update('dealer_name')} required /></Field>
                        <Field label="Owner Ghana Card"><input className={inputClass} value={form.owner_ghana_card} onChange={update('owner_ghana_card')} placeholder="GHA-XXXXXXXXX-X" pattern="GHA-[0-9]{9}-[0-9]" required /></Field>
                        <GhanaPhoneField label="Ghana Phone / WhatsApp" value={form.dealer_phone} onChange={(phone) => setForm((current) => ({ ...current, dealer_phone: phone }))} required />
                        <Field label={ownerTrack.includes('Motorbike') ? 'Bike Plate / Chassis No.' : 'Car Plate No.'}><input className={inputClass} value={form.plate_number} onChange={update('plate_number')} required /></Field>
                        <div className="md:col-span-2 lg:col-span-3"><Field label="Residential Home Address in Ghana"><textarea className={`${inputClass} min-h-20 resize-y`} value={form.owner_home_address} onChange={update('owner_home_address')} required /></Field></div>
                      </>
                    )}
                    {isDiaspora && (
                      <div className="md:col-span-2 lg:col-span-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 sm:p-5">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">Overseas Owner &amp; Accra Custodian Details</p>
                        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                          <Field label="Owner Full Name"><input className={`${inputClass} h-11 !py-2`} value={form.diaspora_owner_name} onChange={update('diaspora_owner_name')} required /></Field>
                          <Field label="Country of Residence"><select className={`${inputClass} h-11 !py-2`} value={form.diaspora_country} onChange={changeDiasporaCountry} required><option value="">Select country</option>{Object.keys(DIASPORA_COUNTRIES).map((country) => <option key={country}>{country}</option>)}</select></Field>
                          <InternationalPhoneField
                            label="Overseas WhatsApp / Mobile"
                            key={phoneCountryForResidence(form.diaspora_country) || 'gh'}
                            defaultCountry={phoneCountryForResidence(form.diaspora_country) || 'gh'}
                            value={form.diaspora_owner_phone}
                            onChange={(phone) => setForm((current) => ({ ...current, diaspora_owner_phone: phone }))}
                            required
                            compact
                          />
                          <Field label="Ghana Card / Passport ID"><input className={`${inputClass} h-11 !py-2`} value={form.owner_ghana_card} onChange={update('owner_ghana_card')} required /></Field>
                          <Field label="Overseas Email Address"><input className={`${inputClass} h-11 !py-2`} type="email" value={form.diaspora_owner_email} onChange={update('diaspora_owner_email')} placeholder="owner@example.com" required /></Field>
                          <Field label={diasporaCountry?.postal || 'Postal / ZIP Code & City'}><input className={`${inputClass} h-11 !py-2`} value={form.diaspora_postal_code} onChange={update('diaspora_postal_code')} placeholder={diasporaCountry?.postal || 'Enter postal or ZIP details'} required /></Field>
                          <div className="md:col-span-2 lg:col-span-3"><Field label="Overseas Street Address"><textarea className={`${inputClass} min-h-20 resize-y`} value={form.overseas_home_address} onChange={update('overseas_home_address')} required /></Field></div>
                          <div className="md:col-span-2 lg:col-span-3 border-t border-amber-400/20 pt-4"><h3 className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">Accra Local Custodian</h3></div>
                          <Field label="Accra Local Caretaker Full Name"><input className={`${inputClass} h-11 !py-2`} value={form.local_caretaker_name} onChange={update('local_caretaker_name')} required /></Field>
                          <GhanaPhoneField label="Caretaker Ghana Phone" value={form.local_caretaker_phone} onChange={(phone) => setForm((current) => ({ ...current, local_caretaker_phone: phone }))} required compact />
                          <Field label="Accra Inspection Zone & GhanaPostGPS">
                            <div className="grid min-w-0 grid-cols-2 gap-2">
                              <select aria-label="Accra Inspection Zone" className={`${inputClass} h-11 min-w-0 !px-2 !py-2 text-xs`} value={form.lot_location} onChange={update('lot_location')} required>
                                <option value="">Select zone</option>
                                {Object.entries(GREATER_ACCRA_ZONES).map(([group, zones]) => <optgroup key={group} label={group}>{zones.map((zone) => <option key={zone}>{zone}</option>)}</optgroup>)}
                              </select>
                              <input aria-label="Caretaker GhanaPostGPS" className={`${inputClass} h-11 min-w-0 !px-2 !py-2 text-xs`} value={form.digital_address} onChange={update('digital_address')} placeholder="GhanaPostGPS" />
                            </div>
                          </Field>
                          {diasporaCountry && <p className="md:col-span-2 lg:col-span-3 rounded-xl border border-cyan-400/25 bg-cyan-400/5 p-3 text-sm leading-relaxed text-cyan-100"><span className="font-bold">Documentation note:</span> {diasporaCountry.note}</p>}
                        </div>
                      </div>
                    )}
                    {isDealer && (
                      <>
                        <Field label="Dealership / Lot Name"><input className={inputClass} value={form.dealer_name} onChange={update('dealer_name')} required /></Field>
                        <GhanaPhoneField label="Lot Manager Phone" value={form.dealer_phone} onChange={(phone) => setForm((current) => ({ ...current, dealer_phone: phone }))} required />
                        <div className="md:col-span-2 lg:col-span-3"><Field label="Showroom Business Address"><textarea className={`${inputClass} min-h-20 resize-y`} value={form.owner_home_address} onChange={update('owner_home_address')} required /></Field></div>
                        <Field label="Showroom Zone"><select className={inputClass} value={form.lot_location} onChange={update('lot_location')} required><option value="">Select zone</option>{Object.entries(GREATER_ACCRA_ZONES).map(([group, zones]) => <optgroup key={group} label={group}>{zones.map((zone) => <option key={zone}>{zone}</option>)}</optgroup>)}</select></Field>
                      </>
                    )}
                    {!isDealer && !isDiaspora && <Field label="Greater Accra Zone"><select className={inputClass} value={form.lot_location} onChange={update('lot_location')} required><option value="">Select zone</option>{Object.entries(GREATER_ACCRA_ZONES).map(([group, zones]) => <optgroup key={group} label={group}>{zones.map((zone) => <option key={zone}>{zone}</option>)}</optgroup>)}</select></Field>}
                    {!isDiaspora && <Field label={isDealer ? 'GhanaPostGPS Address' : 'GhanaPostGPS Digital Address'}><input className={inputClass} value={form.digital_address} onChange={update('digital_address')} placeholder="GA-123-4567" /></Field>}
                    {isDiaspora && <div className="md:col-span-2 lg:col-span-3 rounded-xl border border-amber-400/25 bg-amber-500/5 p-3"><h3 className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">Vehicle Asset Specifications &amp; Financial Terms</h3></div>}
                    <Field label="Vehicle Category"><select className={inputClass} value={form.vehicle_category} onChange={update('vehicle_category')}>{presetCategories().map((category) => <option key={category}>{category}</option>)}</select></Field>
                    <Field label="Vehicle Condition"><select className={inputClass} value={form.condition} onChange={update('condition')}><option>Brand New</option><option>Slightly Used</option></select></Field>
                    <Field label="Make, Model & Year"><input className={inputClass} value={form.make_model_year} onChange={update('make_model_year')} required /></Field>
                    <div className="md:col-span-2 lg:col-span-3"><Field label="Specs Summary"><textarea className={`${inputClass} min-h-24 resize-y`} value={form.specs_summary} onChange={update('specs_summary')} /></Field></div>
                    <Field label="Base Deposit (GHS)"><input className={inputClass} type="number" min="0" step="0.01" value={form.base_deposit} onChange={update('base_deposit')} required /></Field>
                    <Field label="Base Weekly Rate (GHS)"><input className={inputClass} type="number" min="0" step="0.01" value={form.base_weekly_rate} onChange={update('base_weekly_rate')} required /></Field>
                    <Field label="Contract Duration (Months)"><input className={inputClass} type="number" min="1" value={form.contract_months} onChange={update('contract_months')} required /></Field>
                    <div className="md:col-span-2 lg:col-span-3"><Field label="Insurance & GPS Terms"><textarea className={`${inputClass} min-h-24 resize-y`} value={form.insurance_gps_terms} onChange={update('insurance_gps_terms')} required /></Field></div>
                    <div className="md:col-span-2 flex flex-wrap gap-3"><button type="button" className={secondaryButtonClass} onClick={pinInspectionLocation}><MapPin size={16} />Pin Inspection Location on Google Maps</button>{form.google_maps_url && <a className="inline-flex items-center rounded-xl border border-cyan-400/40 px-4 py-2.5 text-sm font-bold text-cyan-200" href={form.google_maps_url} target="_blank" rel="noreferrer">Open Inspection Pin</a>}</div>
                    <div className="md:col-span-2"><Field label="Vehicle Photo (Optional)"><input className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white`} type="file" accept="image/*" onChange={choosePhoto} />{photoPreview && <img className="mt-3 h-32 w-full rounded-xl border border-slate-600 object-cover" src={photoPreview} alt="Vehicle photo preview" />}</Field></div>
                    <div className={`md:col-span-2 lg:col-span-3 ${isDiaspora ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'flex flex-col gap-3'}`}>
                      {isGhanaTrack && ownerTrack.includes('Motorbike') ? (
                        [['has_form_c','DVLA Registration'],['has_commercial_insurance','Commercial Rider Insurance'],['has_gps_tracker','GPS Tracker + Remote Cut-Off']].map(([key,label]) => <label key={key} className="flex items-center gap-3 rounded-xl border border-amber-400/30 p-3 text-sm text-slate-200"><input className="sr-only" type="checkbox" checked={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.checked }))} /><span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${form[key] ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-400 bg-slate-900 text-transparent'}`}><Check size={14} /></span>{label}</label>)
                      ) : (
                        [['has_form_c','DVLA Form C / Registration'],['has_commercial_insurance','Commercial Insurance'],['has_gps_tracker','GPS Tracker']].map(([key,label]) => <label key={key} className="flex items-center gap-3 rounded-xl border border-amber-400/30 p-3 text-sm text-slate-200"><input className="sr-only" type="checkbox" checked={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.checked }))} /><span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${form[key] ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-400 bg-slate-900 text-transparent'}`}><Check size={14} /></span>{label}</label>)
                      )}
                      <label className="flex items-center gap-3 rounded-xl border border-amber-400/30 p-3 text-sm text-slate-200"><input className="sr-only" type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${confirmed ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-400 bg-slate-900 text-transparent'}`}><Check size={14} /></span>I confirm ownership/custody authority and readiness for inspection.</label>
                    </div>
                    {error && <div className="md:col-span-2 lg:col-span-3"><Notice error>{error}</Notice></div>}
                    <div className="md:col-span-2 lg:col-span-3"><button className={buttonClass} type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Vehicle for Review'}</button></div>
                  </form>
                </>
              )
            )}
          </div>
        </section>
        <a className="mx-auto mt-8 flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-green-400/40 bg-gradient-to-r from-[#0B2F24] via-[#102A25] to-[#0F172A] p-5 text-center text-white shadow-xl sm:p-6" href="https://wa.me/233592867978?text=Hello%20Ibis%20Mobility%20%26%20Fleet%20Services" target="_blank" rel="noreferrer">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-green-300/40 bg-green-500/20 text-green-200"><MessageCircle size={24} /></span>
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-green-300">Ibis Mobility &amp; Fleet Services — Weija Operations Desk</span>
          <span className="text-base font-bold">059 286 7978</span>
        </a>
      </main>
    </Shell>
  )
}

export default ListVehiclePage
