import { useEffect, useRef, useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { supabase, supabaseSetupMessage } from '../lib/supabase.js'
import { BulkActionBar } from './BulkActionBar.jsx'
import { DIASPORA_COUNTRIES, GREATER_ACCRA_ZONES, VEHICLE_PHOTO_BUCKET, buttonClass, inputClass, inventoryOwnerTrackValue, locations, money, persistedInventoryOwnerType, secondaryButtonClass, vehicleFormStatuses, vehicleOwnerTrackOptions, vehicleStatuses } from '../lib/constants.js'
import { Field, Notice, VehicleSpecStrip } from './CommonUI.jsx'
import { FleetVehicleVisual } from './FleetVehicleVisual.jsx'
import { GhanaPhoneField, InternationalPhoneField } from './PhoneFields.jsx'
import { compressImage, downloadCsv, isMissingColumnError, showFloatingToast, vehiclePhotoObjectPath } from '../lib/helpers.js'
import { normalizeGhanaPhoneNumber, normalizeInternationalWhatsApp, phoneCountryForResidence, phoneValueForCountry } from '../lib/phoneUtils.js'

export const newVehicle = {
  lot_name: '', lot_location: '', dealer_phone: '', car_model: '', car_year: '', plate_or_chassis: '',
  dealer_cash_price: '', dealer_net_weekly: '', contract_duration_months: '24', finders_fee_ghs: '',
  weekly_commission_ghs: '', initial_deposit: '', transmission: 'Automatic', status: 'Available',
  insurance_tracker_terms: '', vehicle_category: 'Compact Car', condition: 'Slightly Used', specs_summary: '',
  owner_type: 'company_fleet',
  owner_ghana_card: '', plate_number: '', owner_home_address: '', digital_address: '',
  diaspora_country: '', overseas_home_address: '', local_caretaker_name: '', local_caretaker_phone: '',
  diaspora_owner_name: '', diaspora_owner_phone: '', diaspora_owner_email: '', diaspora_postal_code: '',
  has_form_c: false, has_commercial_insurance: false, has_gps_tracker: false,
  inspection_lat: '', inspection_lng: '', google_maps_url: ''
}

export function Inventory({ vehicles, onRefresh, onDelete, onUpdate, showSubmissions = true, submissionsOnly = false }) {
  const [form, setForm] = useState({ ...newVehicle })
  const [editingVehicleId, setEditingVehicleId] = useState(null)
  const [locationFilter, setLocationFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [bulkError, setBulkError] = useState('')
  const [bulkWarning, setBulkWarning] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [approvingId, setApprovingId] = useState('')
  const [vehiclePhoto, setVehiclePhoto] = useState(null)
  const [currentPhotoUrl, setCurrentPhotoUrl] = useState('')
  const [photoPreview, setPhotoPreview] = useState('')
  const saveInProgress = useRef(false)
  const deleteInProgress = useRef(false)
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  function changeInventoryDiasporaCountry(event) {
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
  const updateModelAndYear = (event) => {
    const value = event.target.value
    const match = value.trim().match(/^(.*?)\s+(\d{4})$/)
    setForm((current) => ({
      ...current,
      car_model: match ? match[1].trim() : value,
      car_year: match ? match[2] : ''
    }))
  }
  const weekly = Number(form.dealer_net_weekly || 0) + Number(form.weekly_commission_ghs || 0)
  const daily = Math.round((weekly / 6 + Number.EPSILON) * 100) / 100
  const monthly = Math.round((weekly * 4.33 + Number.EPSILON) * 100) / 100
  const listed = vehicles.filter((vehicle) => vehicle.approval_status !== 'pending_review' && (locationFilter === 'All' || vehicle.lot_location === locationFilter) && (statusFilter === 'All' || vehicle.status === statusFilter))
  const editingVehicleIsAssigned = editingVehicleId !== null && vehicles.some((vehicle) => String(vehicle.id) === String(editingVehicleId) && vehicle.status === 'Placed')
  const pendingSubmissions = vehicles
    .filter((vehicle) => vehicle.approval_status === 'pending_review')
    .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0))
  const selectedVisibleVehicles = listed.filter((vehicle) => selectedIds.has(vehicle.id))
  const allVisibleSelected = listed.length > 0 && selectedVisibleVehicles.length === listed.length

  function changeFilters(updateFilter) {
    updateFilter()
    setSelectedIds(new Set())
  }

  function toggleVehicleSelected(id, checked) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleSelectAll() {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (allVisibleSelected) listed.forEach((vehicle) => next.delete(vehicle.id))
      else listed.forEach((vehicle) => next.add(vehicle.id))
      return next
    })
  }

  function handleDeletedVehicles(ids) {
    const deletedIds = new Set(ids)
    setSelectedIds((current) => new Set([...current].filter((id) => !deletedIds.has(id))))
    onDelete(ids)
  }

  function exportVehicles() {
    try {
      const rows = [
        ['Vehicle ID', 'Status', 'Lot Name', 'Lot Location', 'Dealer Phone', 'Car Model', 'Vehicle Category', 'Condition', 'Specs Summary', 'Car Year', 'Plate / Chassis', 'Transmission', 'Dealer Cash Price (GHS)', 'Dealer Net Weekly (GHS)', 'Finder Fee (GHS)', 'Weekly Commission (GHS)', 'Initial Deposit (GHS)', 'Insurance & GPS Tracker Terms', 'Driver All-In Daily (GHS)', 'Driver All-In Weekly (GHS)', 'Driver All-In Monthly (GHS)', 'Contract Duration (Months)', 'Photo URL'],
        ...listed.map((vehicle) => [
          vehicle.id,
          vehicle.status,
          vehicle.lot_name,
          vehicle.lot_location,
          vehicle.dealer_phone,
          vehicle.car_model,
          vehicle.vehicle_category,
          vehicle.condition,
          vehicle.specs_summary,
          vehicle.car_year,
          vehicle.plate_or_chassis,
          vehicle.transmission,
          vehicle.dealer_cash_price,
          vehicle.dealer_net_weekly,
          vehicle.finders_fee_ghs,
          vehicle.weekly_commission_ghs,
          vehicle.initial_deposit,
          vehicle.insurance_tracker_terms,
          vehicle.driver_all_in_daily,
          vehicle.driver_all_in_weekly,
          vehicle.driver_all_in_monthly,
          vehicle.contract_duration_months,
          vehicle.photo_url
        ])
      ]
      downloadCsv(`ibis-mobility-lot-vehicles-${new Date().toISOString().slice(0, 10)}.csv`, rows)
    } catch (exportError) {
      setBulkError(exportError instanceof Error ? `Vehicle CSV export failed: ${exportError.message}` : 'Vehicle CSV export failed.')
    }
  }

  async function deleteSelectedVehicles() {
    const selectedVehicles = selectedVisibleVehicles
    if (!selectedVehicles.length || deleteInProgress.current) return
    const count = selectedVehicles.length
    if (!window.confirm(`Permanently delete ${count} selected records? This cannot be undone.`)) return
    if (!supabase) { setBulkError(supabaseSetupMessage); return }

    deleteInProgress.current = true
    setDeleting(true)
    setBulkError('')
    setBulkWarning('')
    try {
      const selectedVehicleIds = selectedVehicles.map((vehicle) => vehicle.id)
      const { data: deletedRows, error: deleteError } = await supabase
        .from('vehicles')
        .delete()
        .in('id', selectedVehicleIds)
        .select('id')
      if (deleteError) { setBulkError(deleteError.message); return }

      const deletedIds = (deletedRows || []).map((vehicle) => vehicle.id)
      if (!deletedIds.length) {
        setBulkError('The selected vehicles were not found or could not be deleted.')
        return
      }

      const deletedIdSet = new Set(deletedIds)
      const deletedVehicles = selectedVehicles.filter((vehicle) => deletedIdSet.has(vehicle.id))
      handleDeletedVehicles(deletedIds)
      onRefresh()

      const warnings = []
      const photoPaths = []
      deletedVehicles.forEach((vehicle) => {
        if (!vehicle.photo_url) return
        const path = vehiclePhotoObjectPath(vehicle.photo_url)
        if (path) photoPaths.push(path)
        else warnings.push(`The photo for ${vehicle.car_model} ${vehicle.car_year} was not recognized as a vehicle-photos upload.`)
      })
      if (photoPaths.length) {
        try {
          const { error: photoError } = await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove(photoPaths)
          if (photoError) warnings.push(`The vehicles were deleted, but their uploaded photos could not be removed: ${photoError.message}`)
        } catch (photoError) {
          warnings.push(`The vehicles were deleted, but their uploaded photos could not be removed: ${photoError instanceof Error ? photoError.message : 'an unexpected error occurred.'}`)
        }
      }
      if (deletedIds.length !== count) {
        warnings.push(`Deleted ${deletedIds.length} of ${count} selected vehicles; the remaining vehicles could not be deleted.`)
      }
      if (warnings.length) setBulkWarning(warnings.join(' '))
    } catch (deleteError) {
      setBulkError(deleteError instanceof Error ? deleteError.message : 'The selected vehicles could not be deleted.')
    } finally {
      deleteInProgress.current = false
      setDeleting(false)
    }
  }

  useEffect(() => {
    if (!vehiclePhoto) { setPhotoPreview(currentPhotoUrl); return undefined }
    const previewUrl = URL.createObjectURL(vehiclePhoto)
    setPhotoPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [vehiclePhoto, currentPhotoUrl])

  function editVehicle(vehicle) {
    setForm({
      lot_name: vehicle.lot_name || '',
      lot_location: vehicle.lot_location || '',
      dealer_phone: vehicle.dealer_phone || '',
      car_model: vehicle.car_model || '',
      car_year: String(vehicle.car_year ?? ''),
      plate_or_chassis: vehicle.plate_or_chassis || '',
      dealer_cash_price: String(vehicle.dealer_cash_price ?? ''),
      dealer_net_weekly: String(vehicle.dealer_net_weekly ?? ''),
      contract_duration_months: String(vehicle.contract_duration_months ?? '24'),
      finders_fee_ghs: String(vehicle.finders_fee_ghs ?? ''),
      weekly_commission_ghs: String(vehicle.weekly_commission_ghs ?? ''),
      initial_deposit: String(vehicle.initial_deposit ?? ''),
      transmission: vehicle.transmission || 'Automatic',
      status: vehicle.status || 'Available',
      insurance_tracker_terms: vehicle.insurance_tracker_terms || '',
      vehicle_category: vehicle.vehicle_category || 'Compact Car',
      condition: vehicle.condition || 'Slightly Used',
      specs_summary: vehicle.specs_summary || '',
      owner_type: inventoryOwnerTrackValue(vehicle.owner_type),
      owner_ghana_card: vehicle.owner_ghana_card || '',
      plate_number: vehicle.plate_number || vehicle.plate_or_chassis || '',
      owner_home_address: vehicle.owner_home_address || '',
      digital_address: vehicle.digital_address || '',
      diaspora_country: vehicle.diaspora_country || '',
      overseas_home_address: vehicle.overseas_home_address || '',
      local_caretaker_name: vehicle.local_caretaker_name || '',
      local_caretaker_phone: vehicle.local_caretaker_phone || '',
      has_form_c: Boolean(vehicle.has_form_c),
      has_commercial_insurance: Boolean(vehicle.has_commercial_insurance),
      has_gps_tracker: Boolean(vehicle.has_gps_tracker),
      inspection_lat: vehicle.inspection_lat ?? '',
      inspection_lng: vehicle.inspection_lng ?? '',
      google_maps_url: vehicle.google_maps_url || '',
      diaspora_owner_name: vehicle.diaspora_owner_name || '',
      diaspora_owner_phone: vehicle.diaspora_owner_phone || '',
      diaspora_owner_email: vehicle.diaspora_owner_email || '',
      diaspora_postal_code: vehicle.diaspora_postal_code || ''
    })
    setEditingVehicleId(vehicle.id)
    setVehiclePhoto(null)
    setCurrentPhotoUrl(vehicle.photo_url || '')
    setError('')
    setWarning('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setForm({ ...newVehicle })
    setEditingVehicleId(null)
    setVehiclePhoto(null)
    setCurrentPhotoUrl('')
    setError('')
    setWarning('')
  }

  function chooseVehiclePhoto(event) {
    const file = event.target.files?.[0]
    setError('')
    if (!file) { setVehiclePhoto(null); return }
    if (!file.type.startsWith('image/')) {
      event.target.value = ''
      setVehiclePhoto(null)
      setError('Choose a valid image file for the vehicle photo.')
      return
    }
    setVehiclePhoto(file)
  }

  async function persistVehicle(vehicleData) {
    if (editingVehicleId !== null) {
      return supabase.from('vehicles').update(vehicleData).eq('id', editingVehicleId).select('id')
    }
    return supabase.from('vehicles').insert(vehicleData).select('id')
  }

  async function removeVehiclePhoto(path, reason) {
    if (!path) return ''
    try {
      const { error: removeError } = await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove([path])
      return removeError ? `${reason}: ${removeError.message}` : ''
    } catch (removeError) {
      return `${reason}: ${removeError instanceof Error ? removeError.message : 'an unexpected error occurred.'}`
    }
  }

  async function approveOwnerSubmission(vehicle) {
    if (!supabase || approvingId) return
    setApprovingId(String(vehicle.id))
    setError('')
    setWarning('')
    try {
      const { data: approvedRows, error: approvalError } = await supabase
        .from('vehicles')
        .update({ approval_status: 'approved', status: 'Available' })
        .eq('id', vehicle.id)
        .eq('approval_status', 'pending_review')
        .select('id')
      if (approvalError) throw approvalError
      if (!approvedRows?.length) throw new Error('The pending vehicle submission was not found or could not be published.')
      onUpdate(vehicle.id, { approval_status: 'approved', status: 'Available' })
      setWarning(`${vehicle.car_model} ${vehicle.car_year} was approved and published to /apply.`)
      showFloatingToast(`${vehicle.car_model} published to the live fleet`)
      onRefresh()
    } catch (approvalError) {
      setError(approvalError instanceof Error ? approvalError.message : 'The owner submission could not be approved.')
    } finally {
      setApprovingId('')
    }
  }

  async function rejectOwnerSubmission(vehicle) {
    if (!supabase || approvingId) return
    if (!window.confirm(`Delete the pending ${vehicle.car_model || 'vehicle'} owner submission? This cannot be undone.`)) return
    setApprovingId(String(vehicle.id))
    setError('')
    setWarning('')
    try {
      const { data, error: rejectError } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', vehicle.id)
        .eq('approval_status', 'pending_review')
        .select('id')
      if (rejectError) throw rejectError
      if (!data?.length) throw new Error('The pending submission was not found or could not be deleted.')
      onDelete([vehicle.id])
      onRefresh()
      if (vehicle.photo_url) {
        const path = vehiclePhotoObjectPath(vehicle.photo_url)
        if (path) {
          const cleanupMessage = await removeVehiclePhoto(path, 'The rejected submission was deleted, but its uploaded photo could not be removed')
          if (cleanupMessage) setWarning(cleanupMessage)
        }
      }
    } catch (rejectError) {
      setError(rejectError instanceof Error ? rejectError.message : 'The owner submission could not be rejected.')
    } finally {
      setApprovingId('')
    }
  }

  async function saveVehicle(event) {
    event.preventDefault()
    if (saveInProgress.current) return
    const vehicleYear = Number(form.car_year)
    if (!form.car_model.trim() || !Number.isInteger(vehicleYear) || vehicleYear < 1900 || vehicleYear > 2100) {
      setError('Enter the vehicle make, model, and a four-digit year.')
      return
    }
    if (editingVehicleIsAssigned && form.status !== 'Placed') {
      setError('Unassign this vehicle in Driver Pipeline before changing its assigned status.')
      return
    }
    if (!supabase) { setError(supabaseSetupMessage); return }
    saveInProgress.current = true
    setError('')
    setWarning('')
    setBusy(true)
    let photoPath = ''
    try {
      let photoUrl = currentPhotoUrl || null
      if (vehiclePhoto) {
        const compressedPhoto = await compressImage(vehiclePhoto)
        photoPath = `${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await supabase.storage
          .from(VEHICLE_PHOTO_BUCKET)
          .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
        if (uploadError) {
          const cleanupMessage = await removeVehiclePhoto(photoPath, 'The uploaded vehicle photo could not be removed')
          setError(`${uploadError.message} Confirm the public "${VEHICLE_PHOTO_BUCKET}" storage bucket and upload policy are configured.${cleanupMessage ? ` ${cleanupMessage}` : ''}`)
          return
        }
        photoUrl = supabase.storage.from(VEHICLE_PHOTO_BUCKET).getPublicUrl(photoPath).data.publicUrl
      }

      const vehicleData = {
        ...form,
        owner_type: persistedInventoryOwnerType(form.owner_type, form.vehicle_category),
        car_year: vehicleYear,
        dealer_cash_price: Number(form.dealer_cash_price),
        dealer_net_weekly: Number(form.dealer_net_weekly),
        contract_duration_months: Number(form.contract_duration_months),
        finders_fee_ghs: Number(form.finders_fee_ghs),
        weekly_commission_ghs: Number(form.weekly_commission_ghs),
        initial_deposit: form.initial_deposit === '' ? null : Number(form.initial_deposit),
        inspection_lat: form.inspection_lat === '' || form.inspection_lat == null
          ? null
          : (Number.isFinite(Number(form.inspection_lat)) ? Number(form.inspection_lat) : null),
        inspection_lng: form.inspection_lng === '' || form.inspection_lng == null
          ? null
          : (Number.isFinite(Number(form.inspection_lng)) ? Number(form.inspection_lng) : null),
        insurance_tracker_terms: form.insurance_tracker_terms.trim() || null,
        driver_all_in_weekly: weekly,
        driver_all_in_daily: daily,
        driver_all_in_monthly: monthly,
        photo_url: photoUrl
      }
      const isEditing = editingVehicleId !== null
      let result = await persistVehicle(vehicleData)
      let saveError = result.error
      let saved = Boolean(result.data?.length)
      let fallbackWarning = ''
      let usedLegacySchema = false
      if (saveError && isMissingColumnError(saveError, ['initial_deposit', 'transmission', 'status', 'photo_url', 'insurance_tracker_terms', 'vehicle_category', 'condition', 'specs_summary'])) {
        const { initial_deposit, transmission, status, photo_url, insurance_tracker_terms, vehicle_category, condition, specs_summary, ...legacyVehicleData } = vehicleData
        result = await persistVehicle(legacyVehicleData)
        saveError = result.error
        saved = Boolean(result.data?.length)
        if (!saveError && saved) {
          usedLegacySchema = true
          fallbackWarning = `Vehicle ${isEditing ? 'updated' : 'saved'}, but the inventory migration is still applying. Initial deposit, transmission, status, photo, and insurance/GPS terms were not saved.`
          if (photoPath) {
            const cleanupMessage = await removeVehiclePhoto(photoPath, 'The unused photo could not be removed')
            if (cleanupMessage) fallbackWarning += ` ${cleanupMessage}`
            else photoPath = ''
          }
        }
      }
      if (saveError) {
        const cleanupMessage = await removeVehiclePhoto(photoPath, 'The uploaded vehicle photo could not be removed')
        setError(`${saveError.message}${cleanupMessage ? ` ${cleanupMessage}` : ''}`)
        return
      }
      if (!saved) {
        const cleanupMessage = await removeVehiclePhoto(photoPath, 'The uploaded vehicle photo could not be removed')
        setError(`The vehicle was not found or could not be ${isEditing ? 'updated' : 'saved'}.${cleanupMessage ? ` ${cleanupMessage}` : ''}`)
        return
      }
      if (photoPath && isEditing && !usedLegacySchema) {
        const previousPhotoPath = vehiclePhotoObjectPath(currentPhotoUrl)
        if (previousPhotoPath && previousPhotoPath !== photoPath) {
          const cleanupMessage = await removeVehiclePhoto(previousPhotoPath, 'The previous vehicle photo could not be removed')
          if (cleanupMessage) fallbackWarning += `${fallbackWarning ? ' ' : ''}${cleanupMessage}`
        }
      }
      setForm({ ...newVehicle })
      setEditingVehicleId(null)
      setVehiclePhoto(null)
      setCurrentPhotoUrl('')
      setWarning(fallbackWarning)
      onRefresh()
    } catch (saveError) {
      let message = saveError instanceof Error ? saveError.message : 'The vehicle could not be saved.'
      if (photoPath) {
        const cleanupMessage = await removeVehiclePhoto(photoPath, 'The uploaded vehicle photo could not be removed')
        if (cleanupMessage) message += ` ${cleanupMessage}`
      }
      setError(message)
    } finally {
      saveInProgress.current = false
      setBusy(false)
    }
  }

  return <div className="space-y-5">
    {showSubmissions && <section className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-2xl shadow-black/30 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">Incoming owner submissions</p>
            <h2 className="mt-1 text-xl font-bold text-white">{pendingSubmissions.length} Pending Review</h2>
          </div>
        </div>
        {pendingSubmissions.length > 0 ? <div className="mt-4 grid gap-4 md:grid-cols-2">
          {pendingSubmissions.map((vehicle) => {
            const ownerPhone = normalizeGhanaPhoneNumber(vehicle.dealer_phone || '')
            const ownerName = vehicle.dealer_name || vehicle.lot_name || 'Vehicle owner'
            return (
              <article key={vehicle.id} className="rounded-xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-white">{vehicle.car_model} {vehicle.car_year}</h3>
                    <p className="mt-1 text-sm text-slate-300">{ownerName} · {vehicle.lot_location}</p>
                  </div>
                  <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-200">{vehicle.owner_type || 'Commercial Dealership'}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2 py-1 text-[10px] font-bold text-cyan-100">{vehicle.vehicle_category || 'Compact Car'}</span>
                  <span className="rounded-full border border-slate-500/50 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200">{vehicle.condition || 'Slightly Used'}</span>
                </div>
                {vehicle.specs_summary && <p className="mt-3 text-xs leading-relaxed text-slate-300">{vehicle.specs_summary}</p>}
                {(vehicle.owner_home_address || vehicle.overseas_home_address) && <p className="mt-2 break-words text-xs text-slate-300">{vehicle.overseas_home_address || vehicle.owner_home_address}</p>}
                {vehicle.digital_address && <p className="mt-1 text-xs font-semibold text-slate-300">GhanaPostGPS: {vehicle.digital_address}</p>}
                {vehicle.local_caretaker_name && <p className="mt-1 text-xs text-slate-300">Caretaker: {vehicle.local_caretaker_name} · {vehicle.local_caretaker_phone}</p>}
                {vehicle.owner_type === 'Diaspora / Overseas Vehicle Owner' && (
                  <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-500/5 p-3 text-xs text-slate-200">
                    <p className="font-bold text-amber-200">Diaspora Owner</p>
                    <p className="mt-1">{vehicle.diaspora_owner_name || vehicle.dealer_name}</p>
                    {vehicle.diaspora_owner_phone && <a className="mt-1 block font-semibold text-emerald-300" href={`https://wa.me/${normalizeInternationalWhatsApp(vehicle.diaspora_owner_phone)}`} target="_blank" rel="noreferrer">{vehicle.diaspora_owner_phone} · WhatsApp</a>}
                    {vehicle.diaspora_owner_email && <a className="mt-1 block font-semibold text-cyan-200" href={`mailto:${vehicle.diaspora_owner_email}`}>{vehicle.diaspora_owner_email}</a>}
                    {vehicle.diaspora_postal_code && <p className="mt-1">{vehicle.diaspora_country || 'Overseas'} · {vehicle.diaspora_postal_code}</p>}
                    {vehicle.overseas_home_address && <p className="mt-1 break-words">{vehicle.overseas_home_address}</p>}
                    {vehicle.local_caretaker_name && <p className="mt-2 font-semibold text-slate-200">Local Caretaker: {vehicle.local_caretaker_name} · {vehicle.local_caretaker_phone}</p>}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {vehicle.has_form_c && <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-800">DVLA / Form C</span>}
                  {vehicle.has_commercial_insurance && <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-800">Commercial Insurance</span>}
                  {vehicle.has_gps_tracker && <span className="rounded-full bg-cyan-100 px-2 py-1 text-[10px] font-bold text-cyan-800">GPS Tracker</span>}
                  {vehicle.google_maps_url && <a className="rounded-full border border-cyan-300 px-2 py-1 text-[10px] font-bold text-cyan-700" href={vehicle.google_maps_url} target="_blank" rel="noreferrer">Open in Google Maps</a>}
                </div>
                <p className="mt-3 text-sm tabular-nums text-slate-200">Deposit: GHS {money(vehicle.initial_deposit)} · Weekly: GHS {money(vehicle.dealer_net_weekly)}</p>
                {vehicle.insurance_tracker_terms && <p className="mt-1 text-xs text-amber-200">Insurance &amp; GPS: {vehicle.insurance_tracker_terms}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {ownerPhone && (
                    <>
                      <a className="inline-flex items-center justify-center rounded-lg border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800" href={`tel:+${ownerPhone}`}>Call Owner</a>
                      <a className="inline-flex items-center justify-center rounded-lg border border-green-400/30 bg-green-500/10 px-3 py-2 text-sm font-semibold text-green-200 hover:bg-green-500/20" href={`https://wa.me/${ownerPhone}?text=${encodeURIComponent(`Hello ${ownerName}, Ibis Mobility & Fleet Services is reviewing your ${vehicle.car_model} ${vehicle.car_year} vehicle intake submission.`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
                    </>
                  )}
                  <button type="button" className={buttonClass} onClick={() => approveOwnerSubmission(vehicle)} disabled={approvingId === String(vehicle.id)}>
                    <Check size={16} />{approvingId === String(vehicle.id) ? 'Approving…' : 'Approve & Publish'}
                  </button>
                  <button type="button" className="inline-flex items-center justify-center rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/20" onClick={() => rejectOwnerSubmission(vehicle)} disabled={approvingId === String(vehicle.id)}><Trash2 size={15} />Delete / Reject</button>
                </div>
              </article>
            )
          })}
        </div> : <p className="mt-4 rounded-xl border border-slate-700 bg-[#080E1E] p-5 text-center text-sm text-slate-400">No incoming owner submissions are awaiting review.</p>}
    </section>}
    {!submissionsOnly && <>
    <section className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-lg shadow-black/30 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold uppercase tracking-wide text-white">{editingVehicleId !== null ? 'Update Lot Vehicle Terms' : 'Add New Lot Vehicle'}</h2>
        {editingVehicleId !== null && <button type="button" className={secondaryButtonClass} onClick={cancelEdit} disabled={busy}>Cancel Edit</button>}
      </div>
      {error && <div className="mt-4"><Notice error>{error}</Notice></div>}
      {warning && <div className="mt-4"><Notice>{warning}</Notice></div>}
      <form className="mt-5" onSubmit={saveVehicle}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Category">
          <select className={`${inputClass} h-11 !py-2`} value={form.vehicle_category} onChange={update('vehicle_category')}>
            <option value="Compact Car">Compact Car</option>
            <option value="Electric Vehicle (EV)">EV / Hybrid</option>
            <option value="Motorbike">Motorbike</option>
          </select>
        </Field>
        <Field label="Condition">
          <select className={`${inputClass} h-11 !py-2`} value={form.condition} onChange={update('condition')}>
            <option>Brand New</option>
            <option>Slightly Used</option>
          </select>
        </Field>
        <Field label="Make, Model & Year">
          <input
            className={`${inputClass} h-11 !py-2`}
            value={`${form.car_model}${form.car_year ? ` ${form.car_year}` : ''}`}
            onChange={updateModelAndYear}
            autoComplete="off"
            required
          />
        </Field>
        <Field label="Plate / Chassis No.">
          <input
            className={`${inputClass} h-11 !py-2`}
            value={form.plate_number}
            onChange={(event) => setForm((current) => ({ ...current, plate_number: event.target.value, plate_or_chassis: event.target.value }))}
          />
        </Field>
        <Field label="Base Deposit GHS">
          <input className={`${inputClass} h-11 !py-2`} type="number" min="0" step="0.01" value={form.initial_deposit} onChange={update('initial_deposit')} />
        </Field>
        <Field label="Weekly Rate GHS">
          <input className={`${inputClass} h-11 !py-2`} type="number" min="0" step="0.01" value={form.dealer_net_weekly} onChange={update('dealer_net_weekly')} required />
        </Field>
        <Field label="Contract Duration (Months)">
          <input className={`${inputClass} h-11 !py-2`} type="number" min="1" value={form.contract_duration_months} onChange={update('contract_duration_months')} required />
        </Field>
        <Field label="Greater Accra Zone / Lot Location">
          <select className={`${inputClass} h-11 !py-2`} value={form.lot_location} onChange={update('lot_location')} required>
            <option value="">Select zone</option>
            {Object.entries(GREATER_ACCRA_ZONES).map(([group, zones]) => <optgroup key={group} label={group}>{zones.map((zone) => <option key={zone}>{zone}</option>)}</optgroup>)}
          </select>
        </Field>
        <Field label="Owner / Source Track">
          <select className={`${inputClass} h-11 !py-2`} value={form.owner_type} onChange={update('owner_type')}>
            {vehicleOwnerTrackOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </Field>
        <Field label="Availability Status">
          <select className={`${inputClass} h-11 !py-2`} value={form.status} onChange={update('status')} disabled={busy || editingVehicleIsAssigned} title={editingVehicleIsAssigned ? 'Unassign the vehicle in Driver Pipeline before changing its status.' : undefined}>
            {form.status === 'Reserved' && <option value="Reserved">Reserved (Existing)</option>}
            {vehicleFormStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
          </select>
        </Field>
        <Field label="Key Requirements & Notes">
          <input className={`${inputClass} h-11 !py-2`} list="insurance-tracker-term-presets" value={form.insurance_tracker_terms} onChange={update('insurance_tracker_terms')} placeholder="Requirements or notes" />
          <datalist id="insurance-tracker-term-presets">
            <option value="Driver pays Insurance + GPS upfront" />
            <option value="GPS included; Driver pays Insurance" />
            <option value="All-in bundled in Deposit" />
          </datalist>
        </Field>
        <div className="flex items-end">
          <button type="submit" className={`${buttonClass} h-11 w-full !px-2 !py-2 text-center text-xs sm:text-sm`} disabled={busy}>
            {busy ? 'Publishing…' : editingVehicleId !== null ? <><Check size={16} />Update Terms</> : <><Plus size={16} />Publish Vehicle to Lot</>}
          </button>
        </div>
        </div>
        <div
          aria-hidden={form.owner_type !== 'diaspora_owner'}
          className={`grid overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-out ${form.owner_type === 'diaspora_owner' ? 'mt-4 max-h-[700px] opacity-100' : 'mt-0 max-h-0 opacity-0'}`}
        >
          <div className="min-h-0 overflow-hidden">
            <fieldset disabled={form.owner_type !== 'diaspora_owner'} className="min-w-0 border-0 p-0">
              <section className="rounded-2xl border border-amber-400/35 bg-amber-500/5 p-4 sm:p-5">
                <h3 className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">Diaspora Owner &amp; Accra Caretaker Custody Details</h3>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Overseas Owner Full Name">
                    <input className={`${inputClass} h-11 !py-2`} value={form.diaspora_owner_name} onChange={update('diaspora_owner_name')} />
                  </Field>
                  <Field label="Country of Residence">
                    <select className={`${inputClass} h-11 !py-2`} value={form.diaspora_country} onChange={changeInventoryDiasporaCountry}>
                      <option value="">Select country</option>
                      {Object.keys(DIASPORA_COUNTRIES).map((country) => <option key={country}>{country}</option>)}
                      <option>Ghana (+233)</option>
                    </select>
                  </Field>
                  <InternationalPhoneField
                    label="Overseas WhatsApp / Phone"
                    key={phoneCountryForResidence(form.diaspora_country) || 'gh'}
                    defaultCountry={phoneCountryForResidence(form.diaspora_country) || 'gh'}
                    value={form.diaspora_owner_phone}
                    onChange={(phone) => setForm((current) => ({ ...current, diaspora_owner_phone: phone }))}
                    compact
                  />
                  <Field label="Overseas Email">
                    <input className={`${inputClass} h-11 !py-2`} type="email" value={form.diaspora_owner_email} onChange={update('diaspora_owner_email')} />
                  </Field>
                  <Field label="Accra Local Caretaker Full Name">
                    <input className={`${inputClass} h-11 !py-2`} value={form.local_caretaker_name} onChange={update('local_caretaker_name')} />
                  </Field>
                  <GhanaPhoneField
                    label="Caretaker Ghana Phone"
                    value={form.local_caretaker_phone}
                    onChange={(phone) => setForm((current) => ({ ...current, local_caretaker_phone: phone }))}
                    compact
                  />
                  <Field label="Caretaker GhanaPostGPS">
                    <input className={`${inputClass} h-11 !py-2`} value={form.digital_address} onChange={update('digital_address')} />
                  </Field>
                </div>
              </section>
            </fieldset>
          </div>
        </div>
      </form>
    </section>
    </>}
    {!submissionsOnly && <>
    <section className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-lg shadow-black/30 sm:p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold uppercase tracking-wide text-white">Active Lot Inventory ({listed.length} Units)</h2></div><div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
      <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-slate-300 sm:w-40"><span>Lot location</span><select aria-label="Filter by lot location" className={`${inputClass} w-full min-w-0`} value={locationFilter} onChange={(event) => changeFilters(() => setLocationFilter(event.target.value))}><option value="All">All locations</option>{locations.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-slate-300 sm:w-40"><span>Vehicle status</span><select aria-label="Filter by vehicle status" className={`${inputClass} w-full min-w-0`} value={statusFilter} onChange={(event) => changeFilters(() => setStatusFilter(event.target.value))}><option value="All">All statuses</option>{vehicleStatuses.map((item) => <option key={item} value={item}>{item === 'Placed' ? 'Assigned' : item}</option>)}</select></label>
      <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={exportVehicles}>Export CSV</button>
    </div></div>
      {bulkError && <div className="mt-4"><Notice error>{bulkError}</Notice></div>}
      {bulkWarning && <div className="mt-4"><Notice>{bulkWarning}</Notice></div>}
      <div className="mt-4">
        <BulkActionBar
          itemCount={listed.length}
          itemLabel="lot vehicles"
          selectedCount={selectedVisibleVehicles.length}
          allSelected={allVisibleSelected}
          onToggleAll={toggleSelectAll}
          onClear={() => setSelectedIds(new Set())}
          onDelete={deleteSelectedVehicles}
          busy={deleting}
        />
      </div>
      {listed.length === 0 ? <p className="rounded-lg border border-slate-700 bg-[#080E1E] p-6 text-center text-sm text-slate-400">No lot vehicles found for these filters.</p> : <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{listed.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} selected={selectedIds.has(vehicle.id)} onToggleSelected={toggleVehicleSelected} onEdit={editVehicle} onDelete={handleDeletedVehicles} onRefresh={onRefresh} onUpdate={onUpdate} onWarning={setWarning} saving={busy || deleting} />)}</div>}
    </section>
    </>}
  </div>
}

export function VehicleCard({ vehicle, selected, onToggleSelected, onEdit, onDelete, onRefresh, onUpdate, onWarning, saving }) {
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const status = vehicle.status || 'Available'
  const displayStatus = status === 'Placed' ? 'Assigned' : status
  const driverRequirements = [
    vehicle.specs_summary,
    vehicle.insurance_tracker_terms,
    vehicle.has_form_c ? 'DVLA / Form C' : '',
    vehicle.has_commercial_insurance ? 'Commercial Insurance' : '',
    vehicle.has_gps_tracker ? 'GPS Tracker' : ''
  ].filter(Boolean)

  async function setStatus(status) {
    if (working || saving) return
    setWorking(true)
    setError('')
    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('vehicles')
        .update({ status })
        .eq('id', vehicle.id)
        .select('id')
      if (updateError) { setError(updateError.message); return }
      if (!updatedRows?.length) { setError('The vehicle was not found or could not be updated.'); return }
      onUpdate(vehicle.id, { status })
      onToggleSelected(vehicle.id, false)
      onRefresh()
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'The vehicle status could not be updated.')
    } finally {
      setWorking(false)
    }
  }

  function toggleStatus() {
    if (status === 'Placed') {
      setError('Placed vehicles must be unassigned in Driver Pipeline before their status can be changed.')
      return
    }
    setStatus(status === 'Available' ? 'Maintenance' : 'Available')
  }

  async function deleteVehicle() {
    if (working || saving) return
    if (!window.confirm("Permanently delete this vehicle from Lot Inventory?")) return
    setWorking(true)
    setError('')
    try {
      const { data: deletedRows, error: deleteError } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', vehicle.id)
        .select('id')
      if (deleteError) { setError(deleteError.message); return }
      if (!deletedRows?.length) { setError('The vehicle was not found or could not be deleted.'); return }

      onDelete([vehicle.id])
      onRefresh()
      let cleanupWarning = ''
      if (vehicle.photo_url) {
        const photoPath = vehiclePhotoObjectPath(vehicle.photo_url)
        if (!photoPath) {
          cleanupWarning = 'The vehicle was deleted, but its photo was not recognized as a vehicle-photos upload and could not be removed.'
        } else {
          try {
            const { error: photoError } = await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove([photoPath])
            if (photoError) cleanupWarning = `The vehicle was deleted, but its uploaded photo could not be removed: ${photoError.message}`
          } catch (photoError) {
            cleanupWarning = `The vehicle was deleted, but its uploaded photo could not be removed: ${photoError instanceof Error ? photoError.message : 'an unexpected error occurred.'}`
          }
        }
      }
      if (cleanupWarning) onWarning(cleanupWarning)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'The vehicle could not be deleted.')
    } finally {
      setWorking(false)
    }
  }

  return <article className="gold-rim min-w-0 overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 text-slate-100 shadow-xl shadow-black/20">
    <div className="flex items-start gap-3 p-4 pb-0">
      <label className="mt-1 flex shrink-0 cursor-pointer items-center" aria-label={`Select ${vehicle.car_model} ${vehicle.car_year}`}>
        <input className="accent-amber-500 h-4 w-4 rounded cursor-pointer" type="checkbox" checked={selected} onChange={(event) => onToggleSelected(vehicle.id, event.target.checked)} disabled={working || saving} />
      </label>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 break-words font-bold text-white">{vehicle.car_model} {vehicle.car_year}</h3>
          <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${status === 'Available' ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200' : status === 'Placed' ? 'border-cyan-400/35 bg-cyan-500/10 text-cyan-200' : 'border-amber-400/35 bg-amber-500/10 text-amber-200'}`}>{displayStatus}</span>
        </div>
        <p className="mt-1 break-words text-xs text-slate-400">Plate No. {vehicle.plate_or_chassis || vehicle.plate_number || 'Not recorded'} · {vehicle.lot_location || 'Zone not recorded'}</p>
        <p className="mt-1 break-words text-[11px] text-slate-500">{vehicle.owner_type || 'Commercial Dealership'} · {vehicle.vehicle_category || 'Compact Car'}</p>
      </div>
    </div>
    <div className="mx-4 mt-3">
      <FleetVehicleVisual name={vehicle.car_model || 'Fleet Vehicle'} category={vehicle.vehicle_category} className="w-full" />
    </div>
    <div className="p-4 pt-3 sm:p-5 sm:pt-3">
      <VehicleSpecStrip
        deposit={vehicle.initial_deposit}
        weeklyRate={vehicle.driver_all_in_weekly}
        term={vehicle.contract_duration_months}
        condition={vehicle.condition}
        weeklyLabel="Weekly"
      />
      <div className="mt-3 rounded-lg border border-slate-700 bg-[#080E1E] p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-amber-200">Driver Requirements</p>
        {driverRequirements.length
          ? <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-300">{driverRequirements.map((requirement) => <li key={requirement} className="break-words">{requirement}</li>)}</ul>
          : <p className="mt-1 text-xs text-slate-400">No driver requirements recorded yet.</p>}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-1">
        <button type="button" className={`${secondaryButtonClass} min-h-9 min-w-0 whitespace-nowrap px-1 text-[10px]`} onClick={() => onEdit(vehicle)} disabled={working || saving}>Update Terms</button>
        <button type="button" className={`${secondaryButtonClass} min-h-9 min-w-0 whitespace-nowrap px-1 text-[10px]`} onClick={toggleStatus} disabled={working || saving || status === 'Placed'} title={status === 'Placed' ? 'Unassign the vehicle in Driver Pipeline before toggling its status.' : undefined}>{working ? 'Updating…' : 'Toggle Status'}</button>
        <button type="button" className="inline-flex min-h-9 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-rose-400/40 bg-rose-500/10 px-1 text-[10px] font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50" onClick={deleteVehicle} disabled={working || saving}>
          <Trash2 size={14} aria-hidden="true" />Remove
        </button>
      </div>
      {error && <p role="alert" className="mt-2 break-words text-xs text-rose-200">{error}</p>}
    </div>
  </article>
}
