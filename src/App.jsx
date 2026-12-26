import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import SignatureCanvas from 'react-signature-canvas'
import { defaultCountries, FlagImage, parseCountry, usePhoneInput } from 'react-international-phone'
import {
  ArrowLeft, BadgeCheck, Bike, Calendar, CalendarDays, Camera, CarFront, Check, ChevronDown, ChevronRight,
  CircleCheck, Clock3, Copy, Download, Eye, ExternalLink, IdCard, LockKeyhole, Mail, MapPin, Phone, Plus, RefreshCw,
  ShieldCheck, Star, Sun, Trash2, UserRound, X, MessageCircle
} from 'lucide-react'
import { supabase, supabaseSetupMessage } from './supabase'

const GREATER_ACCRA_ZONES = {
  'West Accra': ['Weija', 'Gbawe', 'McCarthy Hill', 'Mallam', 'Bortianor', 'Kasoa'],
  'North & N1 Corridor': ['Achimota', 'Lapaz', 'Apenkwa', 'Dzorwulu', 'Dome', 'Haatso', 'Pokuase', 'Amasaman'],
  'East & Spintex Hub': ['East Legon', 'Airport Residential', 'Spintex', 'Madina', 'Adenta', 'Ashaley Botwe'],
  'Central & Coastal': ['Dansoman', 'Kaneshie', 'Circle', 'Osu', 'Labadi'],
  'Tema & Harbour Corridor': ['Tema (Comm. 1–25)', 'Sakumono', 'Lashibi', 'Ashaiman']
}
const GREATER_ACCRA_LOCATIONS = Object.values(GREATER_ACCRA_ZONES).flat()
const areas = GREATER_ACCRA_LOCATIONS
const DIASPORA_COUNTRIES = {
  'United Kingdom (+44)': { dial: '+44', postal: 'UK Postcode (e.g., CR0 1YB)', phone: '+44 7700 900077', note: 'Remote digital sign-off is accepted; DVLA Form C should remain with the Ghana caretaker.' },
  'United States (+1)': { dial: '+1', postal: 'State & ZIP Code (e.g., NY 10001)', phone: '+1 (555) 234-5678', note: 'Remote digital sign-off is accepted; DVLA Form C and key custody should remain with the Ghana caretaker.' },
  'Canada (+1)': { dial: '+1', postal: 'Province & Postal Code (e.g., ON M5V 2T6)', phone: '+1 (416) 555-0199', note: 'Remote digital sign-off is accepted; the Ghana caretaker must hold DVLA Form C and inspection authority.' },
  'Germany (+49)': { dial: '+49', postal: 'PLZ / Postal Code & City', phone: '+49 151 23456789', note: 'EU/UK-style remote sign-off is accepted; the Ghana caretaker holds DVLA Form C for operations.' },
  'Netherlands (+31)': { dial: '+31', postal: 'Postcode & City', phone: '+31 6 12345678', note: 'Remote digital sign-off is accepted; DVLA Form C remains with the designated Ghana caretaker.' },
  'Italy (+39)': { dial: '+39', postal: 'CAP / Postal Code & City', phone: '+39 320 1234567', note: 'Remote digital sign-off is accepted; the Ghana caretaker should hold DVLA Form C and custody documents.' },
  'France (+33)': { dial: '+33', postal: 'Code Postal & City', phone: '+33 6 12 34 56 78', note: 'EU/UK-style remote sign-off is accepted; the Ghana caretaker holds DVLA Form C for operations.' },
  'United Arab Emirates (+971)': { dial: '+971', postal: 'Emirate & P.O. Box', phone: '+971 50 123 4567', note: 'Remote digital sign-off is accepted; confirm the Ghana caretaker has DVLA Form C and inspection access.' },
  'South Africa (+27)': { dial: '+27', postal: 'Province & Postal Code', phone: '+27 82 123 4567', note: 'Remote digital sign-off is accepted; DVLA Form C remains with the Ghana caretaker.' },
  'Nigeria (+234)': { dial: '+234', postal: 'State & Postal Code', phone: '+234 801 234 5678', note: 'Remote digital sign-off is accepted; DVLA Form C remains with the Ghana caretaker.' },
  'Australia (+61)': { dial: '+61', postal: 'State & Postcode', phone: '+61 412 345 678', note: 'Remote digital sign-off is accepted; the Ghana caretaker must hold DVLA Form C and custody documents.' },
  'Other Overseas Country': { dial: '+', postal: 'Postal / ZIP Code & City', phone: '+<country code> ...', note: 'Remote digital sign-off is accepted; the Ghana caretaker must hold DVLA Form C and inspection authority.' }
}
const PREFERRED_PHONE_COUNTRIES = ['gh', 'gb', 'us', 'ca', 'de']
const PHONE_COUNTRY_DATA = defaultCountries.map((country) => {
  if (country[1] === 'gh') {
    return [country[0], country[1], country[2], { default: '.. ... ....', '/^0/': '... ... ....' }]
  }
  if (country[1] === 'gb' && typeof country[3] === 'string') {
    return [country[0], country[1], country[2], { default: country[3], '/^0/': `.${country[3]}` }]
  }
  return country
})
const SEARCHABLE_PHONE_COUNTRIES = PHONE_COUNTRY_DATA
  .map(parseCountry)
  .sort((left, right) => {
    const leftPriority = PREFERRED_PHONE_COUNTRIES.indexOf(left.iso2)
    const rightPriority = PREFERRED_PHONE_COUNTRIES.indexOf(right.iso2)
    if (leftPriority !== -1 || rightPriority !== -1) {
      if (leftPriority === -1) return 1
      if (rightPriority === -1) return -1
      if (leftPriority !== rightPriority) return leftPriority - rightPriority
    }
    return left.name.localeCompare(right.name)
  })
const licenseClasses = ['Class B', 'Class C', 'Class D', 'Class E', 'Class F']
const paymentChoices = ['Daily', 'Weekly', 'Monthly']
const locations = GREATER_ACCRA_LOCATIONS
const vehicleStatuses = ['Available', 'Reserved', 'Placed', 'Maintenance']
const vehicleFormStatuses = [
  { value: 'Available', label: 'Available' },
  { value: 'Placed', label: 'Assigned' },
  { value: 'Maintenance', label: 'Maintenance' }
]
const vehicleOwnerTrackOptions = [
  { value: 'company_fleet', label: 'Company Fleet' },
  { value: 'private_owner', label: 'Private Owner' },
  { value: 'diaspora_owner', label: 'Diaspora Owner' },
  { value: 'dealership', label: 'Dealership' }
]

function inventoryOwnerTrackValue(ownerType) {
  if (String(ownerType || '').includes('Diaspora')) return 'diaspora_owner'
  if (String(ownerType || '').includes('Private')) return 'private_owner'
  if (String(ownerType || '').includes('Company Fleet')) return 'company_fleet'
  return 'dealership'
}

function persistedInventoryOwnerType(ownerTrack, vehicleCategory) {
  if (ownerTrack === 'private_owner') {
    return vehicleCategory === 'Motorbike' ? 'Private Motorbike Owner (Ghana)' : 'Private Car Owner (Ghana)'
  }
  if (ownerTrack === 'diaspora_owner') return 'Diaspora / Overseas Vehicle Owner'
  if (ownerTrack === 'company_fleet') return 'Company Fleet'
  return 'Commercial Dealership / Lot'
}
const driverStatuses = ['All', 'Pending', 'Verified', 'Placed', 'Rejected']
const tabs = ['Driver Pipeline', 'Lot Inventory & Private Margin Calculator', 'Incoming Owner Submissions', 'Dealer Showcase & SOS']
const adminTabLabels = ['Pipeline', 'Inventory', 'Owner Submissions', 'Showcase & SOS']
const GHANA_CARD_BUCKET = 'ghana-card-photos'
const VEHICLE_PHOTO_BUCKET = 'vehicle-photos'
const DRIVER_AVATAR_BUCKET = 'driver-avatars'
const REMITTANCE_RECORD_TYPE = 'ibis-driver-weekly-remittance'
const REMITTANCE_STATUSES = ['Pending Verification', 'Verified Paid', 'Flagged']
const REMITTANCE_NETWORKS = ['MTN MoMo', 'Telecel Cash', 'AT Money', 'Bank Transfer']
const REMITTANCE_HISTORY_KEY_PREFIX = 'ibis_weekly_remittance_history_'
const GUARANTOR_VERIFICATION_MARKER = '\n[IBIS_GUARANTOR_VERIFICATIONS]\n'
const ANY_AVAILABLE_VEHICLE = 'Any Available Compact Vehicle'
const DRIVER_PORTAL_PATH = '/driver-portal'
const AppShellContext = createContext({
  session: null,
  portalDriver: null,
  setPortalDriver: () => {},
  installAvailable: false,
  installPromptAvailable: false,
  installApp: async () => {},
  signOutEverywhere: async () => {}
})
const FLEET_CATEGORIES = ['All Fleet', 'Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)']
const FLEET_CONDITIONS = ['Brand New', 'Slightly Used']
const STANDARD_FLEET_CATALOG = [
  { name: 'Toyota Vitz', category: 'Compact Car', condition: 'Slightly Used', specs: '1.0L/1.3L Petrol • ~18 km/L • Auto • Ice-Cold AC • 5-Seater' },
  { name: 'Hyundai i10', category: 'Compact Car', condition: 'Slightly Used', specs: '1.1L Petrol • ~19 km/L • Auto/Manual • AC' },
  { name: 'Suzuki Swift', category: 'Compact Car', condition: 'Slightly Used', specs: '1.2L DualJet • ~20 km/L • Auto • AC' },
  { name: 'Kia Morning / Picanto', category: 'Compact Car', condition: 'Slightly Used', specs: '1.0L • ~19 km/L • Auto • AC' },
  { name: 'Suzuki Alto / S-Presso', category: 'Compact Car', condition: 'Slightly Used', specs: '1.0L • ~22 km/L • Manual/Auto • AC' },
  { name: 'Toyota Yaris', category: 'Compact Car', condition: 'Slightly Used', specs: '1.3L/1.5L Petrol • ~17 km/L • Auto • Ice-Cold AC' },
  { name: 'Hyundai Grand i10 Sedan', category: 'Compact Car', condition: 'Slightly Used', specs: '1.2L Petrol • ~18 km/L • Auto • Extra Boot Space' },
  { name: 'Toyota Corolla', category: 'Compact Car', condition: 'Slightly Used', specs: '1.8L Petrol • ~15 km/L • Auto • Executive Comfort' },
  { name: 'Honda Fit / Jazz', category: 'Compact Car', condition: 'Slightly Used', specs: '1.3L i-VTEC • ~19 km/L • Auto • Spacious Cabin' },
  { name: 'Nissan Note', category: 'Compact Car', condition: 'Slightly Used', transmission: 'Automatic', specs: '1.2L Petrol • ~20 km/L • Auto • AC' },
  { name: 'Hyundai Elantra', category: 'Compact Car', condition: 'Slightly Used', specs: '1.6L Petrol • ~15 km/L • Auto • Comfort Sedan' },
  { name: 'Kia Rio', category: 'Compact Car', condition: 'Slightly Used', specs: '1.4L Petrol • ~17 km/L • Auto • AC' },
  { name: 'BYD Seagull', category: 'Electric Vehicle (EV)', condition: 'Slightly Used', specs: '30–38 kWh Blade Battery • ~305–405 km range • Fast Charge • Zero Petrol Cost' },
  { name: 'Wuling Bingo EV', category: 'Electric Vehicle (EV)', condition: 'Slightly Used', specs: '31.9 kWh • ~333 km range • Auto • AC' },
  { name: 'Nissan Leaf', category: 'Electric Vehicle (EV)', condition: 'Slightly Used', specs: '40 kWh • ~270 km range • Auto • AC' },
  { name: 'BYD Dolphin', category: 'Electric Vehicle (EV)', condition: 'Slightly Used', specs: '44.9 kWh Blade Battery • ~405 km range • Fast Charge' },
  { name: 'Geely Geometry E', category: 'Electric Vehicle (EV)', condition: 'Slightly Used', specs: '39.4 kWh • ~380 km range • Auto • AC' },
  { name: 'Haojue 115 / 125', category: 'Motorbike', condition: 'Slightly Used', specs: '115cc–125cc 4-Stroke • Ultra-Low Fuel • Heavy-Duty Rear Rack' },
  { name: 'Boxer BM150', category: 'Motorbike', condition: 'Slightly Used', specs: '150cc 4-Stroke • High Torque for Accra Hills & Deliveries' },
  { name: 'Apsonic AP150', category: 'Motorbike', condition: 'Slightly Used', specs: '150cc Commercial • Rugged Suspension' },
  { name: 'Haojue HJ150 / 190', category: 'Motorbike', condition: 'Slightly Used', specs: '150cc–190cc • High Torque • Heavy-Duty Frame' },
  { name: 'Royal 150 Commercial', category: 'Motorbike', condition: 'Slightly Used', specs: '150cc 4-Stroke • Low Fuel Consumption' },
  { name: 'Lifan / Sanya 150 Delivery', category: 'Motorbike', condition: 'Slightly Used', specs: '150cc • Reinforced Carrier Rack' }
]

const FLEET_VEHICLE_IMAGES = {
  'Toyota Vitz': '/vehicles/compact-hatch.png',
  'Hyundai i10': '/vehicles/compact-hatch.png',
  'Suzuki Swift': '/vehicles/compact-hatch.png',
  'Kia Morning / Picanto': '/vehicles/compact-hatch.png',
  'Suzuki Alto / S-Presso': '/vehicles/compact-hatch.png',
  'Honda Fit / Jazz': '/vehicles/compact-hatch.png',
  'Nissan Note': '/vehicles/compact-hatch.png',
  'Any Available Compact Car': '/vehicles/compact-hatch.png',
  'Hyundai Grand i10 Sedan': '/vehicles/compact-sedan.png',
  'Toyota Corolla': '/vehicles/compact-sedan.png',
  'Toyota Yaris': '/vehicles/compact-sedan.png',
  'Hyundai Elantra': '/vehicles/compact-sedan.png',
  'Kia Rio': '/vehicles/compact-sedan.png',
  'BYD Seagull': '/vehicles/ev-seagull.png',
  'Wuling Bingo EV': '/vehicles/ev-seagull.png',
  'Any Available EV': '/vehicles/ev-seagull.png',
  'Any Available Electric Vehicle (EV)': '/vehicles/ev-seagull.png',
  'BYD Dolphin': '/vehicles/ev-dolphin.png',
  'Geely Geometry E': '/vehicles/ev-dolphin.png',
  'Nissan Leaf': '/vehicles/ev-leaf.png',
  'Haojue 115 / 125': '/vehicles/bike-haojue125.png',
  'Any Available Work & Pay Motorbike': '/vehicles/bike-haojue125.png',
  'Boxer BM150': '/vehicles/bike-boxer150.png',
  'Apsonic AP150': '/vehicles/bike-apsonic150.png',
  'Royal 150 Commercial': '/vehicles/bike-apsonic150.png',
  'Haojue HJ150 / 190': '/vehicles/bike-hj150.png',
  'Lifan / Sanya 150 Delivery': '/vehicles/bike-hj150.png'
}

function FleetVehicleVisual({ name = '', category = '', className = '' }) {
  const vehicleName = String(name || '')
  const normalizedName = vehicleName.toLocaleLowerCase()
  const matchingModel = Object.entries(FLEET_VEHICLE_IMAGES).find(([model]) => (
    !model.startsWith('Any Available') && normalizedName.includes(model.toLocaleLowerCase())
  ))
  const image = FLEET_VEHICLE_IMAGES[vehicleName]
    || matchingModel?.[1]
    || (vehicleName.startsWith('Any Available') && category === 'Electric Vehicle (EV)' ? '/vehicles/ev-seagull.png' : null)
    || (vehicleName.startsWith('Any Available') && category === 'Motorbike' ? '/vehicles/bike-haojue125.png' : null)
    || (vehicleName.startsWith('Any Available') ? '/vehicles/compact-hatch.png' : null)
    || '/vehicles/compact-hatch.png'

  return (
    <div className={`h-40 w-full flex items-center justify-center rounded-xl bg-gradient-to-b from-[#0b0f19]/60 to-[#060911] sm:h-44 ${className}`}>
      <img src={image} alt={`${vehicleName || 'Fleet vehicle'} visual`} className="h-full w-[88%] max-w-[280px] object-contain [mask-image:radial-gradient(ellipse_at_center,black_68%,transparent_95%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_68%,transparent_95%)]" />
    </div>
  )
}

const VEHICLE_INVENTORY_FALLBACK_MESSAGE = 'Live vehicle inventory is temporarily unavailable. You can still choose the general compact-vehicle option.'
const IBIS_WHATSAPP_NUMBER = '233592867978'
const APPLY_SUPPORT_WHATSAPP_URL = 'https://wa.me/233592867978?text=Hello%20Ibis%20Mobility%20%26%20Fleet%20Services%2C%20I%20have%20a%20question%20about%20applying%20for%20a%20Work%20%26%20Pay%20vehicle.'
const money = (value) => Number(value || 0).toLocaleString('en-GH')
const ghanaCardPattern = /^GHA-\d{9}-\d$/
const TRAFFITECH_CAMERA_FALLBACKS = [
  { id: 'fallback-densu-weija', location_name: 'Densu River Bridge Weija Junction', corridor: 'Weija / N1', latitude: 5.5542, longitude: -0.3358, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-mallam-n1', location_name: 'Mallam Junction N1', corridor: 'Mallam / N1', latitude: 5.5736, longitude: -0.2839, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-kasoa-tollbooth', location_name: 'Kasoa Tollbooth/Highway', corridor: 'Kasoa Highway', latitude: 5.5345, longitude: -0.4168, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-apenkwa-n1', location_name: 'Apenkwa Interchange N1', corridor: 'Apenkwa / N1', latitude: 5.6052, longitude: -0.2367, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-achimota-n1', location_name: 'Achimota Overhead N1', corridor: 'Achimota / N1', latitude: 5.6194, longitude: -0.2278, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-fiesta-dzorwulu', location_name: 'Fiesta Royal / Dzorwulu N1', corridor: 'Dzorwulu / N1', latitude: 5.6115, longitude: -0.2055, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-liberation-airport', location_name: 'Liberation Road Airport', corridor: 'Airport / Liberation Road', latitude: 5.6037, longitude: -0.1745, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-ring-road-central', location_name: 'Ring Road Central', corridor: 'Ring Road Central', latitude: 5.5689, longitude: -0.2064, speed_limit_kmh: 50, verified: true }
]

function haversineDistanceMeters(firstLatitude, firstLongitude, secondLatitude, secondLongitude) {
  const radians = (degrees) => degrees * Math.PI / 180
  const latitudeDelta = radians(secondLatitude - firstLatitude)
  const longitudeDelta = radians(secondLongitude - firstLongitude)
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(firstLatitude)) * Math.cos(radians(secondLatitude)) * Math.sin(longitudeDelta / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc))
}

function mergeTraffitechCameras(remoteCameras) {
  const camerasByLocation = new Map(
    TRAFFITECH_CAMERA_FALLBACKS.map((camera) => [camera.location_name.trim().toLocaleLowerCase(), camera])
  )
  remoteCameras.forEach((camera) => camerasByLocation.set(camera.location_name.trim().toLocaleLowerCase(), camera))
  return [...camerasByLocation.values()]
}

const GREATER_ACCRA_RADAR_SECTORS = [
  { id: 'weija', label: 'Weija-Gbawe / McCarthy Hill', match: /weija|mccarthy/i },
  { id: 'n1', label: 'N1 George Walker Bush Hwy', match: /n1|george walker bush|apenkwa|achimota|mallam/i },
  { id: 'tema-motorway', label: 'Tema Motorway', match: /tema|motorway/i },
  { id: 'spintex', label: 'Spintex Rd', match: /spintex/i },
  { id: 'circle', label: 'Circle Interchange', match: /circle|ring road central/i },
  { id: '37-military', label: '37 Military Hospital', match: /37 military|military hospital/i }
]

function driverPortraitImage(gender, portraitKey) {
  const styles = { '1': 'locs', '2': 'afro', '3': 'rider', locs: 'locs', afro: 'afro', rider: 'rider' }
  const normalizedGender = String(gender || '').toLocaleLowerCase()
  const selection = String(portraitKey || '').split('-').pop()
  const style = styles[selection]
  return ['female', 'male'].includes(normalizedGender) && style
    ? `/avatars/${normalizedGender}-${style}.png`
    : null
}

function playCameraProximityChime(audioContext) {
  if (!audioContext || audioContext.state !== 'running') return false
  const now = audioContext.currentTime
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(880, now)
  oscillator.frequency.setValueAtTime(660, now + 0.13)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(now)
  oscillator.stop(now + 0.35)
  return true
}

function showFloatingToast(message) {
  window.dispatchEvent(new CustomEvent('ibis-toast', { detail: message }))
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M21.35 12.21c0-.71-.06-1.24-.19-1.78H12v3.41h5.37a4.6 4.6 0 0 1-1.98 3.02v2.44h3.2c1.88-1.73 2.76-4.28 2.76-7.09z" />
      <path fill="#34A853" d="M12 21.75c2.67 0 4.9-.88 6.53-2.45l-3.2-2.44c-.88.59-2.02.96-3.33.96-2.57 0-4.75-1.73-5.53-4.09H3.18v2.52A9.74 9.74 0 0 0 12 21.75z" />
      <path fill="#FBBC05" d="M6.47 13.73A5.86 5.86 0 0 1 6.16 12c0-.6.1-1.18.31-1.73V7.75H3.18A9.73 9.73 0 0 0 2.25 12c0 1.55.37 3.02 1.02 4.25l3.2-2.52z" />
      <path fill="#EA4335" d="M12 6.18c1.45 0 2.76.5 3.79 1.48l2.85-2.85A9.7 9.7 0 0 0 12 2.25 9.74 9.74 0 0 0 3.18 7.75l3.29 2.52C7.25 7.91 9.43 6.18 12 6.18z" />
    </svg>
  )
}

function vehicleSummary(vehicle) {
  if (!vehicle) return ANY_AVAILABLE_VEHICLE
  const year = vehicle.car_year ?? ''
  const model = vehicle.car_model || 'Fleet Vehicle'
  const transmission = vehicle.transmission || 'Automatic'
  return [year, model, '—', transmission].filter(Boolean).join(' ').replace(' — ', ' — ')
}

function vehiclePhotoObjectPath(photoUrl) {
  if (!photoUrl) return ''
  try {
    const pathname = new URL(photoUrl).pathname
    const prefix = `/storage/v1/object/public/${VEHICLE_PHOTO_BUCKET}/`
    if (!pathname.startsWith(prefix)) return ''
    return decodeURIComponent(pathname.slice(prefix.length))
  } catch {
    return ''
  }
}

function driverAvatarObjectPath(photoUrl) {
  if (!photoUrl) return ''
  try {
    const pathname = new URL(photoUrl).pathname
    const prefix = `/storage/v1/object/public/${DRIVER_AVATAR_BUCKET}/`
    if (!pathname.startsWith(prefix)) return ''
    return decodeURIComponent(pathname.slice(prefix.length))
  } catch {
    return ''
  }
}

function isMissingColumnError(error, columns) {
  const message = `${error?.message || ''} ${error?.details || ''}`.toLowerCase()
  return ['PGRST204', '42703'].includes(error?.code) && columns.some((column) => message.includes(column))
}

function normalizeGhanaPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.startsWith('0')) return `233${digits.slice(1)}`
  return digits
}

function isValidGhanaPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  const local = digits.startsWith('233') ? `0${digits.slice(3)}` : digits
  const allowedPrefixes = new Set(['020', '024', '025', '026', '027', '050', '053', '054', '055', '056', '057', '059'])
  return /^0\d{9}$/.test(local)
    && allowedPrefixes.has(local.slice(0, 3))
    && !/^(\d)\1{6}$/.test(local.slice(3))
}

function parseDriverAdminNotes(value) {
  const rawNotes = String(value || '')
  const markerIndex = rawNotes.lastIndexOf(GUARANTOR_VERIFICATION_MARKER)
  if (markerIndex === -1) return { notes: rawNotes, verifications: {} }

  try {
    const savedVerifications = JSON.parse(rawNotes.slice(markerIndex + GUARANTOR_VERIFICATION_MARKER.length))
    const verifications = {}
    ;[1, 2].forEach((number) => {
      const verification = savedVerifications?.[number]
      if (verification?.verified === true && Number.isFinite(Date.parse(verification.verifiedAt))) {
        verifications[number] = { verified: true, verifiedAt: verification.verifiedAt }
      }
    })
    return {
      notes: rawNotes.slice(0, markerIndex).replace(/\s+$/, ''),
      verifications
    }
  } catch {
    return { notes: rawNotes, verifications: {} }
  }
}

function serializeDriverAdminNotes(notes, verifications) {
  const noteText = String(notes || '').replace(/\s+$/, '')
  const persistedVerifications = {}
  ;[1, 2].forEach((number) => {
    const verification = verifications?.[number]
    if (verification?.verified === true && Number.isFinite(Date.parse(verification.verifiedAt))) {
      persistedVerifications[number] = { verified: true, verifiedAt: verification.verifiedAt }
    }
  })
  if (!Object.keys(persistedVerifications).length) return noteText
  return `${noteText}${GUARANTOR_VERIFICATION_MARKER}${JSON.stringify(persistedVerifications)}`
}

function driverRemittanceHistoryKey(driverId) {
  return `${REMITTANCE_HISTORY_KEY_PREFIX}${driverId}`
}

function readDriverRemittanceHistory(driverId) {
  const savedHistory = window.localStorage.getItem(driverRemittanceHistoryKey(driverId))
  if (!savedHistory) return []
  const history = JSON.parse(savedHistory)
  if (!Array.isArray(history)) throw new Error('Saved remittance history is not a valid list.')
  return history.filter((record) => record && String(record.driverId) === String(driverId))
}

function writeDriverRemittanceHistory(driverId, history) {
  window.localStorage.setItem(driverRemittanceHistoryKey(driverId), JSON.stringify(history))
}

function remittanceProofMetadata(proof, status, version, statusUpdatedAt = '') {
  return {
    recordType: REMITTANCE_RECORD_TYPE,
    paymentId: String(proof.paymentId),
    driverId: String(proof.driverId),
    driverName: String(proof.driverName || ''),
    driverPhone: String(proof.driverPhone || ''),
    paymentNetwork: String(proof.paymentNetwork || ''),
    transactionReference: String(proof.transactionReference || ''),
    amountPaid: String(proof.amountPaid),
    status,
    submittedAt: String(proof.submittedAt),
    version: String(version),
    statusUpdatedAt
  }
}

function remittanceProofFromStorageObject(file) {
  const metadata = file?.metadata
  if (metadata?.recordType !== REMITTANCE_RECORD_TYPE || !metadata.paymentId || !file.name) return null
  const amountPaid = Number(metadata.amountPaid)
  if (!Number.isFinite(amountPaid) || amountPaid <= 0) return null
  return {
    paymentId: String(metadata.paymentId),
    driverId: String(metadata.driverId || ''),
    driverName: String(metadata.driverName || 'Driver'),
    driverPhone: String(metadata.driverPhone || ''),
    paymentNetwork: String(metadata.paymentNetwork || 'Unknown'),
    transactionReference: String(metadata.transactionReference || ''),
    amountPaid,
    status: REMITTANCE_STATUSES.includes(metadata.status) ? metadata.status : 'Pending Verification',
    submittedAt: String(metadata.submittedAt || file.created_at || ''),
    version: Math.max(1, Number(metadata.version) || 1),
    statusUpdatedAt: String(metadata.statusUpdatedAt || ''),
    receiptPath: file.name,
    receiptUrl: ''
  }
}

function formatDayMonth(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

function isValidE164PhoneNumber(phone) {
  return /^\+[1-9]\d{7,14}$/.test(String(phone || '').trim())
}

function isDisposableEmail(email) {
  const domain = String(email || '').trim().toLowerCase().split('@').pop()
  return new Set(['ddd.com', 'test.com', 'example.com', 'mailinator.com', 'tempmail.com', 'yopmail.com', '10minutemail.com']).has(domain)
}

function initialBearingDegrees(firstLatitude, firstLongitude, secondLatitude, secondLongitude) {
  const radians = (degrees) => degrees * Math.PI / 180
  const y = Math.sin(radians(secondLongitude - firstLongitude)) * Math.cos(radians(secondLatitude))
  const x = Math.cos(radians(firstLatitude)) * Math.sin(radians(secondLatitude))
    - Math.sin(radians(firstLatitude)) * Math.cos(radians(secondLatitude)) * Math.cos(radians(secondLongitude - firstLongitude))
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
}

function normalizeInternationalWhatsApp(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) return `233${digits.slice(1)}`
  return digits
}

function csvCell(value) {
  let text = String(value ?? '')
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(filename, rows) {
  const contents = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function compressImage(file, maxDimension = 800) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
      const width = Math.round(image.naturalWidth * scale)
      const height = Math.round(image.naturalHeight * scale)
      URL.revokeObjectURL(objectUrl)
      if (!width || !height) { reject(new Error('The selected image could not be read.')); return }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) { reject(new Error('Image compression is unavailable in this browser.')); return }
      context.drawImage(image, 0, 0, width, height)
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('The selected image could not be compressed.')); return }
        resolve(blob)
      }, 'image/jpeg', 0.82)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('The selected image could not be read. Choose a valid image file.'))
    }
    image.src = objectUrl
  })
}

async function removeGhanaCardPhoto(path) {
  if (!supabase || !path) return ''
  try {
    const { error } = await supabase.storage.from(GHANA_CARD_BUCKET).remove([path])
    return error?.message || ''
  } catch (removeError) {
    return removeError instanceof Error ? removeError.message : 'an unexpected error occurred.'
  }
}

async function removeDriverAvatar(photoUrl) {
  if (!supabase || !photoUrl) return ''
  const path = driverAvatarObjectPath(photoUrl)
  if (!path) return 'the profile photo URL was not recognized as a driver-avatars upload.'
  try {
    const { error } = await supabase.storage.from(DRIVER_AVATAR_BUCKET).remove([path])
    return error?.message || ''
  } catch (removeError) {
    return removeError instanceof Error ? removeError.message : 'an unexpected error occurred.'
  }
}

function Shell({ title, children, back }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, portalDriver, installPromptAvailable, installApp, signOutEverywhere } = useContext(AppShellContext)
  const logoTaps = useRef({ count: 0, lastAt: 0 })
  const [showInstallHelp, setShowInstallHelp] = useState(false)

  useEffect(() => {
    document.title = `${title} | Ibis Mobility & Fleet Services`
  }, [title])

  function handleSecretLogoTap() {
    const now = Date.now()
    const taps = logoTaps.current
    if (!taps.lastAt || now - taps.lastAt > 4000) {
      logoTaps.current = { count: 1, lastAt: now }
      return
    }
    taps.count += 1
    taps.lastAt = now
    if (taps.count >= 9) {
      logoTaps.current = { count: 0, lastAt: 0 }
      navigate('/admin')
    }
  }

  async function handleSignOut() {
    try {
      await signOutEverywhere()
    } catch (signOutError) {
      showFloatingToast(signOutError instanceof Error ? `Sign out failed: ${signOutError.message}` : 'Sign out failed. Please try again.')
    }
  }

  function navLinkClass(path) {
    const active = location.pathname === path
    return `inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg px-0.5 py-1.5 text-[10px] font-semibold transition sm:px-2 sm:text-xs ${active ? 'bg-amber-400/10 text-amber-200' : 'text-slate-200 hover:bg-white/5 hover:text-amber-100'}`
  }

  return (
    <div className="app-shell">
      <header className="app-header relative overflow-hidden text-white shadow-lg">
        <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-200" />
        <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="flex min-w-0 shrink-0 items-center">
            {back}
            <button type="button" onClick={handleSecretLogoTap} className="flex min-w-0 shrink-0 items-center gap-2 focus-visible:drop-shadow-[0_0_8px_rgba(245,158,11,0.65)]" aria-label="Ibis Mobility & Fleet Services">
              <img className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_16px_32px_rgba(245,158,11,0.22)]" src="/ibis-emblem-5d.png" alt="" />
              <span className="flex min-w-0 flex-col text-left leading-tight">
                <span className="whitespace-nowrap text-sm font-bold tracking-wide text-white sm:text-base">IBIS MOBILITY &amp; FLEET SERVICES</span>
                <span className="whitespace-nowrap text-[10px] uppercase tracking-[0.22em] text-amber-400/80">WORK-AND-PAY | ACCRA</span>
              </span>
            </button>
          </div>
          {title !== 'Executive Ownership' && title !== 'Driver Portal' && (
            <div className="hidden min-w-0 items-center gap-3 rounded-full border border-white/15 bg-white/5 px-4 py-2 lg:flex">
              <span className="h-2 w-2 rounded-full bg-goldfleet shadow-[0_0_10px_#F59E0B]" />
              <h1 className="text-sm font-semibold tracking-wide text-slate-100">{title}</h1>
            </div>
          )}
          <nav className="flex min-w-0 items-center justify-between gap-1 lg:justify-end lg:gap-1.5" aria-label="Main navigation">
            <Link className={navLinkClass('/')} to="/">Home</Link>
            <Link className={navLinkClass('/apply')} to="/apply">Apply to Drive</Link>
            <Link className={navLinkClass('/list-vehicle')} to="/list-vehicle">List Asset</Link>
            <Link className={navLinkClass('/driver-portal')} to="/driver-portal">Driver Portal</Link>
            <div className="relative shrink-0">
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
                aria-controls={showInstallHelp ? 'install-help' : undefined}
                aria-label="Install App"
                className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-3 py-1.5 text-[10px] font-semibold text-slate-950 transition hover:brightness-110 sm:gap-1.5 sm:px-4 sm:text-xs"
              >
                <Download className="hidden sm:block" size={13} aria-hidden="true" />
                Install App
              </button>
              {showInstallHelp && <span id="install-help" role="status" aria-live="polite" className="absolute right-0 top-full z-[80] mt-2 w-64 rounded-xl border border-amber-400/30 bg-[#080E1E]/95 px-3 py-2.5 text-left text-xs font-medium text-amber-100 shadow-xl backdrop-blur-xl">Tap Browser Menu -&gt; Install App / Add to Home Screen</span>}
            </div>
            {(session?.user || portalDriver || session?.user?.app_metadata?.role === 'operations_admin') && (
              <button type="button" onClick={handleSignOut} className={title === 'Driver Portal'
                ? 'inline-flex min-h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/40 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20'
                : 'ml-0.5 inline-flex min-h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-1.5 text-[10px] font-semibold text-amber-300 transition hover:bg-amber-500/20 sm:ml-1 sm:px-3 sm:text-xs'}>
                Sign Out
              </button>
            )}
          </nav>
        </div>
      </header>
      {children}
      <footer className="concierge-bar fixed inset-x-0 bottom-0 z-[70] border-t border-amber-400/20 bg-[#090d16]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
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
      </footer>
    </div>
  )
}

function Notice({ children, error = false }) {
  return <div role={error ? 'alert' : 'status'} className={`rounded-xl border p-4 text-sm ${error ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>{children}</div>
}

function VehicleThumbnail({ photoUrl, alt, className = '' }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-xl border border-amber-500/25 bg-slate-900 ${className}`}>
      {photoUrl && !failed
        ? <img className="h-full w-full object-cover" src={photoUrl} alt={alt} onError={() => setFailed(true)} />
        : <CarFront className="text-amber-400" size={40} aria-hidden="true" />}
    </div>
  )
}

function VehicleSpecStrip({ deposit, weeklyRate, monthlyRate, term, condition, weeklyLabel = 'Weekly Rate' }) {
  const hasValue = (value) => value !== null && value !== undefined && value !== ''
  const metrics = [
    { label: 'Deposit', value: hasValue(deposit) ? `GHS ${money(deposit)}` : '—' },
    {
      label: weeklyLabel,
      value: hasValue(weeklyRate) ? `GHS ${money(weeklyRate)}` : '—',
      detail: hasValue(monthlyRate) ? `GHS ${money(monthlyRate)}/mo` : ''
    },
    { label: 'Term', value: hasValue(term) ? `${term} Months` : '—' },
    { label: 'Condition', value: hasValue(condition) ? condition : '—' }
  ]

  return (
    <dl aria-label="Vehicle specifications" className="mt-4 grid w-full grid-cols-4 gap-1">
      {metrics.map(({ label, value, detail }) => (
        <div key={label} className="min-w-0 overflow-hidden rounded-lg border border-amber-400/20 bg-black/20 px-1 py-2 text-center">
          <dt className="truncate text-[8px] font-bold uppercase tracking-wide text-amber-200">{label}</dt>
          <dd className="mt-1 truncate text-[9px] font-black tabular-nums text-white" title={value}>{value}</dd>
          {detail && <dd className="truncate text-[8px] font-semibold tabular-nums text-amber-200" title={detail}>{detail}</dd>}
        </div>
      ))}
    </dl>
  )
}

function VehicleTrustBullets() {
  return (
    <ul className="mt-4 grid w-full gap-1.5 text-[9px] font-semibold leading-tight text-amber-100 sm:text-[11px]">
      {['GPS Perimeter Shield', 'Scheduled Maintenance', 'Rent-to-Own Ownership'].map((feature) => (
        <li key={feature} className="flex items-center gap-1.5 whitespace-nowrap">
          <Check size={12} className="shrink-0 text-amber-300" aria-hidden="true" />
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  )
}

function Field({ label, children, icon: Icon, labelClassName = 'text-slateink' }) {
  return <label className={`block text-sm font-semibold ${labelClassName}`}><span className="flex items-center gap-2">{Icon && <Icon aria-hidden="true" size={16} className="text-amberfleet" />}{label}</span><div className="mt-1.5">{children}</div></label>
}

const inputClass = 'w-full rounded-xl border border-slate-700 bg-[#080E1E] px-4 py-3 text-white shadow-inner outline-none transition-all placeholder:text-slate-500 hover:border-slate-600 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25'
const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 py-3 font-bold tracking-wide text-slate-950 shadow-lg shadow-amber-500/25 transition-all hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100'
const secondaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-sm font-semibold text-slate-200 shadow-sm transition-all hover:border-slate-500 hover:bg-slate-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100'
const adminNotesButtonClass = 'inline-flex items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-100 shadow-sm transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-500/40 disabled:cursor-not-allowed disabled:opacity-50'
const deleteButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-400/40 disabled:cursor-not-allowed disabled:opacity-50'
const idReviewButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-amber-400 shadow-sm transition-colors hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50'

function ghanaNationalPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  const withoutCountryCode = digits.startsWith('233') ? digits.slice(3) : digits
  return withoutCountryCode.startsWith('0') ? withoutCountryCode.slice(1) : withoutCountryCode
}

function ghanaPhoneE164(phone) {
  const national = ghanaNationalPhoneNumber(phone)
  return national ? `+233${national}` : ''
}

function phoneCountryFromNumber(value, preferredCountry = '') {
  const raw = String(value || '').trim()
  if (!raw.startsWith('+')) return null
  const digits = raw.replace(/\D/g, '')
  return SEARCHABLE_PHONE_COUNTRIES.reduce((match, country) => {
    if (!digits.startsWith(country.dialCode)) return match
    return !match
      || country.dialCode.length > match.dialCode.length
      || (country.dialCode.length === match.dialCode.length && country.iso2 === preferredCountry)
      ? country
      : match
  }, null)
}

function phoneNationalDigits(value, defaultCountry = 'gh') {
  const raw = String(value || '').trim()
  let digits = raw.replace(/\D/g, '')
  let countryIso2 = defaultCountry
  if (!digits) return ''
  if (raw.startsWith('+')) {
    const country = phoneCountryFromNumber(raw, defaultCountry)
    if (country) {
      digits = digits.slice(country.dialCode.length)
      countryIso2 = country.iso2
    }
  } else {
    const country = SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === defaultCountry)
    if (country && digits.startsWith(country.dialCode)) digits = digits.slice(country.dialCode.length)
  }
  return digits.startsWith('0') && countryIso2 !== 'it' ? digits.slice(1) : digits
}

function normalizePhoneInputValue(value, defaultCountry = 'gh') {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const country = (raw.startsWith('+') && phoneCountryFromNumber(raw, defaultCountry))
    || SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === defaultCountry)
    || SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === 'gh')
  const national = phoneNationalDigits(raw, country.iso2)
  return national ? `+${country.dialCode}${national}` : ''
}

function phoneValueForCountry(value, countryIso2) {
  const country = SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === countryIso2)
  if (!country) return ''
  const national = phoneNationalDigits(value, countryIso2)
  return national ? `+${country.dialCode}${national}` : ''
}

function phoneCountryForResidence(residence) {
  const name = String(residence || '').replace(/\s*\(\+\d+\)\s*$/, '').trim().toLowerCase()
  return SEARCHABLE_PHONE_COUNTRIES.find((country) => country.name.toLowerCase() === name)?.iso2 || ''
}

function SearchablePhoneInput({ label, value, onChange, defaultCountry = 'gh', required = false, compact = false }) {
  const inputId = useId()
  const dropdownId = `${inputId}-countries`
  const containerRef = useRef(null)
  const selectorRef = useRef(null)
  const searchRef = useRef(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [preferredCountry, setPreferredCountry] = useState(defaultCountry)
  const normalizedValue = normalizePhoneInputValue(value, preferredCountry)
  const {
    inputValue,
    country,
    setCountry,
    handlePhoneValueChange,
    inputRef
  } = usePhoneInput({
    defaultCountry,
    countries: PHONE_COUNTRY_DATA,
    value: normalizedValue,
    disableDialCodeAndPrefix: true,
    disableDialCodePrefill: true,
    onChange: ({ phone, country: selectedCountry }) => {
      setPreferredCountry(selectedCountry.iso2)
      onChange(normalizePhoneInputValue(phone, selectedCountry.iso2))
    }
  })

  useEffect(() => setPreferredCountry(defaultCountry), [defaultCountry])

  useEffect(() => {
    if (dropdownOpen) searchRef.current?.focus()
  }, [dropdownOpen])

  useEffect(() => {
    if (!dropdownOpen) return undefined
    function closeOnOutsidePointer(event) {
      if (!containerRef.current?.contains(event.target)) setDropdownOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
        selectorRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [dropdownOpen])

  const query = search.trim().toLowerCase()
  const filteredCountries = SEARCHABLE_PHONE_COUNTRIES.filter((option) => (
    !query
    || option.name.toLowerCase().includes(query)
    || `+${option.dialCode}`.includes(query)
    || option.dialCode.startsWith(query.replace(/^\+/, ''))
  ))
  const selectedCountry = SEARCHABLE_PHONE_COUNTRIES.find((option) => option.iso2 === country.iso2) || SEARCHABLE_PHONE_COUNTRIES[0]
  const heightClass = compact ? 'h-11' : 'h-12'

  function chooseCountry(nextCountry) {
    setPreferredCountry(nextCountry.iso2)
    setCountry(nextCountry.iso2, { focusOnInput: false })
    onChange(phoneValueForCountry(inputValue, nextCountry.iso2))
    setDropdownOpen(false)
    setSearch('')
  }

  return (
    <div className="min-w-0 text-sm font-semibold text-slateink">
      <label className="block" htmlFor={inputId}>{label}</label>
      <div ref={containerRef} className="relative mt-1.5 flex min-w-0 rounded-xl focus-within:ring-2 focus-within:ring-amber-500/25">
        <button
          ref={selectorRef}
          type="button"
          className={`inline-flex ${heightClass} shrink-0 items-center gap-2 rounded-l-xl border border-slate-700 border-r-0 bg-[#0d111a] px-3 text-xs font-bold text-amber-100 hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40`}
          aria-label={`Select country, ${selectedCountry.name} +${selectedCountry.dialCode}`}
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-controls={dropdownId}
          onClick={() => setDropdownOpen((open) => !open)}
        >
          <FlagImage iso2={selectedCountry.iso2} size={20} className="shrink-0 rounded-sm" aria-hidden="true" />
          <span>+{selectedCountry.dialCode}</span>
          <ChevronDown size={13} className={`shrink-0 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <input
          id={inputId}
          ref={inputRef}
          className={`min-w-0 flex-1 rounded-r-xl border border-slate-700 border-l-0 bg-[#080E1E] px-3 text-white shadow-inner outline-none transition placeholder:text-slate-500 focus:border-amber-500 ${heightClass} ${compact ? '!py-2' : 'py-3'}`}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={inputValue}
          onChange={handlePhoneValueChange}
          placeholder={selectedCountry.iso2 === 'gh' ? '24 123 4567' : 'Phone number'}
          aria-label={label}
          required={required}
        />
        {dropdownOpen && (
          <div
            id={dropdownId}
            role="listbox"
            aria-label="Country options"
            className="absolute left-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-amber-400/30 bg-[#0d111a] shadow-2xl"
          >
            <div className="border-b border-slate-700/80 p-2">
              <input
                ref={searchRef}
                type="search"
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#080E1E] px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-500/25"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search country or +code"
                aria-label="Search country or dialing code"
                autoComplete="off"
              />
            </div>
            <div className="max-h-60 overflow-y-auto p-1">
              {filteredCountries.length ? filteredCountries.map((option) => (
                <button
                  key={option.iso2}
                  type="button"
                  role="option"
                  aria-selected={option.iso2 === selectedCountry.iso2}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-amber-400/10 ${option.iso2 === selectedCountry.iso2 ? 'bg-amber-400/10 text-amber-100' : 'text-slate-200'}`}
                  onClick={() => chooseCountry(option)}
                >
                  <FlagImage iso2={option.iso2} size={20} className="shrink-0 rounded-sm" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{option.name}</span>
                  <span className="shrink-0 tabular-nums text-slate-400">+{option.dialCode}</span>
                </button>
              )) : (
                <p className="px-3 py-4 text-center text-sm text-slate-400">No matching countries.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function GhanaPhoneField({ label, value, onChange, required = false, compact = false }) {
  return <SearchablePhoneInput label={label} value={value} onChange={onChange} defaultCountry="gh" required={required} compact={compact} />
}

function InternationalPhoneField({ label = 'International Phone / WhatsApp', value, onChange, defaultCountry = 'gh', required = false, compact = false }) {
  return <SearchablePhoneInput label={label} value={value} onChange={onChange} defaultCountry={defaultCountry} required={required} compact={compact} />
}

function BulkActionBar({ itemCount, itemLabel, selectedCount, allSelected, onToggleAll, onClear, onVerify, onPlace, canPlace = true, onDelete, busy }) {
  if (!itemCount) return null
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#080E1E] px-3.5 py-2.5">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-200">
        <input
          className="accent-amber-500 h-4 w-4 rounded cursor-pointer"
          type="checkbox"
          aria-label={`Select all visible ${itemLabel}`}
          checked={allSelected}
          onChange={onToggleAll}
          disabled={busy}
        />
        Select All ({itemCount})
      </label>
      {selectedCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="text-sm font-semibold text-slate-300 hover:text-white hover:underline disabled:opacity-50" onClick={onClear} disabled={busy}>Clear</button>
          {onVerify && <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50" onClick={onVerify} disabled={busy}><ShieldCheck size={15} aria-hidden="true" />Verify Selected</button>}
          {onPlace && <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50" onClick={onPlace} disabled={busy || !canPlace}><Check size={15} aria-hidden="true" />Mark Placed</button>}
          <button type="button" className={deleteButtonClass} onClick={onDelete} disabled={busy}>
            <Trash2 size={15} aria-hidden="true" />Delete Selected ({selectedCount})
          </button>
        </div>
      )}
    </div>
  )
}

function LegacyListVehiclePage() {
  const [ownerType, setOwnerType] = useState('Private Car Owner')
  const [form, setForm] = useState({
    dealer_name: '',
    dealer_phone: '',
    lot_location: '',
    vehicle_category: 'Compact Car',
    condition: 'Slightly Used',
    make_model_year: '',
    specs_summary: '',
    base_deposit: '',
    base_weekly_rate: '',
    contract_months: '24',
    insurance_gps_terms: 'GPS tracking and comprehensive commercial insurance required',
  })
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const submissionInProgress = useRef(false)
  const [vehiclePhoto, setVehiclePhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview)
    }
  }, [photoPreview])

  function changeOwnerType(event) {
    const nextOwnerType = event.target.value
    setOwnerType(nextOwnerType)
    if (nextOwnerType === 'Private Motorbike Owner') {
      setForm((current) => ({
        ...current,
        vehicle_category: 'Motorbike',
        make_model_year: current.make_model_year.trim() ? current.make_model_year : 'Haojue 115 / Boxer BM150 2024',
      }))
    } else if (nextOwnerType === 'Private Car Owner') {
      setForm((current) => ({
        ...current,
        vehicle_category: 'Compact Car',
        make_model_year: current.make_model_year.trim() ? current.make_model_year : 'Toyota Vitz 2021',
      }))
    }
  }

  function chooseVehiclePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) {
      setVehiclePhoto(null)
      setPhotoPreview('')
      return
    }
    if (!file.type.startsWith('image/')) {
      event.target.value = ''
      setVehiclePhoto(null)
      setPhotoPreview('')
      setError('Choose a valid image file for the vehicle photo.')
      return
    }
    setError('')
    setVehiclePhoto(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!confirmed) {
      setError('Confirm ownership and GPS/commercial insurance readiness before submitting.')
      return
    }
    if (!supabase) {
      setError(supabaseSetupMessage)
      return
    }
    setBusy(true)
    let photoPath = ''
    try {
      const { data: vehicleId, error: submitError } = await supabase.rpc('submit_owner_vehicle', {
        p_owner_type: ownerType,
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
      })
      if (submitError) throw submitError
      if (vehiclePhoto && vehicleId) {
        const compressedPhoto = await compressImage(vehiclePhoto)
        photoPath = `${vehicleId}/${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await supabase.storage
          .from(VEHICLE_PHOTO_BUCKET)
          .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
        if (uploadError) throw new Error(`Vehicle submitted, but the photo could not be uploaded: ${uploadError.message}`)
        const photoUrl = supabase.storage.from(VEHICLE_PHOTO_BUCKET).getPublicUrl(photoPath).data.publicUrl
        const { error: photoUpdateError } = await supabase
          .from('vehicles')
          .update({ photo_url: photoUrl })
          .eq('id', vehicleId)
        if (photoUpdateError) throw new Error(`Vehicle submitted, but the photo could not be linked: ${photoUpdateError.message}`)
      }
      setSubmitted(true)
    } catch (submitError) {
      if (photoPath) await supabase.storage.from(VEHICLE_PHOTO_BUCKET).remove([photoPath])
      setError(submitError instanceof Error ? submitError.message : 'The vehicle could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  const ownerLabel = ownerType === 'Commercial Dealership' ? 'Dealer / Business Name' : 'Owner Name'
  const whatsappMessage = encodeURIComponent(
    `Hello Ibis Mobility & Fleet Services, I submitted a vehicle for Work & Pay placement. Owner type: ${ownerType}. Name: ${form.dealer_name}. Phone: ${form.dealer_phone}. Vehicle: ${form.make_model_year}.`
  )
  const whatsappUrl = `https://wa.me/233592867978?text=${whatsappMessage}`

  return (
    <Shell title="Vehicle Intake">
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="overflow-hidden rounded-[2rem] border border-amber-400/30 shadow-2xl shadow-black/40">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
          <div className="bg-[#0B1120] p-6 sm:p-8">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">Private owners &amp; commercial dealers</p>
            <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">List Asset</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Submit a vehicle for placement review. Our team verifies ownership readiness, commercial insurance, GPS tracking, and Work &amp; Pay terms before publication.
            </p>
            {submitted ? (
              <div className="mt-7 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-6 text-center">
                <CircleCheck className="mx-auto text-emerald-300" size={38} />
                <h2 className="mt-3 text-xl font-bold text-white">Submission received</h2>
                <p className="mt-2 text-sm text-slate-300">Your vehicle is in pending review and will not appear publicly until approved.</p>
                <a className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 font-bold text-white hover:bg-green-500" href={whatsappUrl} target="_blank" rel="noreferrer">
                  <Phone size={17} />Confirm on WhatsApp (059 286 7978)
                </a>
              </div>
            ) : (
              <form className="mt-7 grid gap-4 md:grid-cols-2" onSubmit={submit}>
                <Field label="Owner / Dealer Category">
                  <select className={inputClass} value={ownerType} onChange={changeOwnerType}>
                    <option>Private Car Owner</option>
                    <option>Private Motorbike Owner</option>
                    <option>Commercial Dealership</option>
                  </select>
                </Field>
                <Field label={ownerLabel}>
                  <input className={inputClass} value={form.dealer_name} onChange={update('dealer_name')} required />
                </Field>
                <Field label="Contact Phone" icon={Phone}>
                  <input className={inputClass} type="tel" inputMode="tel" value={form.dealer_phone} onChange={update('dealer_phone')} placeholder="059 000 0000" required />
                </Field>
                <Field label="Lot / Vehicle Location" icon={MapPin}>
                  <input className={inputClass} value={form.lot_location} onChange={update('lot_location')} placeholder="Weija, Kasoa, Accra..." required />
                </Field>
                <Field label="Vehicle Category">
                  <select className={inputClass} value={form.vehicle_category} onChange={update('vehicle_category')}>
                    <option>Compact Car</option>
                    <option>Electric Vehicle (EV)</option>
                    <option>Motorbike</option>
                  </select>
                </Field>
                <Field label="Vehicle Condition">
                  <select className={inputClass} value={form.condition} onChange={update('condition')}>
                    <option>Brand New</option>
                    <option>Slightly Used</option>
                  </select>
                </Field>
                <Field label="Make, Model & Year">
                  <input className={inputClass} value={form.make_model_year} onChange={update('make_model_year')} placeholder="Toyota Vitz 2021" required />
                </Field>
                <div className="md:col-span-2">
                  <span className="block text-sm font-semibold text-slateink">One-Click Spec Presets</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {STANDARD_FLEET_CATALOG
                      .filter((model) => model.category === form.vehicle_category)
                      .map((model) => (
                        <button
                          key={model.name}
                          type="button"
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                          onClick={() => setForm((current) => ({
                            ...current,
                            make_model_year: current.make_model_year.trim() ? current.make_model_year : `${model.name} 2024`,
                            specs_summary: model.specs,
                          }))}
                        >
                          {model.name}
                        </button>
                      ))}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <Field label="Specs Summary">
                    <textarea className={`${inputClass} min-h-24 resize-y`} value={form.specs_summary} onChange={update('specs_summary')} placeholder="Engine/battery, transmission, range, fuel economy and key features" />
                  </Field>
                </div>
                <Field label="Base Deposit (GHS)">
                  <input className={inputClass} type="number" min="0" step="0.01" value={form.base_deposit} onChange={update('base_deposit')} required />
                </Field>
                <Field label="Base Weekly Rate (GHS)">
                  <input className={inputClass} type="number" min="0" step="0.01" value={form.base_weekly_rate} onChange={update('base_weekly_rate')} required />
                </Field>
                <Field label="Contract Duration (Months)">
                  <input className={inputClass} type="number" min="1" value={form.contract_months} onChange={update('contract_months')} required />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Insurance & GPS Terms">
                    <textarea className={`${inputClass} min-h-24 resize-y`} value={form.insurance_gps_terms} onChange={update('insurance_gps_terms')} required />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Vehicle Photo (Optional)">
                    <input key={vehiclePhoto?.name || 'owner-vehicle-photo'} className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white`} type="file" accept="image/*" onChange={chooseVehiclePhoto} />
                    {photoPreview && <img className="mt-3 h-32 w-full rounded-xl border border-slate-600 object-cover" src={photoPreview} alt="Owner vehicle photo preview" />}
                  </Field>
                </div>
                <label className="md:col-span-2 flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm leading-relaxed text-slate-200">
                  <input className="sr-only" type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${confirmed ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-400 bg-slate-900 text-transparent'}`}>
                    <Check size={14} aria-hidden="true" />
                  </span>
                  <span>I confirm I own or am authorized to list this vehicle, my ownership documents are ready for review, it is commercially insurable, and it is ready for GPS/commercial fleet tracking.</span>
                </label>
                {error && <div className="md:col-span-2"><Notice error>{error}</Notice></div>}
                <div className="flex flex-wrap gap-3 md:col-span-2">
                  <button className={buttonClass} type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Vehicle for Review'}</button>
                </div>
              </form>
            )}
          </div>
        </section>
        <a
          className="mx-auto mt-8 flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-green-400/40 bg-gradient-to-r from-[#0B2F24] via-[#102A25] to-[#0F172A] p-5 text-center text-white shadow-xl sm:p-6"
          href="https://wa.me/233592867978?text=Hello%20Ibis%20Mobility%20%26%20Fleet%20Services"
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp Ibis Mobility & Fleet Services Weija Operations Desk"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-green-300/40 bg-green-500/20 text-green-200"><MessageCircle size={24} /></span>
          <span className="block text-xs font-bold uppercase tracking-[0.14em] text-green-300">Ibis Mobility &amp; Fleet Services — Weija Operations Desk</span>
          <span className="block text-base font-bold leading-relaxed">059 286 7978</span>
        </a>
      </main>
    </Shell>
  )
}

function ListVehiclePage() {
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

function WelcomeLanding() {
  const [liveRates, setLiveRates] = useState({})
  const [rateError, setRateError] = useState('')
  const milestones = [
    ['Application & KYC', 'Identity, license and guarantor verification.'],
    ['Lot Handover', 'Inspect and take delivery of your matched vehicle.'],
    ['Mid-Term Review', 'Track remittances and operating compliance.'],
    ['Ownership Transfer', 'Complete the term and own the asset.']
  ]

  useEffect(() => {
    if (!supabase) {
      setRateError(supabaseSetupMessage)
      return undefined
    }
    let active = true
    supabase.rpc('get_public_fleet_rates')
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setRateError(`Live fleet rates are unavailable: ${error.message}`)
          return
        }
        const nextRates = {}
        for (const vehicle of data || []) {
          const category = vehicle.vehicle_category
          const rate = Number(vehicle.minimum_weekly_rate)
          if (!Number.isFinite(rate) || rate <= 0) continue
          nextRates[category] = nextRates[category] == null ? rate : Math.min(nextRates[category], rate)
        }
        setLiveRates(nextRates)
        setRateError('')
      })
      .catch((error) => {
        if (active) setRateError(`Live fleet rates are unavailable: ${error instanceof Error ? error.message : 'request failed.'}`)
      })
    return () => { active = false }
  }, [])

  const fleetTracks = [
    { key: 'Compact Car', label: 'Compact Car', category: 'Compact Car', programTrack: 'Compact Cars', image: '/vehicles/compact-hatch.png', baseline: 750, specs: '1.2L · Fuel Efficient · GPS Tracking' },
    { key: 'Electric Vehicle (EV)', label: 'EV / Hybrid', category: 'Electric Vehicle (EV)', programTrack: 'Electric Vehicles (EV)', image: '/vehicles/ev-seagull.png', baseline: 900, specs: 'Zero Emissions · 250km Range · Low Maintenance' },
    { key: 'Motorbike', label: 'Motorbike', category: 'Motorbike', programTrack: 'Motorbikes (Work & Pay)', image: '/vehicles/bike-haojue125.png', baseline: 350, specs: '125cc · Heavy-Duty Cargo · Comprehensive Cover' }
  ]

  return (
    <Shell title="Executive Ownership">
      <main className="welcome-landing mx-auto max-w-6xl space-y-3 px-4 py-3 sm:space-y-3 sm:px-6 sm:py-4">
        <div role="region" aria-labelledby="home-hero-heading" className="relative isolate overflow-hidden px-3 pt-2 pb-3 text-center">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.16)_0%,transparent_65%)]" />
          <div className="relative z-10">
            <img className="mx-auto h-32 w-32 object-contain drop-shadow-[0_14px_28px_rgba(245,158,11,0.24)] sm:h-36 sm:w-36" src="/ibis-emblem-5d.png" alt="Ibis Mobility & Fleet Services shield crest" />
            <h1 id="home-hero-heading" className="mx-auto mt-1 max-w-3xl text-2xl font-black leading-tight sm:text-4xl">
              <span className="block bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent">Drive to Own or Monetize</span>
              <span className="block text-white">Your Fleet in Greater Accra</span>
            </h1>
            <p className="mx-auto mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">Institutional-grade Work-and-Pay (Rent-to-Own) and Asset Placement across Compact Cars, EVs, and Motorbikes.</p>
            <div className="mx-auto mt-2 flex flex-wrap items-center justify-center gap-2">
              <Link className="gold-rim inline-flex min-h-9 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110" to="/apply">Apply to Drive <ChevronRight size={13} /></Link>
              <Link className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 backdrop-blur hover:border-amber-400/40 hover:bg-amber-400/10" to="/list-vehicle">List Asset</Link>
              <Link className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 backdrop-blur hover:border-amber-400/40 hover:bg-amber-400/10" to="/driver-portal">Driver Portal</Link>
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-amber-400/20 bg-[#090d16]/70 p-3">
          <div className="mb-3 flex items-center justify-center gap-2">
            <h2 className="text-xs font-black uppercase tracking-[0.18em] text-amber-300 sm:text-sm">Live Fleet Tracks</h2>
            {rateError && <span className="text-[9px] text-slate-500">Showing starting rates</span>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-3">
            {fleetTracks.map(({ key, label, category, programTrack, image, baseline, specs }) => {
              const rate = liveRates[category]
              return <Link
                key={key}
                to="/apply"
                state={{ fleetTrack: programTrack }}
                aria-label={`Apply for ${label}`}
                className="flex min-w-0 flex-col rounded-xl border border-amber-400/20 bg-[#0d111a]/90 p-3 text-left transition hover:border-amber-400/50"
              >
                <span className="block truncate whitespace-nowrap text-[10px] font-bold leading-tight text-slate-100 sm:text-[11px]">{label} <span className="text-amber-300">· From GHS {money(rate || baseline)}/wk · Rent-to-Own</span></span>
                <span className="mt-2 flex h-40 w-full items-center justify-center rounded-xl bg-gradient-to-b from-[#0b0f19]/60 to-[#060911] sm:h-44">
                  <img className="h-full w-[88%] max-w-[280px] object-contain [mask-image:radial-gradient(ellipse_at_center,black_68%,transparent_95%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_68%,transparent_95%)]" src={image} alt="" loading="lazy" />
                </span>
                <span className="mt-1 block truncate text-center text-[9px] leading-tight text-slate-400 sm:text-[10px]">{specs}</span>
                <span className="mt-2 inline-flex min-h-8 w-full items-center justify-center rounded-lg bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-500 px-2 text-[10px] font-black text-slate-950 shadow-sm shadow-amber-500/20 sm:text-xs">View Available Units</span>
              </Link>
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-amber-400/20 bg-[#090d16]/70 p-3">
          <h2 className="text-center text-xs font-black uppercase tracking-[0.18em] text-amber-300 sm:text-sm">The Path to Vehicle Ownership</h2>
          <ol className="relative mt-3 grid grid-cols-4 gap-1 sm:gap-2">
            <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-3 h-px bg-gradient-to-r from-amber-500/30 via-amber-300/70 to-amber-500/30 sm:top-4" />
            {milestones.map(([title, detail], index) => <li key={title} className="relative min-w-0 text-center">
              <span className="relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full border border-amber-300/70 bg-[#0d111a] text-[10px] font-black tabular-nums text-amber-200 sm:h-8 sm:w-8 sm:text-xs">{index + 1}</span>
              <p className="mt-2 text-[8px] font-semibold leading-tight text-slate-200 sm:text-xs">{title}</p>
              <p className="mt-1 hidden text-[9px] leading-tight text-slate-400 sm:block">{detail}</p>
            </li>)}
          </ol>
        </section>
      </main>
    </Shell>
  )
}

function ApplyPage() {
  const { session, signOutEverywhere } = useContext(AppShellContext)
  const location = useLocation()
  const requestedTrack = ['Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)'].includes(location.state?.fleetTrack)
    ? location.state.fleetTrack
    : ''
  const APPLY_DRAFT_KEY = 'ibis-mobility-apply-draft-v3'
  const OAUTH_CONTEXT_KEY = 'ibis-mobility-oauth-ctx'
  const safeDraftFormKeys = [
    'preferred_car',
    'payment_preference',
    'deposit_ready',
    'years_experience',
    'app_rating'
  ]
  const sanitizeDraft = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const formData = value.form && typeof value.form === 'object' && !Array.isArray(value.form)
      ? value.form
      : {}
    const safeForm = Object.fromEntries(
      safeDraftFormKeys
        .filter((key) => typeof formData[key] === 'string')
        .map((key) => [key, formData[key]])
    )
    const selectedCatalogModel = STANDARD_FLEET_CATALOG.find((model) => model.name === value.selectedCatalogModel?.name) || null
    const selectedVehicleId = typeof value.selectedVehicleId === 'string' ? value.selectedVehicleId : ''
    const tracks = ['Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)']
    return {
      licenseGate: ['Yes', 'No'].includes(value.licenseGate) ? value.licenseGate : '',
      guarantorGate: ['Yes', 'No'].includes(value.guarantorGate) ? value.guarantorGate : '',
      fleetCategory: [...FLEET_CATEGORIES, ...tracks].includes(value.fleetCategory) ? value.fleetCategory : 'All Fleet',
      programDoor: tracks.includes(value.programDoor) ? value.programDoor : '',
      vehicleCondition: FLEET_CONDITIONS.includes(value.vehicleCondition) ? value.vehicleCondition : 'Slightly Used',
      selectedCatalogModel,
      selectedVehicleId,
      motorbikeRulesAcknowledged: value.motorbikeRulesAcknowledged === true,
      evChargingReady: value.evChargingReady === true,
      guidedStep: selectedCatalogModel || selectedVehicleId ? 2 : 1,
      form: safeForm
    }
  }
  const loadApplyDraft = () => {
    try {
      const previousDraftKeys = ['ibis-mobility-apply-draft-v2', 'ibis-fleet-apply-draft-v1']
      let savedRaw = window.localStorage.getItem(APPLY_DRAFT_KEY)
      if (!savedRaw) {
        for (const previousKey of previousDraftKeys) {
          const previousRaw = window.localStorage.getItem(previousKey)
          if (!previousRaw) continue
          try {
            savedRaw = JSON.stringify(sanitizeDraft(JSON.parse(previousRaw)))
            window.localStorage.setItem(APPLY_DRAFT_KEY, savedRaw)
            break
          } catch {
            continue
          }
        }
      }
      previousDraftKeys.forEach((key) => window.localStorage.removeItem(key))
      const sessionKeys = Array.from({ length: window.sessionStorage.length }, (_, index) => window.sessionStorage.key(index)).filter(Boolean)
      sessionKeys.forEach((key) => {
        if (key?.startsWith('ibis-fleet-')) {
          const value = window.sessionStorage.getItem(key)
          const nextKey = key.replace('ibis-fleet-', 'ibis-mobility-')
          if (value !== null) window.sessionStorage.setItem(nextKey, value)
          window.sessionStorage.removeItem(key)
        }
      })
      const saved = JSON.parse(savedRaw || '{}')
      const sanitized = sanitizeDraft(saved)
      if (savedRaw && JSON.stringify(saved) !== JSON.stringify(sanitized)) {
        window.localStorage.setItem(APPLY_DRAFT_KEY, JSON.stringify(sanitized))
      }
      return sanitized
    } catch {
      return {}
    }
  }
  const loadOAuthContext = () => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(OAUTH_CONTEXT_KEY) || 'null')
      if (!saved || typeof saved !== 'object') return null
      const tracks = ['Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)']
      const selectedCatalogModel = STANDARD_FLEET_CATALOG.find((model) => model.name === saved.selectedCatalogModel?.name) || null
      return {
        selectedTrack: tracks.includes(saved.selectedTrack) ? saved.selectedTrack : '',
        selectedCatalogModel,
        selectedCondition: FLEET_CONDITIONS.includes(saved.selectedCondition) ? saved.selectedCondition : 'Slightly Used',
        guidedStep: selectedCatalogModel ? 2 : 1
      }
    } catch {
      return null
    }
  }
  const initialDraftRef = useRef(null)
  if (initialDraftRef.current === null) initialDraftRef.current = loadApplyDraft()
  const initialDraft = initialDraftRef.current
  const oauthContextRef = useRef(undefined)
  if (oauthContextRef.current === undefined) oauthContextRef.current = loadOAuthContext()
  const initialOAuthContext = oauthContextRef.current
  const [licenseGate, setLicenseGate] = useState(initialDraft.licenseGate || '')
  const [guarantorGate, setGuarantorGate] = useState(initialDraft.guarantorGate || '')
  const [fleetCategory, setFleetCategory] = useState(requestedTrack || (initialOAuthContext
    ? (initialOAuthContext.selectedTrack || 'All Fleet')
    : (initialDraft.fleetCategory || 'All Fleet')))
  const [programDoor, setProgramDoor] = useState(requestedTrack || (initialOAuthContext
    ? initialOAuthContext.selectedTrack
    : (initialDraft.programDoor || '')))
  const [vehicleCondition, setVehicleCondition] = useState(initialOAuthContext?.selectedCondition || initialDraft.vehicleCondition || 'Slightly Used')
  const [selectedCatalogModel, setSelectedCatalogModel] = useState(requestedTrack
    ? null
    : initialOAuthContext
      ? initialOAuthContext.selectedCatalogModel
      : (initialDraft.selectedCatalogModel || null))
  const [catalogExpanded, setCatalogExpanded] = useState(false)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [motorbikeRulesAcknowledged, setMotorbikeRulesAcknowledged] = useState(Boolean(initialDraft.motorbikeRulesAcknowledged))
  const [evChargingReady, setEvChargingReady] = useState(Boolean(initialDraft.evChargingReady))
  const [guidedStep, setGuidedStep] = useState(requestedTrack
    ? 1
    : initialOAuthContext
      ? initialOAuthContext.guidedStep
      : (initialDraft.guidedStep || 1))
  const [form, setForm] = useState({
    full_name: '', email: '', phone_number: '', ghana_card_number: '', gender: '', area_of_residence: '', license_class: '',
    years_experience: '', app_rating: '', preferred_car: ANY_AVAILABLE_VEHICLE, payment_preference: '', deposit_ready: '', portal_pin: '',
    guarantor_1_name: '', guarantor_1_phone: '', guarantor_1_relationship: '', guarantor_1_occupation: '',
    guarantor_1_ghana_card: '', guarantor_1_residential_area: '',
    guarantor_2_name: '', guarantor_2_phone: '', guarantor_2_relationship: '', guarantor_2_occupation: '',
    guarantor_2_ghana_card: '', guarantor_2_residential_area: '',
    ...(initialDraft.form && typeof initialDraft.form === 'object' ? initialDraft.form : {})
  })
  const [vehicles, setVehicles] = useState([])
  const [selectedVehicleId, setSelectedVehicleId] = useState(requestedTrack || initialOAuthContext ? '' : (initialDraft.selectedVehicleId || ''))
  const [vehiclesLoading, setVehiclesLoading] = useState(true)
  const [vehiclesError, setVehiclesError] = useState('')
  const [ghanaCardPhoto, setGhanaCardPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [profilePhoto, setProfilePhoto] = useState(null)
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [submissionWarning, setSubmissionWarning] = useState('')
  const [nameConfirmed, setNameConfirmed] = useState(Boolean(initialDraft.nameConfirmed))
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [busy, setBusy] = useState(false)
  const submissionInProgress = useRef(false)
  const [error, setError] = useState(supabaseSetupMessage)
  const [duplicateApplication, setDuplicateApplication] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [googleConnected, setGoogleConnected] = useState(false)
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false)
  const [googleAuthUserId, setGoogleAuthUserId] = useState('')
  const [googleUser, setGoogleUser] = useState(null)
  const [googleAvatarFailed, setGoogleAvatarFailed] = useState(false)
  useEffect(() => {
    const resetGoogleAuthBusy = () => setGoogleAuthBusy(false)
    const resetGoogleAuthBusyWhenVisible = () => {
      if (document.visibilityState === 'visible') resetGoogleAuthBusy()
    }
    window.addEventListener('pageshow', resetGoogleAuthBusy)
    document.addEventListener('visibilitychange', resetGoogleAuthBusyWhenVisible)
    return () => {
      window.removeEventListener('pageshow', resetGoogleAuthBusy)
      document.removeEventListener('visibilitychange', resetGoogleAuthBusyWhenVisible)
    }
  }, [])
  const update = (key) => (event) => {
    const value = key === 'ghana_card_number' ? event.target.value.toUpperCase() : event.target.value
    setDuplicateApplication(null)
    setForm((current) => ({ ...current, [key]: value }))
  }

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    async function syncGoogleSession(session) {
      const user = session?.user
      if (!active) return
      if (!user) {
        setGoogleConnected(false)
        setGoogleAuthUserId('')
        setGoogleUser(null)
        setGoogleAvatarFailed(false)
        return
      }
      const metadata = user.user_metadata || {}
      const oauthContext = oauthContextRef.current
      const googleName = metadata.full_name || metadata.name || ''
      setGoogleConnected(true)
      setGoogleAuthUserId(user.id || '')
      setGoogleUser(user)
      setGoogleAvatarFailed(false)
      setForm((current) => ({
        ...current,
        full_name: oauthContext ? googleName : (current.full_name?.trim() ? current.full_name : googleName),
        email: oauthContext ? (user.email || '') : (current.email?.trim() ? current.email : (user.email || ''))
      }))
      if (oauthContext) {
        setProgramDoor(oauthContext.selectedTrack)
        setFleetCategory(oauthContext.selectedTrack || 'All Fleet')
        setSelectedCatalogModel(oauthContext.selectedCatalogModel)
        setVehicleCondition(oauthContext.selectedCondition)
        setSelectedVehicleId('')
        setGuidedStep(oauthContext.guidedStep)
        oauthContextRef.current = null
        try {
          window.sessionStorage.removeItem(OAUTH_CONTEXT_KEY)
        } catch {
          setError('Your Google account connected, but the saved sign-in context could not be cleared from this browser session.')
        }
      }
    }
    supabase.auth.getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) throw sessionError
        return syncGoogleSession(data.session)
      })
      .catch((sessionError) => {
        if (active) setError(sessionError instanceof Error ? sessionError.message : 'Google sign-in state could not be checked.')
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => syncGoogleSession(session))
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function continueWithGoogle() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setGoogleAuthBusy(true)
    setError('')
    try {
      window.sessionStorage.setItem(OAUTH_CONTEXT_KEY, JSON.stringify({
        selectedTrack: programDoor,
        selectedCatalogModel,
        selectedCondition: vehicleCondition,
        guidedStep
      }))
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/apply` }
      })
      if (oauthError) throw oauthError
    } catch (authError) {
      try {
        window.sessionStorage.removeItem(OAUTH_CONTEXT_KEY)
      } catch {
        // The OAuth error remains the primary issue if session storage is unavailable.
      }
      setError(authError instanceof Error ? authError.message : 'Google sign-in could not be started.')
    } finally {
      setGoogleAuthBusy(false)
    }
  }
  async function switchGoogleAccount() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setGoogleAuthBusy(true)
    setError('')
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) throw signOutError
      setGoogleConnected(false)
      setGoogleUser(null)
      setGoogleAuthUserId('')
      setGoogleAvatarFailed(false)
      setForm((current) => ({ ...current, full_name: '', email: '' }))
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Could not switch Google accounts.')
    } finally {
      setGoogleAuthBusy(false)
    }
  }
  const googleMetadata = googleUser?.user_metadata || {}
  const googleDisplayName = googleMetadata.full_name || googleMetadata.name || form.full_name || 'Google user'
  const googleAvatarUrl = googleMetadata.avatar_url || googleMetadata.picture || ''
  const selectedVehicle = Array.isArray(vehicles)
    ? vehicles.find((vehicle) => String(vehicle?.id || '') === String(selectedVehicleId || ''))
    : null
  const selectedCategory = selectedVehicle?.vehicle_category || selectedCatalogModel?.category || (fleetCategory === 'Compact Cars' ? 'Compact Car' : fleetCategory === 'Electric Vehicles (EV)' ? 'Electric Vehicle (EV)' : fleetCategory === 'Motorbikes (Work & Pay)' ? 'Motorbike' : 'Compact Car')
  const selectedCondition = selectedVehicle?.condition || selectedCatalogModel?.condition || vehicleCondition
  const motorbikeSelected = selectedCategory === 'Motorbike'
  const evSelected = selectedCategory === 'Electric Vehicle (EV)'
  const anyAvailableLabel = fleetCategory === 'Compact Cars'
    ? 'Any Available Compact Car'
    : fleetCategory === 'Electric Vehicles (EV)'
      ? 'Any Available Electric Vehicle (EV)'
      : fleetCategory === 'Motorbikes (Work & Pay)'
        ? 'Any Available Work & Pay Motorbike'
        : 'Any Available Fleet Vehicle'
  const rejected = licenseGate === 'No' || guarantorGate === 'No'
  const ready = licenseGate === 'Yes' && guarantorGate === 'Yes'
  const cardFormatError = (submitAttempted || form.ghana_card_number.length > 0) && !ghanaCardPattern.test(form.ghana_card_number)
  const portalPin = form.portal_pin
  const readinessPercent = [33, 67, 100][Math.max(0, Math.min(2, guidedStep - 1))]

  useEffect(() => {
    if (!ghanaCardPhoto) { setPhotoPreview(''); return undefined }
    const previewUrl = URL.createObjectURL(ghanaCardPhoto)
    setPhotoPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [ghanaCardPhoto])

  useEffect(() => {
    if (!profilePhoto) { setProfilePhotoPreview(''); return undefined }
    const previewUrl = URL.createObjectURL(profilePhoto)
    setProfilePhotoPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [profilePhoto])

  useEffect(() => {
    const draft = {
      form: Object.fromEntries(
        safeDraftFormKeys
          .filter((key) => typeof form[key] === 'string')
          .map((key) => [key, form[key]])
      ),
      licenseGate,
      guarantorGate,
      fleetCategory,
      programDoor,
      vehicleCondition,
      selectedCatalogModel,
      selectedVehicleId,
      motorbikeRulesAcknowledged,
      evChargingReady,
      nameConfirmed,
      guidedStep
    }
    try {
      window.localStorage.setItem(APPLY_DRAFT_KEY, JSON.stringify(draft))
      window.clearTimeout(window.__ibisDraftToastTimer)
      window.__ibisDraftToastTimer = window.setTimeout(() => showFloatingToast('Application draft auto-saved'), 900)
    } catch {
      // Draft persistence is best-effort on restrictive mobile browsers.
    }
  }, [form, licenseGate, guarantorGate, fleetCategory, programDoor, vehicleCondition, selectedCatalogModel, selectedVehicleId, motorbikeRulesAcknowledged, evChargingReady, nameConfirmed, guidedStep])

  useEffect(() => {
    let active = true
    if (!supabase) {
      setVehiclesLoading(false)
      setVehiclesError(VEHICLE_INVENTORY_FALLBACK_MESSAGE)
      return () => { active = false }
    }

    supabase
      .from('available_vehicles')
      .select('id, car_model, car_year, transmission, initial_deposit, driver_daily_rate, driver_weekly_rate, driver_monthly_rate, contract_duration_months, status, photo_url, insurance_tracker_terms, vehicle_category, condition, specs_summary')
      .eq('status', 'Available')
      .order('car_year', { ascending: false })
      .then(({ data, error: inventoryError }) => {
        if (!active) return
        if (inventoryError) {
          console.warn('Could not load available public vehicle inventory; using the general vehicle option:', inventoryError.message)
          setVehiclesError(VEHICLE_INVENTORY_FALLBACK_MESSAGE)
          return
        }
        setVehicles(Array.isArray(data) ? data.map((vehicle) => ({
          ...vehicle,
          vehicle_category: vehicle?.vehicle_category || 'Compact Car',
          condition: vehicle?.condition || 'Slightly Used',
          specs_summary: vehicle?.specs_summary || '',
          car_model: vehicle?.car_model || 'Fleet Vehicle',
          transmission: vehicle?.transmission || 'Automatic'
        })) : [])
      })
      .catch((inventoryError) => {
        if (active) {
          console.warn('Could not load available public vehicle inventory; using the general vehicle option:', inventoryError)
          setVehiclesError(VEHICLE_INVENTORY_FALLBACK_MESSAGE)
        }
      })
      .finally(() => {
        if (active) setVehiclesLoading(false)
      })

    return () => { active = false }
  }, [])

  function chooseVehicle(vehicle) {
    setSelectedVehicleId(vehicle ? String(vehicle.id) : '')
    setSelectedCatalogModel(null)
    setForm((current) => ({ ...current, preferred_car: vehicle ? vehicleSummary(vehicle) : ANY_AVAILABLE_VEHICLE }))
  }

  function chooseCatalogModel(model) {
    setSelectedVehicleId('')
    setSelectedCatalogModel(model)
    setFleetCategory(model.category === 'Compact Car' ? 'Compact Cars' : model.category === 'Electric Vehicle (EV)' ? 'Electric Vehicles (EV)' : 'Motorbikes (Work & Pay)')
    setVehicleCondition(model.condition)
    setForm((current) => ({
      ...current,
      preferred_car: model.name,
      license_class: model.category === 'Motorbike' ? 'Class A' : current.license_class
    }))
  }

  function changeGuarantorGate(value) {
    setGuarantorGate(value)
    if (value !== 'Yes') {
      setForm((current) => ({
        ...current,
        guarantor_1_name: '',
        guarantor_1_phone: '',
        guarantor_1_relationship: '',
        guarantor_1_occupation: '',
        guarantor_1_ghana_card: '',
        guarantor_1_residential_area: '',
        guarantor_2_name: '',
        guarantor_2_phone: '',
        guarantor_2_relationship: '',
        guarantor_2_occupation: '',
        guarantor_2_ghana_card: '',
        guarantor_2_residential_area: ''
      }))
    }
  }

  function chooseGhanaCardPhoto(event) {
    const file = event.target.files?.[0]
    setPhotoError('')
    if (!file) { setGhanaCardPhoto(null); return }
    if (!file.type.startsWith('image/')) {
      event.target.value = ''
      setGhanaCardPhoto(null)
      setPhotoError('Choose a valid image file for the front of your Ghana Card.')
      return
    }
    setGhanaCardPhoto(file)
  }

  function chooseProfilePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) { setProfilePhoto(null); return }
    if (!file.type.startsWith('image/')) {
      event.target.value = ''
      setProfilePhoto(null)
      setError('Choose a valid image file for your profile photo.')
      return
    }
    setProfilePhoto(file)
  }

  async function submit(event) {
    event.preventDefault()
    if (submissionInProgress.current) return
    setSubmitAttempted(true)
    setError('')
    setDuplicateApplication(null)
    if (!ready) {
      setError(rejected
        ? 'Ibis Mobility & Fleet Services currently recruits drivers with a valid Class B+ license, an active Bolt, Uber, or Yango account, and two credible guarantors.'
        : 'Please answer both eligibility questions before submitting.')
      return
    }
    if (motorbikeSelected && !motorbikeRulesAcknowledged) {
      setError('Acknowledge all Work & Pay Motorbike Program Rules before submitting.')
      return
    }
    if (evSelected && !evChargingReady) {
      setError('Confirm EV charging access before submitting.')
      return
    }
    if (!ghanaCardPattern.test(form.ghana_card_number)) {
      setError('Invalid Ghana Card format. Must be GHA-XXXXXXXXX-X')
      return
    }
    if (!isValidGhanaPhoneNumber(form.phone_number)) {
      setError('Enter a valid Ghana phone number, such as 024 123 4567 or +233 24 123 4567.')
      return
    }
    if (form.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Enter a valid Email Address.')
      return
    }
    if (form.email?.trim() && isDisposableEmail(form.email)) {
      setError('Use a personal email address. Disposable and test email domains are not accepted.')
      return
    }
    if (motorbikeSelected ? form.license_class !== 'Class A' : !licenseClasses.includes(form.license_class)) {
      setGuidedStep(2)
      setError(motorbikeSelected ? 'Motorbike applications require a DVLA Class A license.' : 'Car and EV applications require a DVLA Class B–F license.')
      return
    }
    if (!form.gender) {
      setGuidedStep(2)
      setError('Choose Male or Female for your applicant profile.')
      return
    }
    if (!isValidGhanaPhoneNumber(form.guarantor_1_phone) || !isValidGhanaPhoneNumber(form.guarantor_2_phone)) {
      setGuidedStep(3)
      setError('Both guarantors must provide valid Ghana mobile numbers.')
      return
    }
    if (![1, 2].every((number) => ghanaCardPattern.test(form[`guarantor_${number}_ghana_card`] || ''))) {
      setGuidedStep(3)
      setError('Enter a valid Ghana Card number for each guarantor.')
      return
    }
    if (!/^\d{4}$/.test(form.portal_pin)) {
      setError('Choose a private 4-digit Driver Portal PIN before submitting.')
      return
    }
    if (!nameConfirmed) { setError('Confirm that the entered name matches your physical Ghana Card.'); return }
    if (!ghanaCardPhoto) { setPhotoError('Upload a clear photo of the front of your Ghana Card.'); return }
    if (!profilePhoto) { setError('Upload a clear, live Driver Selfie / Profile Photo for KYC verification.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    submissionInProgress.current = true
    setBusy(true)
    let photoPath = ''
    try {
      const { data: duplicateResult, error: duplicateCheckError } = await supabase.rpc('check_existing_driver_application', {
        p_phone: form.phone_number,
        p_ghana_card: form.ghana_card_number
      })
      if (duplicateCheckError) {
        setError(`We could not verify whether an application already exists: ${duplicateCheckError.message}`)
        return
      }
      if (duplicateResult?.exists) {
        setDuplicateApplication(duplicateResult)
        return
      }

      const compressedPhoto = await compressImage(ghanaCardPhoto)
      photoPath = `${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
      if (uploadError) {
        const cleanupMessage = await removeGhanaCardPhoto(photoPath)
        setError(`${uploadError.message} Confirm the private "${GHANA_CARD_BUCKET}" storage bucket and upload policy are configured.${cleanupMessage ? ` The uploaded image could not be removed: ${cleanupMessage}` : ''}`)
        return
      }
      const preferredVehicle = selectedVehicle ? vehicleSummary(selectedVehicle) : ANY_AVAILABLE_VEHICLE
      const driverApplication = {
        ...form,
        gender: form.gender,
        preferred_car: selectedCatalogModel ? selectedCatalogModel.name : preferredVehicle,
        preferred_vehicle: selectedCatalogModel ? selectedCatalogModel.name : preferredVehicle,
        selected_vehicle_id: selectedVehicle ? String(selectedVehicle.id) : null,
        vehicle_category: selectedVehicle?.vehicle_category || selectedCatalogModel?.category || (fleetCategory === 'Compact Cars' ? 'Compact Car' : fleetCategory === 'Electric Vehicles (EV)' ? 'Electric Vehicle (EV)' : fleetCategory === 'Motorbikes (Work & Pay)' ? 'Motorbike' : 'Compact Car'),
        vehicle_condition: selectedVehicle?.condition || selectedCatalogModel?.condition || vehicleCondition,
        ev_charging_ready: evSelected ? evChargingReady : false,
        portal_pin: portalPin,
        ghana_card_number: form.ghana_card_number,
        ghana_card_photo: photoPath,
        years_experience: Number(form.years_experience),
        app_rating: Number(form.app_rating),
        has_two_guarantors: true,
        vetting_status: 'Pending'
      }
      const { data: submittedApplication, error: insertError } = await supabase.rpc('submit_driver_application', {
        p_application: driverApplication,
        p_email: form.email.trim() || null,
        p_auth_user_id: googleConnected && googleAuthUserId ? googleAuthUserId : null
      })
      if (insertError) {
        const cleanupMessage = await removeGhanaCardPhoto(photoPath)
        if (insertError.code === '23505' || insertError.message?.includes('APPLICATION_ALREADY_EXISTS')) {
          setDuplicateApplication({ exists: true })
          if (cleanupMessage) setError(`The application is already on file. The uploaded Ghana Card photo could not be removed: ${cleanupMessage}`)
          return
        }
        setError(`${insertError.message}${cleanupMessage ? ` The uploaded private image could not be removed: ${cleanupMessage}` : ''}`)
        return
      }
      const driverId = submittedApplication?.id
      if (!driverId) {
        setError('Your application was submitted, but its Driver Portal record could not be confirmed. Please contact support before submitting again.')
        return
      }
      const warnings = []
      if (profilePhoto) {
        try {
          const compressedPhoto = await compressImage(profilePhoto, 600)
          const avatarPath = `${driverId}/${crypto.randomUUID()}.jpg`
          const { error: uploadError } = await supabase.storage
            .from(DRIVER_AVATAR_BUCKET)
            .upload(avatarPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
          if (uploadError) {
            warnings.push(`Your application was submitted, but the profile photo could not be uploaded: ${uploadError.message}`)
          } else {
            const photoUrl = supabase.storage.from(DRIVER_AVATAR_BUCKET).getPublicUrl(avatarPath).data.publicUrl
            const { error: photoUpdateError } = await supabase.rpc('update_driver_profile_photo', {
              p_phone: form.phone_number,
              p_pin: portalPin,
              p_photo_url: photoUrl
            })
            if (photoUpdateError) warnings.push(`Your application was submitted, but the profile photo could not be saved: ${photoUpdateError.message}`)
          }
        } catch (profilePhotoError) {
          warnings.push(`Your application was submitted, but the profile photo could not be processed: ${profilePhotoError instanceof Error ? profilePhotoError.message : 'an unexpected error occurred.'}`)
        }
      }
      setSubmissionWarning(warnings.join(' '))
      try { window.localStorage.removeItem(APPLY_DRAFT_KEY) } catch {}
      setSubmitted(true)
    } catch (submissionError) {
      let message = submissionError instanceof Error ? submissionError.message : 'The application could not be submitted.'
      if (photoPath) {
        const cleanupMessage = await removeGhanaCardPhoto(photoPath)
        if (cleanupMessage) message += ` The uploaded private image could not be removed: ${cleanupMessage}`
      }
      setError(message)
    } finally {
      submissionInProgress.current = false
      setBusy(false)
    }
  }

  return (
    <Shell title="Driver Recruitment">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {submitted ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-xl shadow-slate-900/5 sm:p-10">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700"><Check size={30} /></div>
            <h2 className="text-2xl font-bold text-navy">Application received</h2>
            <p className="mx-auto mt-2 max-w-md text-slate-600">Thank you. The Ibis Mobility & Fleet Services team will review your details. You can message Admin on WhatsApp to fast-track verification.</p>
            {submissionWarning && <p className="mx-auto mt-3 max-w-md text-sm text-amber-800" role="status">{submissionWarning}</p>}
            <div className="mx-auto mt-6 max-w-lg rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-slate-950 to-slate-800 p-5 text-left text-white shadow-xl shadow-amber-500/10">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Driver Portal Login Credentials</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs text-slate-400">Phone Number</p><p className="mt-1 break-all font-semibold">{form.phone_number}</p></div>
                <div><p className="text-xs text-slate-400">4-Digit PIN</p><p className="mt-1 font-mono text-lg font-bold tracking-widest">{portalPin}</p></div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">Keep your custom 4-digit PIN private. You will need it to sign in and use secure Driver Portal features.</p>
              <Link className={`${buttonClass} mt-4 w-full`} to="/driver-portal">Open My Driver Portal</Link>
            </div>
            <a
              className={`${secondaryButtonClass} mt-4`}
              href={`https://wa.me/${IBIS_WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hello Ibis Mobility & Fleet Services, I just submitted my driver application (Name: ${form.full_name}, Area: ${form.area_of_residence}, Preferred Vehicle: ${form.preferred_car}). Ready for verification.`)}`}
              target="_blank"
              rel="noreferrer"
            >
              Message Ibis Mobility & Fleet Services on WhatsApp
            </a>
          </section>
        ) : (
          <form className="apply-page space-y-6" onSubmit={submit} autoComplete="off">
            <section className="step-slide-in rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-4 sm:p-5">
              {googleConnected ? (
                <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/5 p-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-300/40 bg-slate-800 text-lg font-bold text-emerald-200">
                    {googleAvatarUrl && !googleAvatarFailed
                      ? <img className="h-full w-full object-cover" src={googleAvatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setGoogleAvatarFailed(true)} />
                      : (googleDisplayName.trim().charAt(0).toUpperCase() || 'G')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold text-white">{googleDisplayName}</p>
                    <p className="break-all text-sm text-slate-300">{googleUser?.email || form.email}</p>
                    <p className="mt-1 text-xs text-emerald-200">Name &amp; email pre-filled — complete your Ghana KYC below</p>
                  </div>
                  <span className="whitespace-nowrap rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-200">✓ Google Connected</span>
                  {session?.user && <button type="button" className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20" onClick={async () => {
                    try {
                      await signOutEverywhere()
                      setGoogleConnected(false)
                      setGoogleUser(null)
                      setGoogleAuthUserId('')
                    } catch (signOutError) {
                      setError(signOutError instanceof Error ? signOutError.message : 'Sign out failed.')
                    }
                  }}>Sign Out</button>}
                  <button type="button" className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-300/50 hover:text-white disabled:opacity-50" onClick={switchGoogleAccount} disabled={googleAuthBusy}>
                    {googleAuthBusy ? 'Switching…' : 'Switch Account'}
                  </button>
                </div>
              ) : (
                <button type="button" className="flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-slate-600 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60" onClick={continueWithGoogle} disabled={googleAuthBusy}>
                  <GoogleIcon />{googleAuthBusy ? 'Connecting…' : 'Continue with Google'}
                </button>
              )}
            </section>
            {error && <Notice error>{error}</Notice>}
            {!programDoor ? (
              <section className="apply-door-grid step-slide-in rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-5 shadow-xl sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Choose Your Program</p>
                <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Select a single ownership track</h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">Your application will stay locked to this program until you choose to change it.</p>
                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  {[
                    ['Compact Cars', 'Compact Petrol Cars', 'Efficient hatchbacks for ride-hailing and local business.'],
                    ['Electric Vehicles (EV)', 'Electric Vehicles (EV)', 'EV ownership with charging readiness and lower fuel exposure.'],
                    ['Motorbikes (Work & Pay)', 'Work & Pay Motorbikes', 'Commercial bike ownership for dispatch, courier and delivery.']
                  ].map(([category, title, detail]) => <button key={category} type="button" onClick={() => { setProgramDoor(category); setFleetCategory(category); setGuidedStep(1); setSelectedVehicleId(''); setSelectedCatalogModel(null); setCatalogExpanded(false); setCatalogSearch('') }} className="group rounded-2xl border border-slate-700 bg-slate-900/70 p-5 text-left active:scale-[0.98] hover:border-amber-400/70 hover:bg-amber-400/5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/10 text-amber-300"><CarFront size={24} /></span>
                    <h2 className="mt-4 text-lg font-black text-white">{title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{detail}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-amber-300">Enter Program <ChevronRight size={16} /></span>
                  </button>)}
                </div>
              </section>
            ) : (
            <>
            <div className="step-slide-in rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-400">Application Readiness</p>
                  <p className="mt-1 text-sm text-slate-300">{readinessPercent}% complete</p>
                </div>
                <button type="button" className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 active:scale-[0.98]" onClick={() => { setProgramDoor(''); setFleetCategory('All Fleet'); setSelectedVehicleId(''); setSelectedCatalogModel(null) }}>← Change Program</button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 transition-all duration-500" style={{ width: `${readinessPercent}%` }} /></div>
            </div>
            <nav className="grid grid-cols-3 gap-2" aria-label="Application progress">
            {[['1', 'Asset & Track', 'apply-step-1'], ['2', 'Identity & DVLA KYC', 'apply-step-2'], ['3', 'Two Credible Guarantors', 'apply-step-3']].map(([step, label, target]) => {
                const stepNumber = Number(step)
                const active = guidedStep === stepNumber
                return <button key={step} type="button" onClick={() => { setGuidedStep(stepNumber); document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className={`rounded-xl border px-2 py-3 text-center text-xs font-bold leading-relaxed sm:text-sm ${active ? 'gold-rim border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-700 bg-slate-900/80 text-slate-300'}`}>
                  <span className="block">{step}</span><span className="mt-1 block">{label}</span>
                </button>
              })}
            </nav>
            {guidedStep === 1 && (
            <section id="apply-step-1" className="gold-rim rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-4 shadow-xl shadow-slate-900/15 sm:p-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Step 1: Select Vehicle &amp; Condition</p>
                <h1 className="mt-2 text-xl font-bold leading-tight text-white sm:text-2xl">Choose Your Preferred Work &amp; Pay Vehicle</h1>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Condition:</span>
                {FLEET_CONDITIONS.map((condition) => <button key={condition} type="button" aria-pressed={vehicleCondition === condition} onClick={() => { setVehicleCondition(condition); setSelectedCatalogModel((current) => current ? { ...current, condition } : current) }} className={`rounded-lg px-4 py-2 text-sm transition ${vehicleCondition === condition ? 'gold-rim bg-amber-400 text-slate-950 font-bold shadow-md' : 'border border-slate-600 bg-slate-800/90 text-slate-100 hover:border-amber-400/60'}`}>{condition}</button>)}
              </div>
              {vehiclesLoading && <p className="mt-4 text-sm text-slate-300" role="status">Loading available vehicles…</p>}
              {vehiclesError && <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100" role="status">{vehiclesError}</p>}
              {!vehiclesLoading && vehicles.filter((vehicle) => fleetCategory === 'All Fleet' || (fleetCategory === 'Compact Cars' && (vehicle.vehicle_category || 'Compact Car') === 'Compact Car') || (fleetCategory === 'Electric Vehicles (EV)' && vehicle.vehicle_category === 'Electric Vehicle (EV)') || (fleetCategory === 'Motorbikes (Work & Pay)' && vehicle.vehicle_category === 'Motorbike')).filter((vehicle) => vehicle.condition ? vehicle.condition === vehicleCondition : vehicleCondition === 'Slightly Used').length > 0 && (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {vehicles.filter((vehicle) => fleetCategory === 'All Fleet' || (fleetCategory === 'Compact Cars' && (vehicle.vehicle_category || 'Compact Car') === 'Compact Car') || (fleetCategory === 'Electric Vehicles (EV)' && vehicle.vehicle_category === 'Electric Vehicle (EV)') || (fleetCategory === 'Motorbikes (Work & Pay)' && vehicle.vehicle_category === 'Motorbike')).filter((vehicle) => vehicle.condition ? vehicle.condition === vehicleCondition : vehicleCondition === 'Slightly Used').map((vehicle) => {
                    const selected = String(vehicle.id) === selectedVehicleId
                    const summary = vehicleSummary(vehicle)
                    return (
                      <button
                        key={vehicle.id}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Select ${summary}`}
                        className={`gold-rim relative flex h-full w-full flex-col rounded-2xl border p-4 text-left text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/40 ${selected ? 'border-amber-400 ring-2 ring-amber-400/30 bg-amber-500/10' : 'border-slate-700/80 bg-[#0F172A]/90 hover:border-amber-400/60'}`}
                        onClick={() => chooseVehicle(vehicle)}
                      >
                        {selected && <span className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950"><Check size={15} aria-hidden="true" /></span>}
                        {vehicle.photo_url
                          ? <VehicleThumbnail photoUrl={vehicle.photo_url} alt={`${vehicle.car_model} ${vehicle.car_year}`} className="aspect-[4/3] w-full" />
                          : <span className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/5 text-amber-300"><CarFront size={40} aria-hidden="true" /></span>}
                        <div className="mt-4 flex w-full min-w-0 items-start justify-between gap-3">
                          <h2 className="min-w-0 break-words pr-1 text-base font-bold leading-relaxed sm:text-lg">{summary}</h2>
                          <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[9px] font-bold text-amber-100">{vehicle.vehicle_category || 'Compact Car'}</span>
                        </div>
                        <VehicleSpecStrip
                          deposit={vehicle.initial_deposit}
                          weeklyRate={vehicle.driver_weekly_rate}
                          monthlyRate={vehicle.driver_monthly_rate}
                          term={vehicle.contract_duration_months}
                          condition={vehicle.condition}
                        />
                        {vehicle.specs_summary && <p className="mt-3 w-full text-sm leading-relaxed text-slate-200">{vehicle.specs_summary}</p>}
                        {vehicle.insurance_tracker_terms && <p className="mt-2 w-full rounded-lg border border-amber-500/20 bg-amber-500/5 p-2 text-sm leading-relaxed text-amber-100"><span className="font-semibold text-amber-300">Insurance &amp; GPS:</span> {vehicle.insurance_tracker_terms}</p>}
                        <VehicleTrustBullets />
                        <span className="gold-rim mt-4 inline-flex min-h-10 items-center justify-center gap-1.5 self-start rounded-lg border border-amber-200/50 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-4 py-2 text-[11px] font-extrabold text-slate-950">
                          Select Vehicle <ChevronRight size={14} aria-hidden="true" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <button
                type="button"
                aria-pressed={!selectedVehicleId}
                className={`relative mt-3 flex w-full flex-col gap-3 rounded-2xl border p-3 text-left text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/40 sm:p-4 ${!selectedVehicleId ? 'border-amber-400 ring-2 ring-amber-400/30 bg-amber-500/10' : 'border-slate-700 bg-[#0F172A]/90 hover:border-amber-400/60'}`}
                onClick={() => chooseVehicle(null)}
              >
                <FleetVehicleVisual
                  name={anyAvailableLabel}
                  category={fleetCategory === 'Electric Vehicles (EV)' ? 'Electric Vehicle (EV)' : fleetCategory === 'Motorbikes (Work & Pay)' ? 'Motorbike' : 'Compact Car'}
                  className="w-full"
                />
                <span className="flex w-full items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-base font-bold leading-relaxed sm:text-lg">{anyAvailableLabel}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-slate-300">Match me with the fastest available unit</span>
                  </span>
                  {!selectedVehicleId && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950"><Check size={15} aria-hidden="true" /></span>}
                </span>
              </button>
              <div className="mt-5">
                <h2 className="text-base font-bold leading-relaxed text-amber-300">Standard Fleet Models &amp; Specs Catalog</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">Rates &amp; Deposit Confirmed Upon Lot Match</p>
                {(() => {
                  const track = fleetCategory === 'Compact Cars'
                    ? { label: 'Compact Petrol', category: 'Compact Car', defaultCount: 4 }
                    : fleetCategory === 'Electric Vehicles (EV)'
                      ? { label: 'Electric Vehicle (EV)', category: 'Electric Vehicle (EV)', defaultCount: 3 }
                      : { label: 'Work & Pay Motorbike', category: 'Motorbike', defaultCount: 3 }
                  const trackModels = STANDARD_FLEET_CATALOG.filter((model) => model.category === track.category)
                  const filteredModels = catalogExpanded
                    ? trackModels.filter((model) => `${model.name} ${model.specs}`.toLowerCase().includes(catalogSearch.trim().toLowerCase()))
                    : trackModels.slice(0, track.defaultCount)
                  const remainingCount = Math.max(trackModels.length - track.defaultCount, 0)
                  return (
                    <>
                {catalogExpanded && (
                  <div className="mt-4">
                    <label className="grid gap-1 text-xs font-semibold text-slate-300">
                      <span>Search {track.label} models</span>
                      <input
                        className={`${inputClass} w-full`}
                        type="search"
                        value={catalogSearch}
                        onChange={(event) => setCatalogSearch(event.target.value)}
                        placeholder="Search model or specification"
                      />
                    </label>
                  </div>
                )}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredModels.map((model) => {
                    const selected = selectedCatalogModel?.name === model.name
                    return <button key={model.name} type="button" aria-pressed={selected} onClick={() => chooseCatalogModel(model)} className={`w-full rounded-xl border p-3 text-left transition sm:p-4 ${selected ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700 bg-[#080E1E] hover:border-amber-400/60'}`}>
                      <FleetVehicleVisual name={model.name} category={model.category} className="w-full" />
                      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-base font-bold leading-relaxed text-white sm:text-lg">{model?.name || 'Fleet Model'}</p><p className="mt-1 text-sm leading-relaxed text-slate-300">{model?.category || 'Compact Car'}</p></div><span className="shrink-0 whitespace-nowrap rounded-full border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm font-bold text-slate-100">{vehicleCondition}</span></div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-200">{model?.specs || 'Specifications confirmed upon lot match.'}</p>
                      <p className="mt-3 text-sm font-semibold leading-relaxed text-amber-300">Rates &amp; Deposit Confirmed Upon Lot Match</p>
                    </button>
                  })}
                </div>
                {catalogExpanded && filteredModels.length === 0 && (
                  <p className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">No models match that search.</p>
                )}
                {remainingCount > 0 && (
                  <button
                    type="button"
                    className="mx-auto mt-4 flex w-full items-center justify-center rounded-xl border-2 border-amber-400/70 bg-amber-400/5 px-4 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-400/10 sm:w-auto"
                    aria-expanded={catalogExpanded}
                    onClick={() => {
                      setCatalogExpanded((current) => !current)
                      if (catalogExpanded) setCatalogSearch('')
                    }}
                  >
                    {catalogExpanded ? 'Show Fewer Models' : `View All ${track.label} Models (+${remainingCount})`}
                  </button>
                )}
                    </>
                  )
                })()}
              </div>
              {(selectedVehicle || selectedCatalogModel) && <section className="mt-4 rounded-xl border-2 border-amber-400/50 bg-amber-400/10 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Selected Vehicle Specification View</p>
                <h2 className="mt-1 text-lg font-bold text-white">{selectedVehicle ? vehicleSummary(selectedVehicle) : (selectedCatalogModel?.name || 'Fleet Model')}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div><dt className="text-slate-400">Engine / Battery</dt><dd className="mt-1 font-semibold text-white">{selectedVehicle?.specs_summary || (selectedCatalogModel?.specs || 'Specifications confirmed upon lot match').split(' • ')[0]}</dd></div>
                  <div><dt className="text-slate-400">Fuel / Range</dt><dd className="mt-1 font-semibold text-white">{selectedVehicle?.specs_summary || (selectedCatalogModel?.specs || '').split(' • ').slice(1, 3).join(' • ') || 'Confirmed upon lot match'}</dd></div>
                  <div><dt className="text-slate-400">Transmission</dt><dd className="mt-1 font-semibold text-white">{selectedVehicle?.transmission || selectedCatalogModel?.transmission || (selectedCatalogModel?.category === 'Electric Vehicle (EV)' ? 'Automatic' : 'See model specification')}</dd></div>
                  <div><dt className="text-slate-400">Condition</dt><dd className="mt-1 font-semibold text-white">{selectedCondition}</dd></div>
                </dl>
                <p className="mt-3 text-sm font-bold text-amber-200">{selectedVehicle ? `Real Lot Rates: GHS ${money(selectedVehicle.driver_weekly_rate)} / Week · GHS ${money(selectedVehicle.driver_monthly_rate)} / Month` : 'Rates Quoted Upon Dealer Match'}</p>
              </section>}
              <div className="mt-5 flex justify-end">
                <button type="button" className={buttonClass} onClick={() => { setGuidedStep(2); document.getElementById('apply-step-2')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>Continue to Identity &amp; KYC <ChevronRight size={18} /></button>
              </div>
            </section>
            )}

            {guidedStep === 2 && (
            <section id="apply-step-2" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
              <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
              <div className="p-5 sm:p-8">
                <div className="mb-6">
                  <p className="text-sm font-bold uppercase tracking-wider text-amber-700">Driver Recruitment</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">Complete your identity and eligibility details below.</p>
                </div>
                <div className="mb-6 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900/95 to-slate-800 p-4 text-sm font-semibold leading-relaxed text-amber-100">
                  GHS 0 Application Fee • Never pay anyone online • Onboarding deposits are paid only at the dealership after vehicle inspection.
                </div>
                <div className="mb-5 border-b border-slate-700 pb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Step 2: Identity, Ghana Card &amp; Live Selfie</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">Use clear, recent photos and confirm both previews before submitting.</p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full Name (as on Ghana Card)" icon={UserRound}><input className={inputClass} value={form.full_name} onChange={update('full_name')} required autoComplete="off" /></Field>
                  <Field label="Gender">
                    <div className="grid grid-cols-2 gap-2">
                      {['Male', 'Female'].map((gender) => <button key={gender} type="button" aria-pressed={form.gender === gender} onClick={() => setForm((current) => ({ ...current, gender }))} className={`rounded-lg border px-4 py-3 text-sm font-semibold ${form.gender === gender ? 'border-amber-400 bg-amber-500/15 text-amber-200' : 'border-slate-600 bg-slate-900 text-slate-300'}`}>{gender}</button>)}
                    </div>
                  </Field>
                  <Field label="Email Address" icon={Mail}><input className={inputClass} type="email" value={form.email} onChange={update('email')} placeholder="name@gmail.com" autoComplete="off" required /></Field>
                  <Field label="Ghana Card Number" icon={IdCard}>
                    <input
                      className={`${inputClass} ${cardFormatError ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : ''}`}
                      value={form.ghana_card_number}
                      onChange={update('ghana_card_number')}
                      placeholder="GHA-000000000-0"
                      autoCapitalize="characters"
                      pattern="GHA-[0-9]{9}-[0-9]"
                      minLength={15}
                      maxLength={15}
                      required
                      autoComplete="off"
                      aria-required="true"
                      aria-invalid={cardFormatError}
                      aria-describedby={cardFormatError ? 'ghana-card-format-error' : undefined}
                    />
                    {cardFormatError && <p id="ghana-card-format-error" className="mt-2 text-sm font-semibold text-red-700" role="alert">Invalid Ghana Card format. Must be GHA-XXXXXXXXX-X</p>}
                  </Field>
                  <GhanaPhoneField label="Phone / WhatsApp Number" value={form.phone_number} onChange={(phone) => setForm((current) => ({ ...current, phone_number: phone }))} required />
                  <Field label="Create 4-Digit Portal PIN" icon={LockKeyhole}>
                    <input className={inputClass} type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={form.portal_pin} onChange={(event) => setForm((current) => ({ ...current, portal_pin: event.target.value.replace(/\D/g, '').slice(0, 4) }))} placeholder="Choose a private PIN" autoComplete="off" required />
                    <p className="mt-2 text-xs font-normal leading-relaxed text-slate-500">Choose a PIN you do not use elsewhere. Do not use the last digits of your Ghana Card.</p>
                  </Field>
                  <Field label="Greater Accra Residential Zone" icon={MapPin}><select className={inputClass} value={form.area_of_residence} onChange={update('area_of_residence')} required><option value="">Select Greater Accra zone</option>{Object.entries(GREATER_ACCRA_ZONES).map(([group, zones]) => <optgroup key={group} label={group}>{zones.map((zone) => <option key={zone}>{zone}</option>)}</optgroup>)}</select></Field>
                  <Field label="Bolt / Uber / Yango Rating" icon={Star}><input className={inputClass} type="number" min="0" max="5" step="0.01" value={form.app_rating} onChange={update('app_rating')} placeholder="e.g. 4.85" required autoComplete="off" /></Field>
                  <Field label="Upload Clear Photo of Ghana Card (Front)" icon={IdCard}>
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 transition hover:border-amber-400">
                      <input id="ghana-card-photo" className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white`} type="file" accept="image/*" capture="environment" required onChange={chooseGhanaCardPhoto} autoComplete="off" />
                      <p className="mt-3 text-sm leading-relaxed text-slate-500">A clear, readable photo is required. The image is resized and stored privately.</p>
                      {photoPreview && <div className="mt-3 flex flex-wrap items-center gap-3"><img className="h-28 w-44 rounded-xl border-2 border-amber-400 object-cover shadow-lg" src={photoPreview} alt="Ghana Card front preview" /><span className="text-sm font-bold text-slate-200">Ghana Card preview — confirm it is readable</span><button type="button" className={secondaryButtonClass} onClick={() => document.getElementById('ghana-card-photo')?.click()}>Change Photo</button></div>}
                    </div>
                    {photoError && <p className="mt-2 text-sm font-semibold text-red-700" role="alert">{photoError}</p>}
                  </Field>
                  <Field label="Driver Selfie / Profile Photo" icon={Camera}>
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 transition hover:border-amber-400">
                      <input className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white`} type="file" accept="image/*" capture="user" required onChange={chooseProfilePhoto} />
                      <p className="mt-3 text-sm leading-relaxed text-slate-500">Required live selfie, resized for KYC and stored in your driver avatar.</p>
                      {profilePhotoPreview && <div className="mt-3 flex items-center gap-3"><img className="h-28 w-28 rounded-full border-4 border-amber-400 object-cover shadow-lg" src={profilePhotoPreview} alt="Driver selfie profile preview" /><span className="text-sm font-bold text-slate-700">Selfie preview — face clearly visible</span></div>}
                    </div>
                  </Field>
                  <Field label={motorbikeSelected ? 'DVLA Motorbike License' : 'DVLA License Class'} icon={BadgeCheck}>
                    <select className={inputClass} value={form.license_class} onChange={update('license_class')} required>
                      <option value="">Select class</option>
                      {(motorbikeSelected ? ['Class A'] : licenseClasses).map((item) => <option key={item}>{item}</option>)}
                    </select>
                    <p className="mt-1 text-xs font-semibold text-amber-300">{motorbikeSelected ? 'Motorbike track requires Class A' : 'Car / EV track requires Class B–F'}</p>
                  </Field>
                  <Field label="Years of Accra Commercial Driving Experience" icon={Clock3}><input className={inputClass} type="number" min="0" step="1" value={form.years_experience} onChange={update('years_experience')} required /></Field>
                  <Field label="Commitment Deposit Readiness" icon={ShieldCheck}><select className={inputClass} value={form.deposit_ready} onChange={update('deposit_ready')} required><option value="">Select readiness</option>{['Ready Now', 'Ready Within 2 Weeks', 'Not Ready'].map((item) => <option key={item}>{item}</option>)}</select></Field>
                </div>
                <div className="mt-6 flex flex-wrap justify-between gap-3">
                  <button type="button" className={secondaryButtonClass} onClick={() => setGuidedStep(1)}>Back to Vehicle</button>
                  <button type="button" className={buttonClass} onClick={() => setGuidedStep(3)}>Continue to Eligibility &amp; Guarantors <ChevronRight size={18} /></button>
                </div>
              </div>
            </section>
            )}

            {guidedStep === 3 && (
            <section id="apply-step-3" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
              <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
              <div className="p-5 sm:p-8">
                <div className="mb-5 border-b border-slate-700 pb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Step 3: Eligibility &amp; 2 Guarantors</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">Complete eligibility details and provide two credible guarantors.</p>
                </div>
                {motorbikeSelected && <section className="mt-5 rounded-2xl border border-amber-400/40 bg-amber-50 p-4 text-slateink">
                  <h3 className="font-bold text-navy">Work &amp; Pay Motorbike Program Rules</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {['Valid Class A Rider’s License', 'Mandatory DOT Helmet & Reflective Vest', 'GPS Tracker + Remote Cut-Off compliance', 'Bolt Bike / Yango / Courier experience + 2 credible guarantors'].map((rule) => <li key={rule} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-amber-700" />{rule}</li>)}
                  </ul>
                  <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-white p-3 text-sm font-semibold">
                    <input className="mt-1 h-4 w-4 accent-amber-700" type="checkbox" checked={motorbikeRulesAcknowledged} onChange={(event) => setMotorbikeRulesAcknowledged(event.target.checked)} required />
                    I acknowledge and agree to every Work &amp; Pay Motorbike Program Rule above.
                  </label>
                </section>}
                {evSelected && <section className="mt-5 rounded-2xl border border-cyan-400/40 bg-cyan-50 p-4 text-slateink">
                  <h3 className="font-bold text-navy">EV Charging Access</h3>
                  <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm font-semibold">
                    <input className="mt-1 h-4 w-4 accent-cyan-700" type="checkbox" checked={evChargingReady} onChange={(event) => setEvChargingReady(event.target.checked)} required />
                    I have overnight compound socket access or reliable access to an Accra fast-charging station.
                  </label>
                </section>}
                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold text-slateink">Preferred Remittance Schedule</legend>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">{paymentChoices.map((item) => {
                    const PaymentIcon = item === 'Daily' ? Sun : item === 'Weekly' ? CalendarDays : Calendar
                    const selected = form.payment_preference === item
                    return <label key={item} className={`group flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-all focus-within:ring-4 focus-within:ring-amber-500/25 ${selected ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-lg shadow-amber-500/10' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}>
                      <input className="sr-only" type="radio" name="payment_preference" value={item} checked={selected} onChange={update('payment_preference')} required />
                      <PaymentIcon size={20} className={selected ? 'text-amber-700' : 'text-slate-400'} />
                      {item}
                    </label>
                  })}</div>
                </fieldset>
                <label className={`mt-5 flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 text-sm leading-relaxed transition focus-within:ring-4 focus-within:ring-amber-300/40 ${nameConfirmed ? 'border-amber-400 bg-amber-400/10 text-slate-100' : 'border-amber-400/60 bg-slate-900/60 text-slate-200 hover:border-amber-400'}`}>
                  <input className="sr-only" type="checkbox" checked={nameConfirmed} onChange={(event) => setNameConfirmed(event.target.checked)} required />
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${nameConfirmed ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-400 bg-slate-800 text-transparent'}`}>
                    <Check size={18} aria-hidden="true" />
                  </span>
                  <span className="font-semibold">I confirm that the Full Name entered above matches my physical Ghana Card exactly. Applications with mismatched details will be declined.</span>
                </label>
                <div className="mt-5 space-y-3">
                  <GateQuestion
                    label={motorbikeSelected
                      ? 'Do you hold a valid DVLA Class A motorbike rider’s license and delivery, Bolt Bike, Yango, or courier experience?'
                      : 'Do you hold a valid DVLA Class B (or higher) commercial license and an active Bolt, Uber, or Yango driver account?'}
                    value={licenseGate} onChange={(value) => setLicenseGate(value)}
                  />
                  <GateQuestion
                    label="Can you provide 2 credible, employed or property-owning guarantors with valid Ghana Cards for verification?"
                    value={guarantorGate} onChange={changeGuarantorGate}
                  />
                  {guarantorGate === 'Yes' && <section className="rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-4 sm:col-span-2 sm:p-5">
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-white">Two Credible Guarantors</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">Provide both guarantors' details for verification. Their contact details are only available to Ibis Mobility & Fleet Services Operations.</p>
                    </div>
                    <div className="grid gap-4 lg:grid-cols-2">
                      {[1, 2].map((number) => (
                        <div key={number} className="rounded-xl border border-slate-700 bg-[#080E1E] p-3 sm:p-4">
                          <h4 className="mb-3 text-sm font-bold text-amber-300">Guarantor {number}</h4>
                          <div className="grid gap-3">
                            <Field label="Full Name">
                              <input className={inputClass} value={form[`guarantor_${number}_name`]} onChange={update(`guarantor_${number}_name`)} required autoComplete="off" />
                            </Field>
                            <GhanaPhoneField label="Phone Number" value={form[`guarantor_${number}_phone`]} onChange={(phone) => setForm((current) => ({ ...current, [`guarantor_${number}_phone`]: phone }))} required />
                            <Field label="Ghana Card Number">
                              <input className={inputClass} value={form[`guarantor_${number}_ghana_card`]} onChange={update(`guarantor_${number}_ghana_card`)} placeholder="GHA-000000000-0" pattern="GHA-[0-9]{9}-[0-9]" required autoComplete="off" />
                            </Field>
                            <Field label="Residential Area / GhanaPostGPS">
                              <input className={inputClass} value={form[`guarantor_${number}_residential_area`]} onChange={update(`guarantor_${number}_residential_area`)} required autoComplete="off" />
                            </Field>
                            <Field label="Relationship">
                              <input className={inputClass} value={form[`guarantor_${number}_relationship`]} onChange={update(`guarantor_${number}_relationship`)} required placeholder="e.g. Relative, colleague" />
                            </Field>
                            <Field label="Occupation">
                              <input className={inputClass} value={form[`guarantor_${number}_occupation`]} onChange={update(`guarantor_${number}_occupation`)} required placeholder="e.g. Teacher, trader" />
                            </Field>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>}
                </div>
                {rejected && <div className="mt-4"><Notice>Ibis Mobility & Fleet Services currently recruits experienced commercial drivers with a valid Class B+ license, an active driver account, and two credible guarantors.</Notice></div>}
                {duplicateApplication?.exists && <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4" role="alert">
                  <p className="font-semibold text-amber-950">An application with this Phone Number or Ghana Card is already on file.</p>
                  {duplicateApplication.full_name && <p className="mt-1 text-sm text-amber-900">Applicant: {duplicateApplication.full_name}{duplicateApplication.vetting_status ? ` · Status: ${duplicateApplication.vetting_status}` : ''}</p>}
                  {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
                  <Link className={`${buttonClass} mt-3`} to="/driver-portal">Open Driver Portal and Check Status</Link>
                </div>}
                {error && !duplicateApplication?.exists && <div className="mt-4"><Notice error>{error}</Notice></div>}
                <div className="mt-5 flex flex-wrap justify-between gap-3">
                  <button type="button" className={secondaryButtonClass} onClick={() => setGuidedStep(2)}>Back to Identity</button>
                  <button className={buttonClass} type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Application'}<ChevronRight size={18} /></button>
                </div>
              </div>
            </section>
            )}
            </>
            )}
          </form>
        )}
        <footer className="mt-8">
          <a
            className="mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-green-400/40 bg-gradient-to-r from-[#0B2F24] via-[#102A25] to-[#0F172A] p-5 text-center text-white shadow-xl shadow-green-950/20 transition hover:border-green-300/70 hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-400/30 sm:p-6"
            href={APPLY_SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp Support at 059 286 7978"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-green-300/40 bg-green-500/20 text-green-200"><MessageCircle size={24} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold uppercase tracking-[0.14em] text-green-300">Ibis Mobility & Fleet Services Weija Operations Desk</span>
              <span className="mt-1 block text-base font-bold leading-relaxed text-white">Weija Operations Desk • 059 286 7978</span>
              <span className="mt-1 block text-sm leading-relaxed text-slate-300">Mon–Sat • 8:00 AM – 6:00 PM</span>
            </span>
            <ExternalLink size={18} className="shrink-0 text-green-300" aria-hidden="true" />
          </a>
        </footer>
      </main>
    </Shell>
  )
}

function DriverPortalPage() {
  const { portalDriver, setPortalDriver } = useContext(AppShellContext)
  const [phone, setPhone] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [pin, setPin] = useState('')
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [gps, setGps] = useState(null)
  const [gpsRefreshKey, setGpsRefreshKey] = useState(0)
  const [gpsError, setGpsError] = useState('')
  const [cameras, setCameras] = useState(TRAFFITECH_CAMERA_FALLBACKS)
  const [radarMessage, setRadarMessage] = useState('')
  const [radarError, setRadarError] = useState('')
  const [lockedSectorId, setLockedSectorId] = useState('')
  const [expandedProgressStep, setExpandedProgressStep] = useState('')
  const [showContractBreakdown, setShowContractBreakdown] = useState(false)
  const [cameraName, setCameraName] = useState('')
  const [speedZone, setSpeedZone] = useState('town')
  const [reportingCamera, setReportingCamera] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [soundError, setSoundError] = useState('')
  const [sosConfirmation, setSosConfirmation] = useState(false)
  const [sosBusy, setSosBusy] = useState(false)
  const [sosError, setSosError] = useState('')
  const [sosResult, setSosResult] = useState(null)
  const [remittanceHistory, setRemittanceHistory] = useState([])
  const [remittanceHistoryDriverId, setRemittanceHistoryDriverId] = useState('')
  const [paymentNetwork, setPaymentNetwork] = useState(REMITTANCE_NETWORKS[0])
  const [transactionReference, setTransactionReference] = useState('')
  const [amountPaid, setAmountPaid] = useState('')
  const [remittanceReceiptFile, setRemittanceReceiptFile] = useState(null)
  const [remittanceReceiptPreviewUrl, setRemittanceReceiptPreviewUrl] = useState('')
  const [remittanceSubmitting, setRemittanceSubmitting] = useState(false)
  const [remittanceError, setRemittanceError] = useState('')
  const [remittanceNotice, setRemittanceNotice] = useState('')
  const audioContextRef = useRef(null)
  const alertedCameraIds = useRef(new Set())
  const remittanceReceiptInputRef = useRef(null)

  function avatarStorageKey(driverId) {
    return `ibis_avatar_${driverId}`
  }

  function avatarPhotoStorageKey(driverId) {
    return `ibis_avatar_url_${driverId}`
  }

  function applySavedAvatarPreference(nextProfile) {
    if (!nextProfile?.id) return nextProfile
    try {
      const savedPhotoUrl = window.localStorage.getItem(avatarPhotoStorageKey(nextProfile.id))
      if (savedPhotoUrl) return { ...nextProfile, profile_photo_url: savedPhotoUrl, portal_avatar_key: null }
      const savedKey = window.localStorage.getItem(avatarStorageKey(nextProfile.id))
      if (savedKey && driverPortraitImage(nextProfile.gender, savedKey)) {
        return { ...nextProfile, portal_avatar_key: savedKey, profile_photo_url: null }
      }
      return nextProfile.profile_photo_url
        ? { ...nextProfile, portal_avatar_key: null }
        : nextProfile
    } catch (storageError) {
      setError(`The saved avatar preference could not be loaded: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      return nextProfile
    }
  }

  useEffect(() => {
    if (!profile?.id) {
      setRemittanceHistory([])
      setRemittanceHistoryDriverId('')
      return undefined
    }
    const driverId = String(profile.id)
    setRemittanceHistoryDriverId('')
    try {
      setRemittanceHistory(readDriverRemittanceHistory(profile.id))
      setRemittanceHistoryDriverId(driverId)
      setRemittanceError('')
    } catch (historyError) {
      setRemittanceHistory([])
      setRemittanceHistoryDriverId(driverId)
      setRemittanceError(`Saved remittance history could not be loaded: ${historyError instanceof Error ? historyError.message : 'browser storage is unavailable.'}`)
    }
  }, [profile?.id])

  useEffect(() => {
    if (!remittanceReceiptPreviewUrl) return undefined
    return () => URL.revokeObjectURL(remittanceReceiptPreviewUrl)
  }, [remittanceReceiptPreviewUrl])

  useEffect(() => {
    const resetGoogleAuthBusy = () => setGoogleAuthBusy(false)
    const resetGoogleAuthBusyWhenVisible = () => {
      if (document.visibilityState === 'visible') resetGoogleAuthBusy()
    }
    window.addEventListener('pageshow', resetGoogleAuthBusy)
    document.addEventListener('visibilitychange', resetGoogleAuthBusyWhenVisible)
    return () => {
      window.removeEventListener('pageshow', resetGoogleAuthBusy)
      document.removeEventListener('visibilitychange', resetGoogleAuthBusyWhenVisible)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    async function syncAuthenticatedProfile(session) {
      if (!active) return
      if (!session?.user) {
        setProfile(null)
        setPortalDriver(null)
        setPhone('')
        setIdentifier('')
        setPin('')
        return
      }
      try {
        const { data, error: authProfileError } = await supabase.rpc('get_driver_portal_profile_by_auth')
        if (authProfileError) throw authProfileError
        if (!data) throw new Error('No driver profile is linked to this Google account.')
        if (!active) return
        const { data: avatarPreferences, error: avatarError } = await supabase.rpc('get_driver_portal_avatar_preferences')
        if (avatarError) throw avatarError
        if (!active) return
        setError('')
        const nextProfile = applySavedAvatarPreference({ ...data, ...avatarPreferences })
        setProfile(nextProfile)
        setPortalDriver(nextProfile)
        setPhone(data.phone || '')
        setIdentifier(data.email || data.phone || '')
        setAvatarFailed(false)
      } catch (authProfileError) {
        if (active) setError(authProfileError instanceof Error ? authProfileError.message : 'The signed-in account could not be matched to a driver profile.')
      }
    }
    supabase.auth.getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) throw sessionError
        return syncAuthenticatedProfile(data.session)
      })
      .catch((sessionError) => {
        if (active) setError(sessionError instanceof Error ? sessionError.message : 'Driver Portal authentication could not be checked.')
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => syncAuthenticatedProfile(session))
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [setPortalDriver])

  useEffect(() => {
    const handleGlobalSignOut = () => {
      setProfile(null)
      setPortalDriver(null)
      setPin('')
      setGps(null)
      setLockedSectorId('')
      setExpandedProgressStep('')
      setShowContractBreakdown(false)
      setSosResult(null)
      setSosConfirmation(false)
      alertedCameraIds.current.clear()
    }
    window.addEventListener('ibis-global-signout', handleGlobalSignOut)
    return () => window.removeEventListener('ibis-global-signout', handleGlobalSignOut)
  }, [setPortalDriver])

  async function continueWithGoogle() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setGoogleAuthBusy(true)
    setError('')
    try {
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/driver-portal` }
      })
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Google sign-in could not be started.')
    } finally {
      setGoogleAuthBusy(false)
    }
  }

  useEffect(() => {
    if (profile) return undefined
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setPin('')
        setError('')
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [profile])

  useEffect(() => {
    if (!profile?.id || !supabase) return undefined
    let active = true
    async function loadCameras() {
      try {
        const { data, error: cameraError } = await supabase
          .from('traffitech_cameras')
          .select('id, location_name, corridor, latitude, longitude, speed_limit_kmh, verified')
          .eq('verified', true)
        if (!active) return
        if (cameraError) {
          setRadarMessage(`Live camera data is unavailable: ${cameraError.message}`)
          return
        }
        setCameras(mergeTraffitechCameras(data || []))
        setRadarMessage('')
      } catch (cameraError) {
        if (active) setRadarMessage(`Live camera data is unavailable: ${cameraError instanceof Error ? cameraError.message : 'network request failed.'}`)
      }
    }
    loadCameras()
    return () => { active = false }
  }, [profile?.id])

  useEffect(() => {
    if (!profile?.id) return undefined
    setGps(null)
    if (!navigator.geolocation) {
      setGpsError('Device GPS is unavailable; the radar is using a verified Greater Accra sector.')
      return undefined
    }
    setGpsError('')
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setGps({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          speedKmh: coords.speed == null ? null : Math.max(0, Math.round(coords.speed * 3.6))
        })
        setGpsError('')
      },
      (locationError) => {
        const messages = {
          1: 'Location permission is unavailable; the radar is using a verified Greater Accra sector.',
          2: 'Device location could not be determined; the radar is using a verified Greater Accra sector.',
          3: 'Device GPS timed out; the radar is using a verified Greater Accra sector.'
        }
        setGps(null)
        setGpsError(messages[locationError.code] || 'Live location is currently unavailable.')
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 6000 }
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [profile?.id, gpsRefreshKey])

  useEffect(() => {
    if (!gps) return
    const cameraIds = new Set(cameras.map((camera) => String(camera.id)))
    alertedCameraIds.current.forEach((id) => {
      if (!cameraIds.has(id)) alertedCameraIds.current.delete(id)
    })
    cameras.forEach((camera) => {
      const distance = haversineDistanceMeters(gps.latitude, gps.longitude, Number(camera.latitude), Number(camera.longitude))
      const id = String(camera.id)
      const gpsIsAccurate = Number.isFinite(gps.accuracy) && gps.accuracy <= 120
      if (!gpsIsAccurate) alertedCameraIds.current.delete(id)
      if (distance > 450) alertedCameraIds.current.delete(id)
      if (gpsIsAccurate && distance <= 400 && !alertedCameraIds.current.has(id) && soundEnabled) {
        const played = playCameraProximityChime(audioContextRef.current)
        if (played) alertedCameraIds.current.add(id)
      }
    })
  }, [gps, cameras, soundEnabled])

  useEffect(() => () => {
    const audioContext = audioContextRef.current
    if (audioContext && audioContext.state !== 'closed') audioContext.close()
  }, [])

  function enableProximitySound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) {
      setSoundError('This browser does not support Web Audio proximity alerts.')
      return
    }
    try {
      if (!audioContextRef.current) audioContextRef.current = new AudioContextClass()
      audioContextRef.current.resume()
        .then(() => {
          setSoundEnabled(true)
          setSoundError('')
        })
        .catch((audioError) => setSoundError(audioError instanceof Error ? audioError.message : 'Proximity sound could not be enabled.'))
    } catch (audioError) {
      setSoundError(audioError instanceof Error ? audioError.message : 'Proximity sound could not be enabled.')
    }
  }

  async function reportCamera() {
    setRadarError('')
    setRadarMessage('')
    if (!supabase) { setRadarError(supabaseSetupMessage); return }
    if (!gps) { setRadarError('Wait for a live GPS location before pinning a camera.'); return }
    if (!Number.isFinite(gps.accuracy) || gps.accuracy > 120) {
      setRadarError('GPS accuracy must be 120m or better before pinning a camera.')
      return
    }
    if (!['Verified', 'Placed'].includes(profile?.vetting_status)) {
      setRadarError('Camera reports are available to verified and placed drivers.')
      return
    }
    if (gps.speedKmh != null && gps.speedKmh > 5) {
      setRadarError('For your safety, pull over before submitting a camera location.')
      return
    }
    if (!cameraName.trim()) { setRadarError('Enter a short location name for this camera.'); return }
    setReportingCamera(true)
    try {
      const { data, error: reportError } = await supabase.rpc('report_traffitech_camera', {
        p_phone: phone,
        p_pin: pin,
        p_location_name: cameraName.trim(),
        p_latitude: gps.latitude,
        p_longitude: gps.longitude,
        p_speed_limit_kmh: speedZone === 'town' ? 50 : 90
      })
      if (reportError) throw reportError
      if (data?.auth_error) throw new Error(data.auth_error)
      if (!data?.camera) throw new Error('The camera report was accepted without a camera record.')
      setCameras((current) => mergeTraffitechCameras([...current, data.camera]))
      setCameraName('')
      setRadarMessage('Camera location reported and added to the shared radar.')
      showFloatingToast('Camera pin added to TraffiTech radar')
    } catch (reportError) {
      setRadarError(reportError instanceof Error ? reportError.message : 'The camera location could not be submitted.')
    } finally {
      setReportingCamera(false)
    }
  }

  async function triggerSos() {
    setSosBusy(true)
    setSosError('')
    if (!supabase) {
      setSosError(supabaseSetupMessage)
      setSosBusy(false)
      return
    }
    try {
      const location = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('Location services are unavailable. Call emergency services directly.'))
          return
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000
        })
      })
      const { coords } = location
      if (coords.accuracy != null && coords.accuracy > 1000) {
        setSosError(`GPS accuracy is too low (±${Math.round(coords.accuracy)}m). Move outdoors and try again, or call emergency services directly.`)
        setSosBusy(false)
        return
      }
      const { data, error: alertError } = await supabase.rpc('trigger_driver_sos', {
        p_phone: phone,
        p_pin: pin,
        p_latitude: coords.latitude,
        p_longitude: coords.longitude,
        p_accuracy: coords.accuracy
      })
      if (alertError) throw alertError
      if (data?.auth_error) throw new Error(data.auth_error)
      if (!data?.google_maps_url) throw new Error('The SOS was sent, but its live map location was not returned.')
      setGps({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        speedKmh: coords.speed == null ? null : Math.max(0, Math.round(coords.speed * 3.6))
      })
      setGpsError('')
      setSosResult(data)
      setSosConfirmation(false)
    } catch (alertError) {
      const isLocationError = alertError && typeof alertError === 'object'
        && 'code' in alertError && [1, 2, 3].includes(alertError.code)
      const message = isLocationError
        ? 'Your live location could not be retrieved. Use the Police 191 or Emergency 112 buttons while you check location permission.'
        : alertError instanceof Error ? alertError.message : 'The Emergency SOS could not be sent.'
      setSosError(message)
    } finally {
      setSosBusy(false)
    }
  }

  async function logIn(event) {
    event.preventDefault()
    if (!identifier.trim()) { setError('Enter your Email Address or Phone Number.'); return }
    if (!/^\d{4}$/.test(pin)) { setError('Enter your four-digit Portal PIN.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    enableProximitySound()
    setBusy(true)
    setError('')
    try {
      const { data, error: loginError } = await supabase.rpc('get_driver_portal_profile', {
        p_identifier: identifier.trim(),
        p_pin: pin
      })
      if (loginError) {
        const isLockout = loginError.message.startsWith('Too many attempts.')
        setError(isLockout
          ? loginError.message
          : loginError.code === '28000'
            ? 'We could not find a driver profile for that phone number and PIN. Check your details and try again.'
            : loginError.message)
        return
      }
      if (data?.auth_error) {
        setError(data.auth_error)
        return
      }
      if (!data) { setError('We could not find a driver profile for that phone number and PIN. Check your details and try again.'); return }
      setPhone(data.phone || '')
      setIdentifier(identifier.trim())
      setAvatarFailed(false)
      const { data: avatarPreferences, error: avatarError } = await supabase.rpc('get_driver_portal_avatar_preferences', {
        p_identifier: identifier.trim(),
        p_pin: pin
      })
      if (avatarError) throw avatarError
      const nextProfile = applySavedAvatarPreference({ ...data, ...avatarPreferences })
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'The Driver Portal could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  function selectRemittanceReceipt(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setRemittanceReceiptFile(null)
      setRemittanceReceiptPreviewUrl('')
      event.currentTarget.value = ''
      setRemittanceError('Choose an image screenshot for the remittance receipt.')
      return
    }
    try {
      setRemittanceReceiptPreviewUrl(URL.createObjectURL(file))
      setRemittanceReceiptFile(file)
      setRemittanceError('')
      setRemittanceNotice('')
    } catch (previewError) {
      setRemittanceReceiptFile(null)
      setRemittanceReceiptPreviewUrl('')
      event.currentTarget.value = ''
      setRemittanceError(previewError instanceof Error ? `The receipt preview could not be created: ${previewError.message}` : 'The receipt preview could not be created.')
    }
  }

  async function submitRemittanceProof(event) {
    event.preventDefault()
    setRemittanceError('')
    setRemittanceNotice('')
    if (!supabase) { setRemittanceError(supabaseSetupMessage); return }
    if (!profile?.id || profile.vetting_status !== 'Placed') {
      setRemittanceError('Weekly remittance proof is available after a vehicle is assigned.')
      return
    }
    if (!transactionReference.trim()) {
      setRemittanceError('Enter the transaction ID or reference.')
      return
    }
    const parsedAmount = Number(amountPaid)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setRemittanceError('Enter an amount paid greater than GHS 0.')
      return
    }
    if (!remittanceReceiptFile) {
      setRemittanceError('Upload a receipt screenshot before submitting.')
      return
    }

    setRemittanceSubmitting(true)
    try {
      const compressedReceipt = await compressImage(remittanceReceiptFile, 1200)
      if (compressedReceipt.size > 5 * 1024 * 1024) {
        throw new Error('The compressed receipt exceeds the 5 MB upload limit. Choose a smaller screenshot.')
      }
      const paymentId = crypto.randomUUID()
      const submittedAt = new Date().toISOString()
      const proof = {
        paymentId,
        driverId: String(profile.id),
        driverName: String(profile.full_name || 'Driver'),
        driverPhone: String(profile.phone || phone || ''),
        paymentNetwork,
        transactionReference: transactionReference.trim(),
        amountPaid: Number(parsedAmount.toFixed(2)),
        status: 'Pending Verification',
        submittedAt,
        receiptPath: `${paymentId}.jpg`,
        version: 1
      }
      const { error: uploadError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .upload(proof.receiptPath, compressedReceipt, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
          metadata: remittanceProofMetadata(proof, proof.status, proof.version)
        })
      if (uploadError) throw uploadError

      setRemittanceHistory((current) => [proof, ...current.filter((record) => record.paymentId !== paymentId)])
      setRemittanceHistoryDriverId(String(profile.id))
      let localHistoryWarning = ''
      try {
        const savedHistory = readDriverRemittanceHistory(profile.id)
        writeDriverRemittanceHistory(profile.id, [proof, ...savedHistory.filter((record) => record.paymentId !== paymentId)])
      } catch (storageError) {
        localHistoryWarning = `The proof was uploaded, but this device could not save its local history: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`
      }
      setRemittanceNotice('Receipt submitted. Status: Pending Verification.')
      if (localHistoryWarning) setRemittanceError(localHistoryWarning)
      showFloatingToast('Weekly remittance proof submitted')
      setTransactionReference('')
      setAmountPaid('')
      setRemittanceReceiptFile(null)
      setRemittanceReceiptPreviewUrl('')
      if (remittanceReceiptInputRef.current) remittanceReceiptInputRef.current.value = ''
    } catch (uploadError) {
      setRemittanceError(uploadError instanceof Error ? uploadError.message : 'The remittance proof could not be submitted.')
    } finally {
      setRemittanceSubmitting(false)
    }
  }

  async function uploadProfilePhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!canEditPortrait) { setError('Only the signed-in driver can change this profile photo.'); return }
    if (!file.type.startsWith('image/')) { setError('Choose a valid image file for your profile photo.'); return }
    if (!supabase || !profile) { setError(supabaseSetupMessage || 'Log in before changing your profile photo.'); return }
    setBusy(true)
    setSavingAvatar(true)
    setError('')
    try {
      const compressedPhoto = await compressImage(file, 600)
      const photoPath = `${profile.id}/${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await supabase.storage
        .from(DRIVER_AVATAR_BUCKET)
        .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
      if (uploadError) { setError(`Your profile photo could not be uploaded: ${uploadError.message}`); return }
      const photoUrl = supabase.storage.from(DRIVER_AVATAR_BUCKET).getPublicUrl(photoPath).data.publicUrl
      const { data: authSession } = await supabase.auth.getSession()
      const { data: updateData, error: updateError } = authSession.session?.user
        ? await supabase.rpc('update_driver_profile_photo_by_auth', { p_photo_url: photoUrl })
        : await supabase.rpc('update_driver_profile_photo', {
            p_phone: phone,
            p_pin: pin,
            p_photo_url: photoUrl
          })
      if (updateError) { setError(`The photo uploaded, but could not be linked to your profile: ${updateError.message}`); return }
      if (!updateData) { setError('The photo uploaded, but the profile update was not authorized. Sign in again and retry.'); return }
      try {
        window.localStorage.setItem(avatarPhotoStorageKey(profile.id), photoUrl)
        window.localStorage.removeItem(avatarStorageKey(profile.id))
      } catch (storageError) {
        setError(`The custom photo was saved, but its preference could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      setAvatarFailed(false)
      const nextProfile = { ...profile, profile_photo_url: photoUrl, portal_avatar_key: null }
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'The profile photo could not be saved.')
    } finally {
      setBusy(false)
      setSavingAvatar(false)
    }
  }

  async function refreshProfile() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setBusy(true)
    setError('')
    try {
      const { data: authSession } = await supabase.auth.getSession()
      const profileResult = authSession.session?.user
        ? await supabase.rpc('get_driver_portal_profile_by_auth')
        : await supabase.rpc('get_driver_portal_profile', {
            p_identifier: identifier || phone,
            p_pin: pin
          })
      const { data, error: refreshError } = profileResult
      if (refreshError) { setError('Your profile could not be refreshed. Please log in again.'); return }
      if (data?.auth_error) { setError(data.auth_error); return }
      if (!data) { setError('Your profile could not be refreshed. Please log in again.'); return }
      const avatarResult = authSession.session?.user
        ? await supabase.rpc('get_driver_portal_avatar_preferences')
        : await supabase.rpc('get_driver_portal_avatar_preferences', {
            p_identifier: identifier || phone,
            p_pin: pin
          })
      if (avatarResult.error) throw avatarResult.error
      const nextProfile = applySavedAvatarPreference({ ...data, ...avatarResult.data })
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
      setAvatarFailed(false)
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Your profile could not be refreshed.')
    } finally {
      setBusy(false)
    }
  }

  async function saveAvatarSelection(avatarKey) {
    if (!canEditPortrait) { setError('Only the signed-in driver can change this portrait.'); return }
    if (!supabase || !profile) { setError('Log in before selecting an avatar.'); return }
    const optimisticProfile = { ...profile, portal_avatar_key: avatarKey, profile_photo_url: null }
    setProfile(optimisticProfile)
    setPortalDriver(optimisticProfile)
    setAvatarFailed(false)
    setSavingAvatar(true)
    setError('')
    try {
      const { error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      const { data, error: avatarError } = await supabase.rpc('set_driver_portal_avatar', {
        p_identifier: identifier || phone,
        p_pin: pin,
        p_avatar_key: avatarKey
      })
      if (avatarError) throw avatarError
      try {
        window.localStorage.setItem(avatarStorageKey(profile.id), avatarKey)
        window.localStorage.removeItem(avatarPhotoStorageKey(profile.id))
      } catch (storageError) {
        setError(`The selected avatar was saved to your driver profile, but could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      const nextProfile = { ...optimisticProfile, ...data, portal_avatar_key: avatarKey, profile_photo_url: null }
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
    } catch (avatarError) {
      setProfile(profile)
      setPortalDriver(profile)
      setError(avatarError instanceof Error ? avatarError.message : 'The selected avatar could not be saved.')
    } finally {
      setSavingAvatar(false)
    }
  }

  const visibleRemittanceHistory = profile?.id && remittanceHistoryDriverId === String(profile.id) ? remittanceHistory : []

  if (!profile) {
    return <Shell title="Driver Portal">
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-800 shadow-2xl shadow-slate-950/30">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-amber-400 to-yellow-200" />
          <div className="p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300"><LockKeyhole /></div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">Ibis Mobility & Fleet Services</p>
            <h1 className="mt-2 text-2xl font-bold text-white">Driver Portal</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Check your application and placement progress at any time.</p>
            <form className="mt-6 space-y-4" onSubmit={logIn}>
              <button type="button" className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-500/60 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60" onClick={continueWithGoogle} disabled={googleAuthBusy}>
                <GoogleIcon />{googleAuthBusy ? 'Connecting…' : 'Continue with Google'}
              </button>
              <div className="flex items-center gap-3" aria-label="Or sign in with email or phone">
                <span className="h-px flex-1 bg-slate-700" />
                <span className="text-[10px] font-bold tracking-[0.14em] text-slate-400">OR SIGN IN WITH EMAIL OR PHONE</span>
                <span className="h-px flex-1 bg-slate-700" />
              </div>
              <Field label="Email Address or Phone Number" icon={Phone}><input className={inputClass} type="text" autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="name@gmail.com or 059 286 7978" required /></Field>
              <Field label="4-Digit PIN" icon={LockKeyhole}><input className={inputClass} type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required /><a className="mt-2 inline-flex text-xs font-semibold text-amber-300 hover:underline" href="https://wa.me/233592867978?text=Hello%20Weija%20Operations%20Desk%2C%20I%20need%20help%20resetting%20my%20Driver%20Portal%20PIN." target="_blank" rel="noreferrer">Forgot PIN? Contact Weija Desk</a></Field>
              <p className="text-xs leading-relaxed text-slate-400">Use the private 4-digit PIN you created during your application. For an account created before PIN setup was required, contact Operations to reset it.</p>
              {error && <Notice error>{error}</Notice>}
              <button className={`${buttonClass} w-full`} type="submit" disabled={busy}>{busy ? 'Checking…' : 'Open My Driver Portal'}<ChevronRight size={18} /></button>
            </form>
            <p className="mt-5 text-center text-sm text-slate-400">New to Ibis Mobility & Fleet Services? <Link className="font-semibold text-amber-300 hover:underline" to="/apply">Apply here</Link></p>
          </div>
        </section>
        <a
          className="mx-auto mt-8 flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-green-400/40 bg-gradient-to-r from-[#0B2F24] via-[#102A25] to-[#0F172A] p-5 text-center text-white shadow-xl sm:p-6"
          href="https://wa.me/233592867978?text=Hello%20Ibis%20Mobility%20%26%20Fleet%20Services"
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp Ibis Mobility & Fleet Services Weija Operations Desk"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-green-300/40 bg-green-500/20 text-green-200"><MessageCircle size={24} /></span>
          <span className="block text-xs font-bold uppercase tracking-[0.14em] text-green-300">Ibis Mobility &amp; Fleet Services — Weija Operations Desk</span>
          <span className="block text-base font-bold leading-relaxed">059 286 7978</span>
        </a>
      </main>
    </Shell>
  }

  const verified = ['Verified', 'Placed'].includes(profile.vetting_status)
  const rejected = profile.vetting_status === 'Rejected'
  const statusText = profile.vetting_status || 'Pending'
  const maskedCard = profile.ghana_card ? `GHA-•••••••••-${String(profile.ghana_card).slice(-1)}` : 'Ghana Card on file'
  const sectorChoices = GREATER_ACCRA_RADAR_SECTORS.map((sector) => ({
    ...sector,
    checkpoint: cameras.find((camera) => camera.verified === true
      && camera.latitude != null
      && camera.longitude != null
      && Number.isFinite(Number(camera.latitude))
      && Number.isFinite(Number(camera.longitude))
      && sector.match.test(camera.location_name))
  })).filter((sector) => sector.checkpoint)
  const activeSector = sectorChoices.find((sector) => sector.id === lockedSectorId)
    || (!gps ? sectorChoices[0] : null)
  const radarPosition = activeSector
    ? { latitude: Number(activeSector.checkpoint.latitude), longitude: Number(activeSector.checkpoint.longitude) }
    : gps
  const verifiedCameras = cameras.filter((camera) => camera.verified === true
    && camera.latitude != null
    && camera.longitude != null
    && Number.isFinite(Number(camera.latitude))
    && Number.isFinite(Number(camera.longitude)))
  const cameraDistances = radarPosition
    ? verifiedCameras.map((camera) => ({
      ...camera,
      distanceMeters: haversineDistanceMeters(radarPosition.latitude, radarPosition.longitude, Number(camera.latitude), Number(camera.longitude))
    })).sort((first, second) => first.distanceMeters - second.distanceMeters)
    : []
  const nearestCamera = gps && Number.isFinite(gps.accuracy) && gps.accuracy <= 120
    ? verifiedCameras.map((camera) => ({
      ...camera,
      distanceMeters: haversineDistanceMeters(gps.latitude, gps.longitude, Number(camera.latitude), Number(camera.longitude))
    })).find((camera) => camera.distanceMeters <= 400)
    : null
  const nearestCheckpoint = cameraDistances[0]
  const nearestBearing = nearestCheckpoint && radarPosition
    ? initialBearingDegrees(radarPosition.latitude, radarPosition.longitude, Number(nearestCheckpoint.latitude), Number(nearestCheckpoint.longitude))
    : null
  const currentSpeedLimit = speedZone === 'town' ? 50 : 90
  const canPinCamera = ['Verified', 'Placed'].includes(profile.vetting_status)
    && gps
    && Number.isFinite(gps.accuracy)
    && gps.accuracy <= 120
    && !(gps.speedKmh != null && gps.speedKmh > 5)
  const vehicleCategory = profile.vehicle_category || 'Compact Car'
  const baselineTerms = vehicleCategory === 'Motorbike'
    ? { initial_deposit: 1500, weekly_rate: 350, contract_duration_months: 12 }
    : ['Electric Vehicle (EV)', 'EV / Hybrid'].includes(vehicleCategory)
      ? { initial_deposit: 4500, weekly_rate: 900, contract_duration_months: 36 }
      : { initial_deposit: 3500, weekly_rate: 750, contract_duration_months: 36 }
  const vehicleTerms = profile.vehicle_terms || baselineTerms
  const depositText = vehicleTerms.initial_deposit == null ? 'Not set' : `GHS ${money(vehicleTerms.initial_deposit)}`
  const weeklyRateText = `GHS ${money(vehicleTerms.weekly_rate)}/wk`
  const contractDuration = vehicleTerms.contract_duration_months ?? baselineTerms.contract_duration_months
  const cardStatus = profile.ghana_card_verification_status
    || (profile.ghana_card_verified === true ? 'Verified' : profile.ghana_card ? 'On file · verification pending' : 'Not provided')
  const guarantorStatus = profile.guarantor_verification_status
    || (profile.has_two_guarantors ? 'Submitted · verification pending' : 'Not confirmed')
  const inspectionStatus = profile.inspection_status
    || (profile.vetting_status === 'Placed' ? 'Confirm inspection record with Weija Desk' : 'Vehicle inspection required before deposit or handover')
  const profilePortraitPath = driverPortraitImage(profile.gender, profile.portal_avatar_key)
  const canEditPortrait = Boolean(
    profile.id
    && portalDriver?.id
    && String(portalDriver.id) === String(profile.id)
  )
  const sosMapUrl = sosResult?.google_maps_url || ''
  const sosMessage = `EMERGENCY SOS: ${profile.full_name} needs assistance. Current status: ${statusText}. Live location: ${sosMapUrl}`
  const sosWhatsappUrl = sosResult
    ? `https://wa.me/${IBIS_WHATSAPP_NUMBER}?text=${encodeURIComponent(sosMessage)}`
    : ''
  const dealerPhone = sosResult?.dealer_phone || ''
  const dealerSosUrl = dealerPhone && isValidGhanaPhoneNumber(dealerPhone)
    ? `https://wa.me/${normalizeGhanaPhoneNumber(dealerPhone)}?text=${encodeURIComponent(sosMessage)}`
    : ''

  return <Shell title="Driver Portal">
    <main className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 px-4 pt-6 pb-32 sm:px-6 sm:pt-10 lg:grid-cols-12">
      <div className="self-start space-y-5 lg:sticky lg:top-24 lg:col-span-4">
      <section className="overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-800 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-7">
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex shrink-0 flex-col items-center gap-3">
            <div className="portal-avatar-bezel relative flex h-48 w-48 items-center justify-center rounded-full p-2">
              <div className="relative h-full w-full overflow-hidden rounded-full border border-amber-200/70 bg-slate-900">
                {profile.profile_photo_url && !avatarFailed
                  ? <img className="h-full w-full object-cover" src={profile.profile_photo_url} alt={`${profile.full_name} profile`} onError={() => setAvatarFailed(true)} />
                  : profilePortraitPath
                    ? <img className="h-full w-full object-cover" src={profilePortraitPath} alt={`${profile.gender} driver portrait`} />
                    : <UserRound className="absolute inset-0 m-auto text-amber-300" size={62} aria-hidden="true" />}
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200/70 bg-[#0d111a]/90 px-3 py-1 text-[10px] font-black tracking-[0.16em] text-amber-200">SELECTED</span>
              </div>
            </div>
            {canEditPortrait && <label className={`${secondaryButtonClass} cursor-pointer px-3 py-2`}>
              <Camera size={16} /><span>{busy ? 'Saving…' : 'Upload Custom Photo'}</span>
              <input className="sr-only" type="file" accept="image/*" capture="user" disabled={busy || savingAvatar || !canEditPortrait} onChange={uploadProfilePhoto} />
            </label>}
          </div>
          <div className="min-w-0 w-full">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Driver Profile</p>
            <h1 className="mt-1 break-words text-2xl font-bold sm:text-3xl">{profile.full_name}</h1>
            <p className="mt-1 text-sm text-slate-300">{profile.area || 'Area not provided'} · {profile.phone}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full border border-slate-600 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-200">Ghana Card: {maskedCard}</span>
              {profile.gender && <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">{profile.gender}</span>}
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200"><Star size={13} />Bolt / Uber rating: {profile.bolt_uber_rating ?? '—'}</span>
            </div>
            <div className="mt-4">
              {verified
                ? <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/60 bg-emerald-400/15 px-4 py-2 text-xs font-black tracking-[0.08em] text-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.18)]"><CircleCheck size={17} />Ibis Mobility & Fleet Services VERIFIED DRIVER</span>
                : <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${rejected ? 'border-rose-300/50 bg-rose-400/10 text-rose-200' : 'border-slate-400/60 bg-slate-800 text-slate-200'}`}><Clock3 size={16} />{rejected ? 'Application not approved' : 'Under Review'}</span>}
            </div>
            {profile.gender && canEditPortrait && <div className="mt-5">
              <p className="text-left text-xs font-bold uppercase tracking-[0.14em] text-slate-400">{profile.gender} Portraits</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[1, 2, 3].map((number) => {
                  const key = `${profile.gender.toLowerCase()}-${number}`
                  return <button key={key} type="button" aria-label={`Select ${profile.gender} portrait ${number}`} aria-pressed={profile.portal_avatar_key === key} aria-busy={savingAvatar} onClick={() => saveAvatarSelection(key)} disabled={!canEditPortrait || savingAvatar} className={`overflow-hidden rounded-xl border-2 transition ${profile.portal_avatar_key === key ? 'border-amber-300 ring-2 ring-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.45)]' : 'border-slate-700 hover:border-amber-400/60'}`}>
                    <img className="aspect-square w-full object-cover" src={driverPortraitImage(profile.gender, key)} alt={`${profile.gender} ${key.endsWith('-1') ? 'locs' : key.endsWith('-2') ? 'afro' : 'rider'} portrait`} />
                  </button>
                })}
              </div>
            </div>}
          </div>
        </div>
      </section>
      </div>

      <div className="flex flex-col gap-5 lg:col-span-8">
      {error && <Notice error>{error}</Notice>}

      {!pin && (
        <section className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 text-white">
          <label className="block text-sm font-semibold" htmlFor="oauth-driver-pin">Enter your 4-digit Driver PIN to use secure portal actions</label>
          <input id="oauth-driver-pin" className={`${inputClass} mt-2 max-w-xs`} type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} />
          <p className="mt-2 text-xs leading-relaxed text-slate-400">Your Google account identifies your profile; this PIN remains required for secure driver actions.</p>
        </section>
      )}

      <section className="order-3 rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-5 text-white shadow-lg sm:p-6">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Your Progress</h2><button type="button" className={`${secondaryButtonClass} px-3 py-2`} onClick={refreshProfile} disabled={busy}><RefreshCw size={15} />{busy ? 'Refreshing…' : 'Refresh Status'}</button></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <PortalProgressStep number="01" title="Application Received" state="complete" detail="Your application is in our system." expanded={expandedProgressStep === '01'} onClick={() => setExpandedProgressStep((current) => current === '01' ? '' : '01')} details={[`Application status: ${statusText}`, `Ghana Card: ${cardStatus}`, `Guarantors: ${guarantorStatus}`]} />
          <PortalProgressStep number="02" title="Ghana Card & Video Vetting" state={verified ? 'complete' : rejected ? 'rejected' : 'active'} detail={verified ? 'Identity and eligibility checks completed.' : rejected ? 'Review completed.' : 'Our team is reviewing your documents.'} expanded={expandedProgressStep === '02'} onClick={() => setExpandedProgressStep((current) => current === '02' ? '' : '02')} details={[`Ghana Card: ${cardStatus}`, `Guarantors: ${guarantorStatus}`, `Vetting status: ${statusText}`]} />
          <PortalProgressStep number="03" title="Lot Assignment & Handover" state={profile.vetting_status === 'Placed' ? 'complete' : profile.vetting_status === 'Verified' ? 'active' : 'waiting'} detail={profile.vetting_status === 'Placed' ? 'Your vehicle handover is recorded.' : profile.vetting_status === 'Verified' ? 'You are verified and awaiting assignment.' : 'Available after successful vetting.'} expanded={expandedProgressStep === '03'} onClick={() => setExpandedProgressStep((current) => current === '03' ? '' : '03')} details={[`Assignment status: ${statusText}`, `Weija Desk inspection: ${inspectionStatus}`, 'Onboarding deposits are paid at the dealership only after vehicle inspection.']} />
        </div>
        {rejected && <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm leading-relaxed text-rose-100">Your application was not approved at this time. Contact the Ibis Mobility & Fleet Services desk if you need help or would like clarification.</div>}
      </section>

      <section className="order-1 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-900 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className={`traffitech-radar relative rounded-xl border border-amber-300/30 bg-amber-400/10 p-2.5 text-amber-200 ${gps || activeSector ? 'is-active' : ''}`}><span className="traffitech-radar-pulse" style={{ borderColor: 'rgba(251,191,36,0.8)' }} aria-hidden="true" /><ShieldCheck size={22} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">TraffiTech-GH Driver Shield</p>
              <h2 className="mt-1 text-lg font-bold">400-Meter GPS Camera Radar</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">Live proximity alerts use device GPS when available; verified sector locks keep the radar active indoors. Always follow posted signs and road rules.</p>
            </div>
          </div>
          <button type="button" onClick={enableProximitySound} className="inline-flex shrink-0 items-center justify-center rounded-lg border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/30">
            {soundEnabled ? 'Proximity Chime Enabled' : 'Enable Proximity Chime'}
          </button>
        </div>
        <div className="mt-5 grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_250px]">
          <div className="min-w-0">
            <p className="mb-3 text-center text-xs font-black uppercase tracking-[0.18em] text-amber-200">Live 400m Perimeter Radar</p>
            <PerimeterRadar checkpoint={nearestCheckpoint} bearing={nearestBearing} />
          </div>
          <aside className="grid gap-2 rounded-xl border border-amber-300/20 bg-[#080E1E] p-4" aria-label="Live telemetry readout">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-200">Live Telemetry</p>
            <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Zone</p><p className="mt-1 text-sm font-semibold text-white">{activeSector?.label || nearestCheckpoint?.corridor || profile.area || 'Greater Accra'}</p></div>
            <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Nearest Checkpoint</p><p className="mt-1 text-sm font-semibold text-white">{nearestCheckpoint ? `${nearestCheckpoint.location_name} · ${Math.round(nearestCheckpoint.distanceMeters)}m` : 'No verified checkpoint available'}</p></div>
            <div className="grid grid-cols-3 gap-2">
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Speed</p><p className="mt-1 text-lg font-black tabular-nums text-white">{gps?.speedKmh == null ? '—' : gps.speedKmh}<span className="ml-1 text-xs font-semibold text-slate-400">km/h</span></p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Bearing</p><p className="mt-1 text-lg font-black tabular-nums text-white">{nearestBearing == null ? '—' : Math.round(nearestBearing)}°</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Speed Limit</p><p className="mt-1 text-lg font-black tabular-nums text-white">{currentSpeedLimit}<span className="ml-1 text-xs font-semibold text-slate-400">km/h</span></p></div>
            </div>
            <p className="text-xs text-slate-400">{gps ? `${gps.accuracy <= 120 ? 'Device GPS locked' : 'Device GPS weak fix'}${gps.accuracy == null ? '' : ` · ±${Math.round(gps.accuracy)}m`}` : activeSector ? 'Using verified sector reference · no live GPS fix' : 'Waiting for GPS or a verified sector'}</p>
            <button type="button" className="mt-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20" onClick={() => { setLockedSectorId(''); setGps(null); setGpsRefreshKey((current) => current + 1) }}>Enable / Re-Lock GPS</button>
            <button type="button" className="rounded-lg border border-amber-300/30 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/10" onClick={enableProximitySound}>{soundEnabled ? 'Sonar: On' : 'Sonar: Off'}</button>
          </aside>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {[{ id: 'town', label: 'Town · 50 km/h' }, { id: 'highway', label: 'Highway · 90 km/h' }].map((zone) => <button key={zone.id} type="button" aria-pressed={speedZone === zone.id} onClick={() => setSpeedZone(zone.id)} className={`rounded-lg border px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/25 ${speedZone === zone.id ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-slate-600 bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>{zone.label}</button>)}
          <label className="grid gap-1 text-xs font-semibold text-amber-100">
            <span>Lock Greater Accra Sector</span>
            <select className="min-h-10 rounded-lg border border-amber-400/40 bg-[#080E1E] px-3 py-2 text-xs text-white focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/30" value={activeSector?.id || ''} onChange={(event) => setLockedSectorId(event.target.value)}>
              {gps && <option value="">Use live device GPS</option>}
              {sectorChoices.map((sector) => <option key={sector.id} value={sector.id}>{sector.label} · {sector.checkpoint.location_name}</option>)}
            </select>
          </label>
          <span className="text-xs text-slate-400">Advisory limit {currentSpeedLimit} km/h · {gps?.accuracy != null ? `GPS ±${Math.round(gps.accuracy)}m` : activeSector ? 'Verified sector reference' : 'Awaiting GPS fix'}</span>
        </div>

        <div className="mt-5 border-t border-amber-400/20 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-amber-100">Nearby Camera Hotspots</h3>
            <span className="text-xs font-semibold text-slate-400">{gps && !activeSector ? 'Sorted by live GPS distance' : activeSector ? 'Sorted from verified sector reference' : 'Verified checkpoints'}</span>
          </div>
          {cameraDistances.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {cameraDistances.slice(0, 8).map((camera) => <div key={camera.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-700 bg-[#080E1E] px-3 py-2.5">
              <div className="min-w-0"><p className="truncate text-sm font-bold text-white">{camera.location_name}</p><p className="mt-1 text-xs text-slate-400">{camera.corridor || 'Accra corridor'} · {camera.speed_limit_kmh || 50} km/h</p></div>
              <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${camera.distanceMeters <= 400 ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-200'}`}>{camera.distanceMeters < 1000 ? `${Math.round(camera.distanceMeters)}m` : `${(camera.distanceMeters / 1000).toFixed(1)}km`}</span>
            </div>)}
          </div> : <p className="mt-3 text-sm text-slate-400">No verified checkpoints are available in the selected area.</p>}
        </div>

        {gpsError && <p role="status" className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{gpsError}</p>}
        {radarMessage && <p role="status" className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100">{radarMessage}</p>}
        {soundError && <p role="status" className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{soundError}</p>}
        {nearestCamera && <div role="alert" aria-live="assertive" className="mt-4 animate-pulse rounded-xl border-2 border-amber-300 bg-amber-400 px-4 py-4 text-center text-base font-black leading-relaxed text-slate-950 shadow-[0_0_26px_rgba(251,191,36,0.28)] sm:text-lg">
          TRAFFITECH CAMERA AHEAD — {Math.round(nearestCamera.distanceMeters)}m ({nearestCamera.location_name} • Limit: {nearestCamera.speed_limit_kmh} km/h)
        </div>}

        <div className="mt-5 rounded-xl border border-slate-700 bg-slate-900/70 p-4">
          <div>
            <h3 className="font-bold text-white">Community Camera Pin</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">Verified and placed drivers can share a checkpoint at their current location. Only submit when safely stopped.</p>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="grid gap-1 text-xs font-semibold text-slate-300">
              <span>Camera location name</span>
              <input className={inputClass} value={cameraName} onChange={(event) => setCameraName(event.target.value)} maxLength={120} placeholder="e.g. Weija Junction" />
            </label>
            <button type="button" className={`${buttonClass} w-full self-end sm:w-auto`} onClick={reportCamera} disabled={!canPinCamera || reportingCamera}>
              <MapPin size={16} aria-hidden="true" />{reportingCamera ? 'Pinning…' : 'Pin New Camera Here (400m Radar)'}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-400">This pin will use the {currentSpeedLimit} km/h {speedZone === 'town' ? 'Town' : 'Highway'} limit.</p>
          {!['Verified', 'Placed'].includes(profile.vetting_status) && <p className="mt-2 text-xs text-amber-200">Camera reporting is available after driver verification.</p>}
          {gps?.speedKmh != null && gps.speedKmh > 5 && <p className="mt-2 text-xs font-semibold text-amber-200">Stop safely before submitting a camera pin.</p>}
          {radarError && <p role="alert" className="mt-2 text-sm text-rose-300">{radarError}</p>}
        </div>

        <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
          <h3 className="text-sm font-bold text-amber-100">GPS-MTTD Anti-Scam Checklist</h3>
          <ul className="mt-2 grid gap-2 text-xs leading-relaxed text-slate-300 sm:grid-cols-2">
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Confirm posted road signs; camera reports are advisory and may be outdated.</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Never pay a roadside penalty through an unsolicited link or personal mobile-money number.</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Use official Ghana Police channels to verify any enforcement notice.</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Do not handle your phone while driving; pull over or ask a passenger to report.</li>
          </ul>
        </div>
      </section>

      <section className="order-4 rounded-2xl border border-rose-500/40 bg-gradient-to-br from-[#250B13] via-[#170D18] to-[#0F172A] p-5 text-white shadow-lg shadow-rose-950/20 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-2.5 text-rose-200"><MapPin size={22} aria-hidden="true" /></div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-300">Emergency SOS &amp; Live Location</p>
            <h2 className="mt-1 text-lg font-bold">Need urgent assistance?</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">SOS shares your name, vehicle summary, and current GPS location with the Ibis Mobility & Fleet Services Operations team.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="inline-flex items-center justify-center rounded-lg border border-rose-300/40 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-100 hover:bg-rose-500/25" href="tel:191">Call Police 191</a>
          <a className="inline-flex items-center justify-center rounded-lg border border-rose-300/40 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-100 hover:bg-rose-500/25" href="tel:112">Call Emergency 112</a>
          {!sosConfirmation
            ? <button type="button" className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:from-red-500 hover:to-rose-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/30" onClick={() => { setSosError(''); setSosConfirmation(true) }}>{sosResult ? 'Update SOS Location' : 'Start Emergency SOS'}</button>
            : <span className="inline-flex items-center gap-2 rounded-lg border border-rose-300/30 bg-rose-950/50 px-3 py-2 text-xs font-semibold text-rose-100"><Clock3 size={15} />Confirmation required</span>}
        </div>
        {sosConfirmation && <div className="mt-4 rounded-xl border border-rose-400/40 bg-rose-950/50 p-4">
          <p className="text-sm font-semibold text-rose-100">Confirm to share your current GPS location with Ibis Mobility & Fleet Services Operations. If there is immediate danger, call 191 or 112 now.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60" onClick={triggerSos} disabled={sosBusy}>{sosBusy ? 'Sending SOS…' : 'Confirm & Send SOS'}</button>
            <button type="button" className="rounded-lg border border-slate-500 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800" onClick={() => setSosConfirmation(false)} disabled={sosBusy}>Cancel</button>
          </div>
        </div>}
        {sosError && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-950/50 p-3 text-sm text-rose-100">{sosError}</p>}
        {sosResult && <div className="mt-4 rounded-xl border border-rose-300/30 bg-black/20 p-4">
          <p className="font-bold text-rose-100">SOS recorded. Your live location link is ready:</p>
          <a className="mt-2 inline-flex items-center gap-2 break-all text-sm font-semibold text-amber-200 underline underline-offset-2" href={sosMapUrl} target="_blank" rel="noreferrer"><MapPin size={15} className="shrink-0" />Open live location in Google Maps</a>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="inline-flex items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/25" href={sosWhatsappUrl} target="_blank" rel="noreferrer">WhatsApp Ibis Mobility & Fleet Services SOS Desk</a>
            {dealerSosUrl && <a className="inline-flex items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/25" href={dealerSosUrl} target="_blank" rel="noreferrer">WhatsApp Assigned Vehicle Dealer</a>}
          </div>
        </div>}
      </section>

      <section className="order-2 rounded-2xl border border-amber-400/25 bg-white p-5 shadow-lg shadow-slate-900/5 sm:p-6">
        <div className="flex items-center gap-2 text-navy"><CarFront className="text-amber-700" /><h2 className="text-lg font-bold">Selected Vehicle &amp; Terms</h2></div>
        <p className="mt-3 font-semibold text-slate-800">{profile.preferred_vehicle || ANY_AVAILABLE_VEHICLE}</p>
        <div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full border border-cyan-300 bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-900">{profile.vehicle_category || 'Compact Car'}</span><span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{profile.vehicle_condition || 'Slightly Used'}</span>{profile.vehicle_category === 'Electric Vehicle (EV)' && <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">EV Charging: {profile.ev_charging_ready ? 'Ready' : 'Not Confirmed'}</span>}</div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#29200f] to-[#111827] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-200/80 sm:text-xs">Deposit</p><p className="mt-1 text-sm font-black tabular-nums text-amber-100 sm:text-base">{depositText}</p></div>
          <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#29200f] to-[#111827] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-200/80 sm:text-xs">Weekly Rate</p><p className="mt-1 text-sm font-black tabular-nums text-amber-100 sm:text-base">{weeklyRateText}</p></div>
          <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#29200f] to-[#111827] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-200/80 sm:text-xs">Duration</p><p className="mt-1 text-sm font-black tabular-nums text-amber-100 sm:text-base">{contractDuration} Months</p></div>
        </div>
        <button type="button" className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-amber-700/40 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-950 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/30" aria-expanded={showContractBreakdown} aria-controls="contract-remittance-breakdown" onClick={() => setShowContractBreakdown((visible) => !visible)}>
          {showContractBreakdown ? 'Hide Contract & Remittance Breakdown' : 'View Contract & Remittance Breakdown'}
        </button>
        {showContractBreakdown && <div id="contract-remittance-breakdown" className="mt-3 space-y-3 rounded-xl border border-amber-400/30 bg-[#111827] p-4 text-sm text-slate-100" role="region" aria-label="Contract and remittance breakdown">
          <div><h3 className="font-bold text-amber-200">Weekly payment schedule</h3><p className="mt-1 leading-relaxed">{weeklyRateText} per week for the listed {contractDuration}-month term. Confirm the first due date and remittance method in your signed agreement.</p></div>
          <div><h3 className="font-bold text-amber-200">Maintenance coverage</h3><p className="mt-1 leading-relaxed">Coverage is not recorded in your driver profile. Refer to your signed vehicle agreement or confirm the coverage with the Weija Operations Desk.</p></div>
          <div><h3 className="font-bold text-amber-200">Ownership transfer</h3><p className="mt-1 leading-relaxed">Transfer conditions are contract-specific and are not recorded in your driver profile. Confirm the applicable terms in your signed agreement.</p></div>
        </div>}
      </section>

      <section aria-labelledby="remittance-proof-title" className="order-5 min-w-0 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-900 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Weekly Payment</p>
            <h2 id="remittance-proof-title" className="mt-1 text-lg font-bold">Submit Weekly Remittance Proof</h2>
            <p className="mt-1 text-sm text-slate-300">Upload your receipt screenshot for Operations to verify.</p>
          </div>
          {profile.vetting_status === 'Placed' && <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">Active Driver</span>}
        </div>
        {profile.vetting_status !== 'Placed'
          ? <p className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-sm text-slate-300">Weekly remittance proof is available after a vehicle is assigned.</p>
          : <form className="mt-4 space-y-4" onSubmit={submitRemittanceProof}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
                <span>Payment Network</span>
                <select className={inputClass} value={paymentNetwork} onChange={(event) => setPaymentNetwork(event.target.value)}>
                  {REMITTANCE_NETWORKS.map((network) => <option key={network} value={network}>{network}</option>)}
                </select>
              </label>
              <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
                <span>Amount Paid (GHS)</span>
                <input className={inputClass} type="number" min="0.01" step="0.01" inputMode="decimal" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} placeholder="0.00" required />
              </label>
            </div>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
              <span>Transaction ID / Reference</span>
              <input className={inputClass} type="text" maxLength={120} value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Enter the payment reference" required />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
              <span>Receipt Screenshot</span>
              <input
                ref={remittanceReceiptInputRef}
                className="block w-full min-w-0 rounded-lg border border-slate-600 bg-[#080E1E] px-3 py-2 text-sm text-slate-200 file:mr-3 file:rounded-md file:border-0 file:bg-amber-400 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-slate-950"
                type="file"
                accept="image/*"
                onChange={selectRemittanceReceipt}
                required
              />
            </label>
            {remittanceReceiptPreviewUrl && <div className="overflow-hidden rounded-xl border border-slate-700 bg-black/20 p-2">
              <img className="mx-auto max-h-72 max-w-full rounded-lg object-contain" src={remittanceReceiptPreviewUrl} alt="Receipt screenshot preview" />
            </div>}
            {remittanceError && <p role="alert" className="break-words rounded-lg border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{remittanceError}</p>}
            {remittanceNotice && <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">{remittanceNotice}</p>}
            <button className={`${buttonClass} w-full sm:w-auto`} type="submit" disabled={remittanceSubmitting}>
              {remittanceSubmitting ? 'Uploading Receipt…' : 'Submit Remittance Proof'}
            </button>
          </form>}
        <div className="mt-5 border-t border-slate-700 pt-4">
          <h3 className="text-sm font-bold text-slate-100">Remittance History</h3>
          {visibleRemittanceHistory.length === 0
            ? <p className="mt-2 text-sm text-slate-400">No weekly remittance proofs submitted on this device.</p>
            : <div className="mt-3 space-y-2">
              {visibleRemittanceHistory.map((proof) => <article key={proof.paymentId} className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-700 bg-[#080E1E] p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-white">{proof.paymentNetwork} · GHS {money(proof.amountPaid)}</p>
                  <p className="mt-1 break-all text-xs text-slate-400">{proof.transactionReference}</p>
                  <p className="mt-1 text-xs text-slate-500">{new Date(proof.submittedAt).toLocaleString('en-GH')}</p>
                </div>
                <span className={`w-fit shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${proof.status === 'Verified Paid' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : proof.status === 'Flagged' ? 'border-rose-400/40 bg-rose-500/10 text-rose-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-200'}`}>{proof.status}</span>
              </article>)}
            </div>}
        </div>
      </section>

      </div>
    </main>
  </Shell>
}

function PortalProgressStep({ number, title, state, detail, expanded = false, onClick, details = [] }) {
  const colors = {
    complete: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200',
    active: 'border-amber-400/60 bg-amber-400/10 text-amber-100',
    rejected: 'border-rose-400/50 bg-rose-400/10 text-rose-200',
    waiting: 'border-slate-700 bg-slate-900/60 text-slate-400'
  }
  const marker = state === 'complete' ? <Check size={16} /> : state === 'rejected' ? <X size={16} /> : number
  const contents = <>
    <span className="flex items-center gap-2"><span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-black/20 text-xs font-bold">{marker}</span><span className="text-sm font-bold">{title}</span></span>
    <span className="mt-2 block text-xs leading-relaxed opacity-90">{detail}</span>
  </>
  return <div className={`rounded-xl border p-4 ${colors[state]}`}>
    {onClick
      ? <button type="button" className="w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300" onClick={onClick} aria-expanded={expanded} aria-controls={`progress-details-${number}`}>
        {contents}
        <span className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-amber-200">{expanded ? 'Hide checklist' : 'View checklist'}</span>
      </button>
      : contents}
    {onClick && <ul id={`progress-details-${number}`} hidden={!expanded} className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs leading-relaxed text-white">
      {details.map((item) => <li key={item} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />{item}</li>)}
    </ul>}
  </div>
}

function DriverPortalActions({ driver }) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const phone = driver.phone_number || ''
  const driverPortalUrl = new URL(DRIVER_PORTAL_PATH, window.location.origin).href
  const whatsappUrl = phone
    ? `https://wa.me/${normalizeGhanaPhoneNumber(phone)}?text=${encodeURIComponent(`Hello ${driver.full_name}, your Ibis Mobility & Fleet Services Driver Portal is ready. Sign in with phone number ${phone} and the private 4-digit PIN you set when applying. Open your portal: ${driverPortalUrl}. Regards, Ibis Mobility & Fleet Services.`)}`
    : ''
  async function copyPortalLink() {
    setError('')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.')
      await navigator.clipboard.writeText(driverPortalUrl)
      setCopied(true)
      showFloatingToast('Copied!')
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : 'The Driver Portal link could not be copied.')
    }
  }

  return <div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25" onClick={copyPortalLink}>
        <Copy size={14} aria-hidden="true" />{copied ? 'Copied!' : 'Copy Driver Portal Link'}
      </button>
      {whatsappUrl
        ? <a className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25" href={whatsappUrl} target="_blank" rel="noreferrer">Send Portal Link via WhatsApp</a>
        : <button type="button" className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-400" disabled>Send Portal Link via WhatsApp</button>}
    </div>
    {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
}

function DriverPortalPreviewModal({ driver, vehicles, onClose }) {
  const [avatarFailed, setAvatarFailed] = useState(false)
  const linkedVehicle = Array.isArray(vehicles)
    ? vehicles.find((vehicle) => String(vehicle?.id || '') === String(driver?.selected_vehicle_id || ''))
    : null
  const preferredVehicle = driver.preferred_vehicle || driver.preferred_car || (linkedVehicle ? vehicleSummary(linkedVehicle) : ANY_AVAILABLE_VEHICLE)
  const status = driver.vetting_status || 'Pending'
  const verified = ['Verified', 'Placed'].includes(status)
  const rejected = status === 'Rejected'
  const maskedCard = driver.ghana_card_number
    ? `GHA-•••••••••-${String(driver.ghana_card_number).slice(-1)}`
    : 'Ghana Card on file'
  const weeklyRate = linkedVehicle?.driver_all_in_weekly
  const monthlyRate = linkedVehicle?.driver_all_in_monthly
  const contractDuration = linkedVehicle?.contract_duration_months
  const initialDeposit = linkedVehicle?.initial_deposit

  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/75 p-3 sm:p-5" role="dialog" aria-modal="true" aria-labelledby={`portal-preview-title-${driver.id}`}>
    <section className="my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0B1120] text-slate-100 shadow-2xl">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-700 bg-[#080E1E]/95 p-4 backdrop-blur sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Admin Preview</p>
          <h2 id={`portal-preview-title-${driver.id}`} className="mt-1 text-lg font-bold text-white">Driver Portal · {driver.full_name}</h2>
        </div>
        <button type="button" className={secondaryButtonClass} onClick={onClose} aria-label="Close Driver Portal preview"><X size={18} /></button>
      </div>
      <div className="space-y-4 p-4 sm:p-6">
        <section className="overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-800 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex shrink-0 justify-center sm:justify-start">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-[3px] border-amber-400 bg-slate-800 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.2)]">
                {driver.profile_photo_url && !avatarFailed
                  ? <img className="h-full w-full object-cover" src={driver.profile_photo_url} alt={`${driver.full_name} profile`} onError={() => setAvatarFailed(true)} />
                  : <UserRound size={44} aria-hidden="true" />}
              </div>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Driver Profile</p>
              <h3 className="mt-1 break-words text-2xl font-bold">{driver.full_name}</h3>
              <p className="mt-1 text-sm text-slate-300">{driver.area_of_residence || 'Area not provided'} · {driver.phone_number || 'Phone not provided'}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="rounded-full border border-slate-600 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-200">Ghana Card: {maskedCard}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200"><Star size={13} aria-hidden="true" />Bolt / Uber rating: {driver.app_rating ?? '—'}</span>
              </div>
              <div className="mt-4">
                {verified
                  ? <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/60 bg-emerald-400/15 px-4 py-2 text-xs font-black tracking-[0.08em] text-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.18)]"><CircleCheck size={17} />Ibis Mobility & Fleet Services VERIFIED DRIVER</span>
                  : <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${rejected ? 'border-rose-300/50 bg-rose-400/10 text-rose-200' : 'border-amber-300/50 bg-amber-400/10 text-amber-200'}`}><Clock3 size={16} />{rejected ? 'Application not approved' : 'Under Review'}</span>}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-5 text-white shadow-lg sm:p-6">
          <h3 className="text-lg font-bold">Your Progress</h3>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <PortalProgressStep number="01" title="Application Received" state="complete" detail="Your application is in our system." />
            <PortalProgressStep number="02" title="Ghana Card & Video Vetting" state={verified ? 'complete' : rejected ? 'rejected' : 'active'} detail={verified ? 'Identity and eligibility checks completed.' : rejected ? 'Review completed.' : 'Our team is reviewing your documents.'} />
            <PortalProgressStep number="03" title="Lot Assignment & Handover" state={status === 'Placed' ? 'complete' : status === 'Verified' ? 'active' : 'waiting'} detail={status === 'Placed' ? 'Your vehicle handover is recorded.' : status === 'Verified' ? 'You are verified and awaiting assignment.' : 'Available after successful vetting.'} />
          </div>
          {rejected && <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm leading-relaxed text-rose-100">Your application was not approved at this time. Contact the Ibis Mobility & Fleet Services desk if you need help or would like clarification.</div>}
        </section>

        <section className="rounded-2xl border border-amber-400/25 bg-white p-5 shadow-lg shadow-slate-900/5 sm:p-6">
          <div className="flex items-center gap-2 text-navy"><CarFront className="text-amber-700" aria-hidden="true" /><h3 className="text-lg font-bold">Selected Vehicle &amp; Terms</h3></div>
          <p className="mt-3 font-semibold text-slate-800">{preferredVehicle}</p>
          <div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full border border-cyan-300 bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-900">{driver.vehicle_category || linkedVehicle?.vehicle_category || 'Compact Car'}</span><span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{driver.vehicle_condition || linkedVehicle?.condition || 'Slightly Used'}</span></div>
          {linkedVehicle ? (
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
              <div><p className="text-xs text-slate-500">All-In Weekly</p><p className="mt-1 font-bold text-navy">GHS {money(weeklyRate)}</p></div>
              <div><p className="text-xs text-slate-500">All-In Monthly</p><p className="mt-1 font-bold text-navy">GHS {money(monthlyRate)}</p></div>
              <div><p className="text-xs text-slate-500">Contract</p><p className="mt-1 font-bold text-navy">{contractDuration || '—'} Months</p></div>
              {initialDeposit != null && <div><p className="text-xs text-slate-500">Initial Deposit</p><p className="mt-1 font-bold text-navy">GHS {money(initialDeposit)}</p></div>}
            </div>
          ) : <p className="mt-2 text-sm text-slate-500">If a vehicle was linked to the application, its current public rates will appear here.</p>}
        </section>
        <DriverPortalActions driver={driver} />
      </div>
    </section>
  </div>
}

function GateQuestion({ label, value, onChange }) {
  return <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"><legend className="px-1 text-sm font-semibold leading-relaxed text-slateink">{label}</legend><div className="mt-3 grid grid-cols-2 gap-3">{['Yes', 'No'].map((answer) => {
    const selected = value === answer
    const Icon = answer === 'Yes' ? Check : X
    return <label key={answer} className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-all focus-within:ring-4 focus-within:ring-amber-500/25 ${selected ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-lg shadow-amber-500/10' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}>
      <input className="sr-only" type="radio" name={label} value={answer} checked={selected} onChange={() => onChange(answer)} />
      <Icon size={17} className={selected ? 'text-amber-700' : 'text-slate-400'} aria-hidden="true" />{answer}
    </label>
  })}</div></fieldset>
}

function BootSplash({ crestLoaded, onCrestLoad, isFadingOut }) {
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

function AdminPage() {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const isOperationsAdmin = session?.user?.app_metadata?.role === 'operations_admin'
    && session?.user?.email?.toLowerCase() === 'steinmetzdust@gmail.com'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(supabaseSetupMessage)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState(tabs[0])
  const [drivers, setDrivers] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [pipelineQuickFilter, setPipelineQuickFilter] = useState({ status: 'All', revision: 0 })
  const [sosAlerts, setSosAlerts] = useState([])
  const [sosFeedError, setSosFeedError] = useState('')
  const [resolvingSosId, setResolvingSosId] = useState('')
  const [remittanceProofs, setRemittanceProofs] = useState([])
  const [remittanceProofLoading, setRemittanceProofLoading] = useState(false)
  const [remittanceProofError, setRemittanceProofError] = useState('')
  const [remittanceActionId, setRemittanceActionId] = useState('')
  const [remittanceReceiptLoadingId, setRemittanceReceiptLoadingId] = useState('')
  const [remittanceRefreshKey, setRemittanceRefreshKey] = useState(0)
  const weeklyRatesByVehicle = new Map(vehicles.map((vehicle) => [String(vehicle.id), Number(vehicle.driver_all_in_weekly) || 0]))
  const metrics = {
    totalDrivers: drivers.length,
    activeDrivers: drivers.filter((driver) => ['Verified', 'Placed'].includes(driver.vetting_status)).length,
    pendingKyc: drivers.filter((driver) => driver.vetting_status === 'Pending').length,
    fleetInventory: vehicles.length,
    weeklyRemittance: drivers.reduce((total, driver) => (
      driver.vetting_status === 'Placed' && driver.selected_vehicle_id
        ? total + (weeklyRatesByVehicle.get(String(driver.selected_vehicle_id)) || 0)
        : total
    ), 0)
  }

  function quickFilterPipeline(status) {
    setTab(tabs[0])
    setPipelineQuickFilter((current) => ({ status, revision: current.revision + 1 }))
  }

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    supabase.auth.getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return
        if (sessionError) setError(sessionError.message)
        setSession(data.session)
      })
      .catch((sessionError) => {
        if (active) setError(sessionError instanceof Error ? sessionError.message : 'Operations authentication could not be checked.')
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => setSession(currentSession))
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const handleGlobalSignOut = () => {
      setSession(null)
      setEmail('')
      setPassword('')
      setError('')
      setTab(tabs[0])
      setDrivers([])
      setVehicles([])
      setPipelineQuickFilter({ status: 'All', revision: 0 })
      setSosAlerts([])
      setSosFeedError('')
      setResolvingSosId('')
    }
    window.addEventListener('ibis-global-signout', handleGlobalSignOut)
    return () => window.removeEventListener('ibis-global-signout', handleGlobalSignOut)
  }, [])

  useEffect(() => {
    if (!session || !isOperationsAdmin || !supabase) return
    let active = true
    async function load() {
      setError('')
      try {
        const [driverResult, vehicleResult] = await Promise.all([
          supabase.from('drivers').select('id, full_name, phone_number, email, gender, ghana_card_number, ghana_card_photo, profile_photo_url, area_of_residence, license_class, app_rating, years_experience, payment_preference, deposit_ready, preferred_vehicle, preferred_car, vetting_status, admin_notes, has_two_guarantors, selected_vehicle_id, guarantor_1_name, guarantor_1_phone, guarantor_1_relationship, guarantor_1_occupation, guarantor_1_ghana_card, guarantor_1_residential_area, guarantor_2_name, guarantor_2_phone, guarantor_2_relationship, guarantor_2_occupation, guarantor_2_ghana_card, guarantor_2_residential_area, cid_officer_name, cid_badge_number, cid_station, cid_officer_phone, cid_reference_number, cid_verification_status, cid_fee_amount, cid_fee_paid, cid_notes, vehicle_category, vehicle_condition, ev_charging_ready, created_at').order('created_at', { ascending: false }),
          supabase.from('vehicles').select('*').order('created_at', { ascending: false })
        ])
        if (!active) return
        const firstError = driverResult.error || vehicleResult.error
        if (firstError) { setError(firstError.message); return }
        setDrivers(Array.isArray(driverResult.data) ? driverResult.data.map((driver) => ({
          ...driver,
          vehicle_category: driver?.vehicle_category || 'Compact Car',
          vehicle_condition: driver?.vehicle_condition || 'Slightly Used',
          ev_charging_ready: Boolean(driver?.ev_charging_ready)
        })) : [])
        setVehicles(Array.isArray(vehicleResult.data) ? vehicleResult.data.map((vehicle) => ({
          ...vehicle,
          vehicle_category: vehicle?.vehicle_category || 'Compact Car',
          condition: vehicle?.condition || 'Slightly Used',
          specs_summary: vehicle?.specs_summary || '',
          owner_type: vehicle?.owner_type || 'Commercial Dealership',
          approval_status: vehicle?.approval_status || 'approved',
          car_model: vehicle?.car_model || 'Fleet Vehicle',
          transmission: vehicle?.transmission || 'Automatic'
        })) : [])
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Operations data could not be loaded.')
      }
    }
    load()
    return () => { active = false }
  }, [session, isOperationsAdmin])

  useEffect(() => {
    if (!session || !isOperationsAdmin || !supabase) return undefined
    let active = true
    async function loadActiveSosAlerts() {
      try {
        const { data, error: alertsError } = await supabase
          .from('sos_alerts')
          .select('id, driver_name, driver_phone, vehicle_summary, latitude, longitude, accuracy_meters, google_maps_url, created_at')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
        if (!active) return
        if (alertsError) {
          setSosFeedError(alertsError.message)
          return
        }
        setSosAlerts(data || [])
        setSosFeedError('')
      } catch (alertsError) {
        if (active) setSosFeedError(alertsError instanceof Error ? alertsError.message : 'The SOS alert request failed.')
      }
    }
    loadActiveSosAlerts()
    const timer = window.setInterval(loadActiveSosAlerts, 15000)
    const channel = supabase
      .channel('admin-active-driver-sos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_alerts' }, loadActiveSosAlerts)
      .subscribe()
    return () => {
      active = false
      window.clearInterval(timer)
      supabase.removeChannel(channel)
    }
  }, [session, isOperationsAdmin])

  useEffect(() => {
    if (!session || !isOperationsAdmin || !supabase) {
      setRemittanceProofs([])
      return undefined
    }
    let active = true
    async function loadRemittanceProofs() {
      setRemittanceProofLoading(true)
      setRemittanceProofError('')
      try {
        const { data, error: listError } = await supabase.storage
          .from(GHANA_CARD_BUCKET)
          .list('', { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } })
        if (listError) throw listError
        const latestProofs = new Map()
        ;(data || []).forEach((file) => {
          const proof = remittanceProofFromStorageObject(file)
          if (!proof) return
          const previous = latestProofs.get(proof.paymentId)
          if (!previous || proof.version > previous.version) latestProofs.set(proof.paymentId, proof)
        })
        if (active) {
          setRemittanceProofs([...latestProofs.values()]
            .sort((first, second) => (Date.parse(second.submittedAt) || 0) - (Date.parse(first.submittedAt) || 0)
              || second.version - first.version)
            .slice(0, 100))
        }
      } catch (loadError) {
        if (active) setRemittanceProofError(loadError instanceof Error ? `Remittance proofs could not be loaded: ${loadError.message}` : 'Remittance proofs could not be loaded.')
      } finally {
        if (active) setRemittanceProofLoading(false)
      }
    }
    loadRemittanceProofs()
    return () => { active = false }
  }, [session, isOperationsAdmin, remittanceRefreshKey])

  async function openRemittanceReceipt(proof) {
    if (!supabase) return
    setRemittanceReceiptLoadingId(proof.paymentId)
    setRemittanceProofError('')
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .createSignedUrl(proof.receiptPath, 300)
      if (signedUrlError) throw signedUrlError
      setRemittanceProofs((current) => current.map((item) => (
        item.paymentId === proof.paymentId ? { ...item, receiptUrl: data.signedUrl } : item
      )))
    } catch (receiptError) {
      setRemittanceProofError(receiptError instanceof Error ? `The receipt could not be opened: ${receiptError.message}` : 'The receipt could not be opened.')
    } finally {
      setRemittanceReceiptLoadingId('')
    }
  }

  async function updateRemittanceProofStatus(proof, status) {
    if (!supabase || remittanceActionId) return
    setRemittanceActionId(proof.paymentId)
    setRemittanceProofError('')
    try {
      const bucket = supabase.storage.from(GHANA_CARD_BUCKET)
      const { data: receiptFile, error: downloadError } = await bucket.download(proof.receiptPath)
      if (downloadError) throw downloadError
      const updatedAt = new Date().toISOString()
      const updatedProof = {
        ...proof,
        status,
        version: proof.version + 1,
        statusUpdatedAt: updatedAt,
        receiptPath: `${crypto.randomUUID()}.jpg`,
        receiptUrl: ''
      }
      const { error: uploadError } = await bucket.upload(updatedProof.receiptPath, receiptFile, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: false,
        metadata: remittanceProofMetadata(updatedProof, status, updatedProof.version, updatedAt)
      })
      if (uploadError) throw uploadError

      setRemittanceProofs((current) => current.map((item) => (
        item.paymentId === proof.paymentId ? updatedProof : item
      )))
      const warnings = []
      const { error: removeError } = await bucket.remove([proof.receiptPath])
      if (removeError) warnings.push(`The status was saved, but the previous receipt copy could not be removed: ${removeError.message}`)
      try {
        const savedHistory = readDriverRemittanceHistory(proof.driverId)
        const updatedHistory = savedHistory.some((item) => item.paymentId === proof.paymentId)
          ? savedHistory.map((item) => item.paymentId === proof.paymentId ? updatedProof : item)
          : [updatedProof, ...savedHistory]
        writeDriverRemittanceHistory(proof.driverId, updatedHistory)
      } catch (storageError) {
        warnings.push(`The server status was saved, but local driver history could not be updated: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      setRemittanceProofError(warnings.join(' '))
      showFloatingToast(`Payment marked ${status}`)
    } catch (statusError) {
      setRemittanceProofError(statusError instanceof Error ? `Payment status could not be saved: ${statusError.message}` : 'Payment status could not be saved.')
    } finally {
      setRemittanceActionId('')
    }
  }

  async function resolveSosAlert(alertId) {
    if (!supabase) return
    setResolvingSosId(alertId)
    setSosFeedError('')
    try {
      const { data: resolvedRows, error: resolveError } = await supabase
        .from('sos_alerts')
        .update({ status: 'resolved', resolved_at: new Date().toISOString() })
        .eq('id', alertId)
        .eq('status', 'active')
        .select('id')
      if (resolveError) throw resolveError
      if (!resolvedRows?.length) throw new Error('The active SOS alert was not found or could not be resolved.')
      setSosAlerts((current) => current.filter((alert) => alert.id !== alertId))
    } catch (resolveError) {
      setSosFeedError(resolveError instanceof Error ? resolveError.message : 'The SOS alert could not be resolved.')
    } finally {
      setResolvingSosId('')
    }
  }

  async function signIn(event) {
    event.preventDefault()
    setError('')
    if (!supabase) { setError(supabaseSetupMessage); return }
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) setError(authError.message)
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Operations sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  if (!session) return (
    <Shell title="Greater Accra & Diaspora Operations">
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 shadow-2xl shadow-black/30">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
          <div className="p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10 text-amber-300"><LockKeyhole /></div>
            <h2 className="text-2xl font-bold text-white">Greater Accra &amp; Diaspora Operations</h2>
            <p className="mt-2 text-sm text-slate-300">Sign in with your operations account.</p>
            <form className="mt-6 space-y-4" onSubmit={signIn}>
              <Field label="Email" icon={Mail}><input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
              <Field label="Password" icon={LockKeyhole}><input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
              {error && <Notice error>{error}</Notice>}
              <button className={`${buttonClass} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
            </form>
          </div>
        </section>
      </main>
    </Shell>
  )
  if (session && !isOperationsAdmin) return (
    <Shell title="Operations access required">
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-xl rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-xl sm:p-5">
          <h1 className="text-xl font-bold text-white">Operations access required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">This account is signed in but does not have the Operations Admin role. Sign out and use an authorized account.</p>
          {error && <Notice error>{error}</Notice>}
        </section>
      </main>
    </Shell>
  )

  return (
    <Shell title="Operations">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {sosFeedError && <p role="alert" className="mb-4 rounded-xl border border-rose-400/30 bg-[#0d111a]/90 p-3 text-sm text-rose-200">Emergency alert feed could not be refreshed: {sosFeedError}</p>}
        {sosAlerts.length > 0 && <section aria-label="Active Emergency SOS alerts" className="mb-5 rounded-2xl border border-amber-400/20 border-l-4 border-l-rose-500 bg-[#0d111a]/90 p-4 text-slate-100 shadow-xl shadow-black/30 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-rose-300 shadow-[0_0_14px_rgba(253,164,175,0.9)]" aria-hidden="true" />
            <h2 className="text-sm font-black uppercase tracking-[0.12em] text-rose-100">Active Driver SOS · {sosAlerts.length}</h2>
            <span className="ml-auto text-xs text-rose-200">Live feed · refreshes every 15 seconds</span>
          </div>
          <div className="mt-3 space-y-3">
            {sosAlerts.map((alert) => <article key={alert.id} className="rounded-xl border border-amber-400/20 bg-[#090d16]/90 p-4 text-slate-100 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-bold text-white">{alert.driver_name} <span className="font-medium text-rose-100">· {alert.driver_phone}</span></p>
                  <p className="mt-1 text-sm text-rose-100">{alert.vehicle_summary || 'Vehicle not assigned'} · {alert.accuracy_meters != null ? `GPS accuracy ±${Math.round(Number(alert.accuracy_meters))}m` : 'GPS accuracy unavailable'}</p>
                  <p className="mt-1 text-xs text-rose-200">{new Date(alert.created_at).toLocaleString('en-GH', { timeZone: 'Africa/Accra' })} · {Number(alert.latitude).toFixed(5)}, {Number(alert.longitude).toFixed(5)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a className="inline-flex items-center justify-center rounded-lg border border-amber-300/50 bg-amber-300/10 px-3 py-2 text-sm font-semibold text-amber-100 hover:bg-amber-300/20" href={alert.google_maps_url} target="_blank" rel="noreferrer"><MapPin size={15} className="mr-1.5" />Open Map</a>
                  <button type="button" className="inline-flex items-center justify-center rounded-lg border border-rose-200/50 px-3 py-2 text-sm font-semibold text-rose-100 hover:bg-rose-800/70 disabled:opacity-60" onClick={() => resolveSosAlert(alert.id)} disabled={resolvingSosId === alert.id}>{resolvingSosId === alert.id ? 'Resolving…' : 'Mark Resolved'}</button>
                </div>
              </div>
              {alert.latitude != null && alert.longitude != null && (
                <div className="mt-3 overflow-hidden rounded-xl border border-rose-300/25 bg-black/20">
                  <iframe
                    title={`SOS location map for ${alert.driver_name}`}
                    className="h-64 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://maps.google.com/maps?q=${alert.latitude},${alert.longitude}&z=15&output=embed`}
                  />
                </div>
              )}
            </article>)}
          </div>
        </section>}
        <section aria-labelledby="remittance-admin-title" className="mb-6 rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-xl shadow-black/20 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="remittance-admin-title" className="text-sm font-black uppercase tracking-[0.12em] text-amber-100">Weekly Remittance Proofs</h2>
              <p className="mt-1 text-xs text-slate-400">{remittanceProofs.length} recent proof{remittanceProofs.length === 1 ? '' : 's'} · {remittanceProofs.filter((proof) => proof.status === 'Pending Verification').length} pending verification</p>
            </div>
            <button type="button" className="shrink-0 rounded-lg border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 disabled:opacity-60" onClick={() => setRemittanceRefreshKey((current) => current + 1)} disabled={remittanceProofLoading}>
              {remittanceProofLoading ? 'Refreshing…' : 'Refresh Proofs'}
            </button>
          </div>
          {remittanceProofError && <p role="alert" className="mt-3 break-words rounded-lg border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{remittanceProofError}</p>}
          {remittanceProofLoading && remittanceProofs.length === 0
            ? <p role="status" className="mt-3 text-sm text-slate-400">Loading submitted remittance proofs…</p>
            : remittanceProofs.length === 0
              ? <p className="mt-3 text-sm text-slate-400">No weekly remittance proofs have been submitted.</p>
              : <div className="mt-4 grid min-w-0 gap-3 lg:grid-cols-2">
                {remittanceProofs.map((proof) => {
                  const submittedDate = new Date(proof.submittedAt)
                  const statusClass = proof.status === 'Verified Paid'
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                    : proof.status === 'Flagged'
                      ? 'border-rose-400/40 bg-rose-500/10 text-rose-200'
                      : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                  return <article key={proof.paymentId} className="min-w-0 rounded-xl border border-slate-700 bg-[#080E1E] p-3 sm:p-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="break-words font-bold text-white">{proof.driverName}</h3>
                        <p className="mt-1 break-words text-xs text-slate-400">{proof.driverPhone || 'Driver phone unavailable'} · {proof.paymentNetwork}</p>
                      </div>
                      <span className={`max-w-full shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass}`}>{proof.status}</span>
                    </div>
                    <dl className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
                      <div className="min-w-0 rounded-lg bg-slate-900/70 p-2">
                        <dt className="text-[11px] text-slate-400">Amount Paid</dt>
                        <dd className="mt-1 break-words text-sm font-bold text-amber-100">GHS {money(proof.amountPaid)}</dd>
                      </div>
                      <div className="min-w-0 rounded-lg bg-slate-900/70 p-2">
                        <dt className="text-[11px] text-slate-400">Transaction ID / Reference</dt>
                        <dd className="mt-1 break-all text-sm font-semibold text-slate-100">{proof.transactionReference}</dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-xs text-slate-500">Submitted {Number.isNaN(submittedDate.getTime()) ? 'date unavailable' : submittedDate.toLocaleString('en-GH')}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {proof.receiptUrl
                        ? <a className="inline-flex min-h-9 items-center rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700/60" href={proof.receiptUrl} target="_blank" rel="noreferrer">View Receipt</a>
                        : <button type="button" className="inline-flex min-h-9 items-center rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700/60 disabled:opacity-60" onClick={() => openRemittanceReceipt(proof)} disabled={remittanceReceiptLoadingId === proof.paymentId}>
                          {remittanceReceiptLoadingId === proof.paymentId ? 'Opening…' : 'View Receipt'}
                        </button>}
                      {proof.status !== 'Verified Paid' && <button type="button" className="inline-flex min-h-9 items-center rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/20 disabled:opacity-60" onClick={() => updateRemittanceProofStatus(proof, 'Verified Paid')} disabled={Boolean(remittanceActionId)}>
                        {remittanceActionId === proof.paymentId ? 'Saving…' : 'Verify & Credit Payment'}
                      </button>}
                      {proof.status !== 'Flagged' && <button type="button" className="inline-flex min-h-9 items-center rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/20 disabled:opacity-60" onClick={() => updateRemittanceProofStatus(proof, 'Flagged')} disabled={Boolean(remittanceActionId)}>
                        Flag
                      </button>}
                    </div>
                  </article>
                })}
              </div>}
        </section>
        <div className="admin-kpi-grid grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'ACTIVE / TOTAL DRIVERS', value: `${metrics.activeDrivers} / ${metrics.totalDrivers}`, onClick: () => quickFilterPipeline('Placed') },
            { label: 'FLEET INVENTORY', value: metrics.fleetInventory, onClick: () => setTab(tabs[1]) },
            { label: 'PENDING KYC', value: metrics.pendingKyc, onClick: () => quickFilterPipeline('Pending') },
            { label: 'WEEKLY REMITTANCE', value: `GHS ${money(metrics.weeklyRemittance)}`, onClick: () => quickFilterPipeline('Placed') }
          ].map(({ label, value, onClick }) => <button key={label} type="button" onClick={onClick} className="min-w-0 rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-left text-slate-100 shadow-lg shadow-black/30 backdrop-blur-sm transition hover:border-amber-400/50 hover:bg-[#111827] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/30 sm:p-5">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:text-xs">{label}</span>
            <span className="mt-2 block text-xl font-bold tabular-nums text-amber-200 sm:text-2xl">{value}</span>
            <span className="mt-3 block h-1 w-12 rounded-full bg-gradient-to-r from-slate-700 to-amber-400" />
          </button>)}
        </div>
        <div className="mt-6 overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 text-slate-100 shadow-xl shadow-black/30 backdrop-blur-sm">
          <div className="h-1 bg-gradient-to-r from-slate-900 via-amber-600 to-amber-200" />
          <div role="tablist" aria-label="Operations sections" className="grid w-full grid-cols-2 gap-1.5 border-b border-amber-400/20 bg-[#080e1e]/90 p-1 sm:grid-cols-4">
            {tabs.map((item, index) => <button key={item} type="button" role="tab" aria-label={item} aria-selected={tab === item} onClick={() => setTab(item)} className={`min-w-0 w-full truncate rounded-lg px-2 py-2.5 text-xs font-semibold transition-all sm:text-sm ${tab === item ? 'bg-gradient-to-r from-amber-500 to-amber-400 font-bold text-slate-950 shadow-md shadow-amber-500/20' : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'}`}>{adminTabLabels[index]}</button>)}
          </div>
          <div className="p-4 sm:p-5">
            {error && <div className="mb-5"><Notice error>{error}</Notice></div>}
            {tab === tabs[0] && <DriverPipeline
              drivers={drivers}
              vehicles={vehicles}
              filterRequest={pipelineQuickFilter}
              onUpdate={(ids, patch) => {
                const updatedIds = new Set(ids)
                setDrivers((current) => current.map((driver) => updatedIds.has(driver.id) ? { ...driver, ...patch } : driver))
              }}
              onRefresh={() => setSession({ ...session })}
              onDelete={(ids) => {
                const deletedIds = new Set(ids)
                setDrivers((current) => current.filter((driver) => !deletedIds.has(driver.id)))
              }}
            />}
            {tab === tabs[1] && <Inventory
              vehicles={vehicles}
              showSubmissions={false}
              onUpdate={(id, patch) => setVehicles((current) => current.map((vehicle) => vehicle.id === id ? { ...vehicle, ...patch } : vehicle))}
              onRefresh={() => setSession({ ...session })}
              onDelete={(ids) => {
                const deletedIds = new Set(ids)
                setVehicles((current) => current.filter((vehicle) => !deletedIds.has(vehicle.id)))
              }}
            />}
            {tab === tabs[2] && <Inventory
              vehicles={vehicles}
              showSubmissions
              submissionsOnly
              onUpdate={(id, patch) => setVehicles((current) => current.map((vehicle) => vehicle.id === id ? { ...vehicle, ...patch } : vehicle))}
              onRefresh={() => setSession({ ...session })}
              onDelete={(ids) => {
                const deletedIds = new Set(ids)
                setVehicles((current) => current.filter((vehicle) => !deletedIds.has(vehicle.id)))
              }}
            />}
            {tab === tabs[3] && <ShowcaseLauncher navigate={navigate} />}
          </div>
        </div>
      </main>
    </Shell>
  )
}

function PerimeterRadar({ checkpoint, bearing }) {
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

function DriverPipeline({ drivers, vehicles, filterRequest, onUpdate, onRefresh, onDelete }) {
  const [filter, setFilter] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [notes, setNotes] = useState({})
  const [working, setWorking] = useState('')
  const [error, setError] = useState('')
  const [previewDriver, setPreviewDriver] = useState(null)
  const bulkDeleteInProgress = useRef(false)
  const bulkUpdateInProgress = useRef(false)
  const availableVehicles = vehicles.filter((vehicle) => vehicle.status === 'Available')
  const search = searchTerm.trim().toLocaleLowerCase()
  const filteredDrivers = (filter === 'All' ? drivers : drivers.filter((driver) => driver.vetting_status === filter))
    .filter((driver) => !search || [driver.full_name, driver.phone_number, driver.area_of_residence, driver.ghana_card_number]
      .some((value) => String(value || '').toLocaleLowerCase().includes(search)))
  const listed = [...filteredDrivers].sort((first, second) => {
    if (sortBy === 'rating') {
      const firstRating = Number(first.app_rating)
      const secondRating = Number(second.app_rating)
      return (Number.isFinite(secondRating) ? secondRating : -Infinity) - (Number.isFinite(firstRating) ? firstRating : -Infinity)
    }
    return (Date.parse(second.created_at || '') || 0) - (Date.parse(first.created_at || '') || 0)
  })
  const selectedVisibleDrivers = listed.filter((driver) => selectedIds.has(driver.id))
  const selectedCount = selectedVisibleDrivers.length
  const allVisibleSelected = listed.length > 0 && selectedCount === listed.length
  const placeableCount = selectedVisibleDrivers.filter((driver) => driver.vetting_status === 'Verified').length

  useEffect(() => {
    setFilter(filterRequest.status)
    setSelectedIds(new Set())
  }, [filterRequest])

  function toggleSelectAll() {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (allVisibleSelected) listed.forEach((driver) => next.delete(driver.id))
      else listed.forEach((driver) => next.add(driver.id))
      return next
    })
  }

  function changeFilter(status) {
    setFilter(status)
    setSelectedIds(new Set())
  }

  function changeSearch(value) {
    setSearchTerm(value)
    setSelectedIds(new Set())
  }

  function changeSort(value) {
    setSortBy(value)
    setSelectedIds(new Set())
  }

  function toggleSelected(driverId, selected) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (selected) next.add(driverId)
      else next.delete(driverId)
      return next
    })
  }

  async function updateDriver(id, patch) {
    if (working) return false
    if (!supabase) { setError(supabaseSetupMessage); return false }
    const previousDriver = drivers.find((driver) => driver.id === id)
    setWorking(id)
    setError('')
    onUpdate([id], patch)
    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('drivers')
        .update(patch)
        .eq('id', id)
        .select('id')
      if (updateError) throw updateError
      if (!updatedRows?.length) throw new Error('The driver application was not found or could not be updated.')
      setSelectedIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      onRefresh()
      if (patch.vetting_status) showFloatingToast(`${previousDriver?.full_name || 'Driver'} marked ${patch.vetting_status}`)
      else if (patch.selected_vehicle_id !== undefined) showFloatingToast('Lot assignment saved')
      else if (patch.admin_notes !== undefined) showFloatingToast('Admin notes saved')
      else if (patch.cid_verification_status !== undefined || patch.cid_fee_paid !== undefined) showFloatingToast('CID verification checklist saved')
      return true
    } catch (updateError) {
      if (previousDriver) onUpdate([id], previousDriver)
      setError(updateError instanceof Error ? updateError.message : 'The driver application could not be updated.')
      return false
    } finally {
      setWorking('')
    }
  }

  async function updateSelectedDrivers(status) {
    if (working || bulkUpdateInProgress.current) return
    const eligibleDrivers = status === 'Placed'
      ? selectedVisibleDrivers.filter((driver) => driver.vetting_status === 'Verified')
      : selectedVisibleDrivers.filter((driver) => driver.vetting_status !== 'Placed')
    if (!eligibleDrivers.length) {
      showFloatingToast(status === 'Placed' ? 'Verify selected drivers before placement' : 'No eligible drivers selected')
      return
    }
    if (!supabase) { setError(supabaseSetupMessage); return }
    const ids = eligibleDrivers.map((driver) => driver.id)
    const previousDrivers = eligibleDrivers
    bulkUpdateInProgress.current = true
    setWorking('bulk')
    setError('')
    onUpdate(ids, { vetting_status: status })
    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('drivers')
        .update({ vetting_status: status })
        .in('id', ids)
        .select('id')
      if (updateError) throw updateError
      const updatedIds = new Set((updatedRows || []).map((driver) => driver.id))
      const failedDrivers = previousDrivers.filter((driver) => !updatedIds.has(driver.id))
      failedDrivers.forEach((driver) => onUpdate([driver.id], driver))
      setSelectedIds((current) => new Set([...current].filter((id) => !updatedIds.has(id))))
      onRefresh()
      if (updatedIds.size) showFloatingToast(`${updatedIds.size} driver${updatedIds.size === 1 ? '' : 's'} marked ${status}`)
      if (failedDrivers.length) setError(`Updated ${updatedIds.size} selected drivers; ${failedDrivers.length} could not be updated.`)
    } catch (updateError) {
      previousDrivers.forEach((driver) => onUpdate([driver.id], driver))
      setError(updateError instanceof Error ? updateError.message : `The selected drivers could not be marked ${status}.`)
    } finally {
      bulkUpdateInProgress.current = false
      setWorking('')
    }
  }

  function assignVehicle(driver, vehicleId) {
    const assignedVehicle = availableVehicles.find((vehicle) => String(vehicle.id) === vehicleId)
    return updateDriver(driver.id, {
      selected_vehicle_id: vehicleId || null,
      preferred_vehicle: assignedVehicle
        ? vehicleSummary(assignedVehicle)
        : driver.preferred_vehicle || driver.preferred_car || ANY_AVAILABLE_VEHICLE,
      vehicle_category: assignedVehicle?.vehicle_category || driver.vehicle_category || 'Compact Car',
      vehicle_condition: assignedVehicle?.condition || driver.vehicle_condition || 'Slightly Used'
    })
  }

  async function setGuarantorVerified(driver, number, verified) {
    const savedAdminNotes = parseDriverAdminNotes(driver.admin_notes)
    const nextVerifications = { ...savedAdminNotes.verifications }
    if (verified) nextVerifications[number] = { verified: true, verifiedAt: new Date().toISOString() }
    else delete nextVerifications[number]
    const noteText = notes[driver.id] ?? savedAdminNotes.notes
    const updated = await updateDriver(driver.id, {
      admin_notes: serializeDriverAdminNotes(noteText, nextVerifications)
    })
    if (updated) setNotes((current) => ({ ...current, [driver.id]: noteText }))
  }

  function exportDrivers() {
    try {
      const rows = [
        ['Application ID', 'Full Name', 'Phone Number', 'Gender', 'Ghana Card Number', 'Area', 'License Class', 'Rating', 'Years Experience', 'Remittance Schedule', 'Deposit Readiness', 'Preferred Vehicle', 'Vehicle Category', 'Vehicle Condition', 'EV Charging Ready', 'Assigned Vehicle ID', 'Status', 'Admin Notes', 'Guarantor 1 Name', 'Guarantor 1 Phone', 'Guarantor 1 Ghana Card', 'Guarantor 1 Residential Area', 'Guarantor 1 Relationship', 'Guarantor 1 Occupation', 'Guarantor 2 Name', 'Guarantor 2 Phone', 'Guarantor 2 Ghana Card', 'Guarantor 2 Residential Area', 'Guarantor 2 Relationship', 'Guarantor 2 Occupation', 'CID Officer Name', 'CID Badge Number', 'CID Station', 'CID Officer Phone', 'CID Reference Number', 'CID Verification Status', 'CID Verification Fee (GHS)', 'CID Fee Paid', 'CID Remarks', 'Created At'],
        ...listed.map((driver) => [
          driver.id,
          driver.full_name,
          driver.phone_number,
          driver.gender,
          driver.ghana_card_number,
          driver.area_of_residence,
          driver.license_class,
          driver.app_rating,
          driver.years_experience,
          driver.payment_preference,
          driver.deposit_ready,
          driver.preferred_vehicle || driver.preferred_car,
          driver.vehicle_category,
          driver.vehicle_condition,
          driver.ev_charging_ready,
          driver.selected_vehicle_id,
          driver.vetting_status,
          parseDriverAdminNotes(driver.admin_notes).notes,
          driver.guarantor_1_name,
          driver.guarantor_1_phone,
          driver.guarantor_1_ghana_card,
          driver.guarantor_1_residential_area,
          driver.guarantor_1_relationship,
          driver.guarantor_1_occupation,
          driver.guarantor_2_name,
          driver.guarantor_2_phone,
          driver.guarantor_2_ghana_card,
          driver.guarantor_2_residential_area,
          driver.guarantor_2_relationship,
          driver.guarantor_2_occupation,
          driver.cid_officer_name,
          driver.cid_badge_number,
          driver.cid_station,
          driver.cid_officer_phone,
          driver.cid_reference_number,
          driver.cid_verification_status,
          driver.cid_fee_amount,
          driver.cid_fee_paid,
          driver.cid_notes,
          driver.created_at
        ])
      ]
      downloadCsv(`ibis-mobility-drivers-${new Date().toISOString().slice(0, 10)}.csv`, rows)
    } catch (exportError) {
      setError(exportError instanceof Error ? `Driver CSV export failed: ${exportError.message}` : 'Driver CSV export failed.')
    }
  }

  async function declineIdMismatch(driver) {
    const savedAdminNotes = parseDriverAdminNotes(driver.admin_notes)
    const currentNotes = (notes[driver.id] ?? savedAdminNotes.notes).trim()
    const nextNotes = [currentNotes, 'Declined (ID Mismatch)'].filter(Boolean).join('\n')
    const updated = await updateDriver(driver.id, {
      vetting_status: 'Rejected',
      admin_notes: serializeDriverAdminNotes(nextNotes, savedAdminNotes.verifications)
    })
    if (updated) setNotes((current) => ({ ...current, [driver.id]: nextNotes }))
    return updated
  }

  async function deleteDriver(driver) {
    if (!window.confirm("Permanently delete this driver application? This cannot be undone.")) return
    if (!supabase) { setError(supabaseSetupMessage); return }
    setWorking(driver.id)
    setError('')
    let applicationDeleted = false
    try {
      const { data: deletedRows, error: deleteError } = await supabase
        .from('drivers')
        .delete()
        .eq('id', driver.id)
        .select('id')
      if (deleteError) {
        setError(deleteError.message)
        return
      }
      if (!deletedRows?.length) {
        setError('The driver application was not found or could not be deleted.')
        return
      }

      applicationDeleted = true
      onDelete([driver.id])
      showFloatingToast(`${driver.full_name} application deleted`)
      setSelectedIds((current) => {
        const next = new Set(current)
        next.delete(driver.id)
        return next
      })
      onRefresh()
      const cleanupErrors = []
      const cardPhotoError = await removeGhanaCardPhoto(driver.ghana_card_photo)
      if (cardPhotoError) cleanupErrors.push(`Ghana Card photo: ${cardPhotoError}`)
      const avatarError = await removeDriverAvatar(driver.profile_photo_url)
      if (avatarError) cleanupErrors.push(`profile photo: ${avatarError}`)
      if (cleanupErrors.length) setError(`The application was deleted, but its ${cleanupErrors.join(' and ')} could not be removed.`)
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : 'An unexpected error occurred.'
      setError(applicationDeleted
        ? `Application deleted, but the driver list could not be updated: ${message}`
        : `The application could not be deleted: ${message}`)
    } finally {
      setWorking('')
    }
  }

  async function deleteSelected() {
    const selectedDrivers = selectedVisibleDrivers
    if (!selectedDrivers.length || bulkDeleteInProgress.current) return
    const count = selectedDrivers.length
    if (!window.confirm(`Permanently delete ${count} selected records? This cannot be undone.`)) return
    if (!supabase) { setError(supabaseSetupMessage); return }

    bulkDeleteInProgress.current = true
    setWorking('bulk')
    setError('')
    try {
      const selectedDriverIds = selectedDrivers.map((driver) => driver.id)
      const { data: deletedRows, error: deleteError } = await supabase
        .from('drivers')
        .delete()
        .in('id', selectedDriverIds)
        .select('id')
      if (deleteError) {
        setError(deleteError.message)
        return
      }

      const deletedIds = (deletedRows || []).map((driver) => driver.id)
      if (!deletedIds.length) {
        setError('The selected applications were not found or could not be deleted.')
        return
      }

      const deletedIdSet = new Set(deletedIds)
      const deletedDrivers = selectedDrivers.filter((driver) => deletedIdSet.has(driver.id))
      onDelete(deletedIds)
      showFloatingToast(`${deletedIds.length} driver application${deletedIds.length === 1 ? '' : 's'} deleted`)
      setSelectedIds((current) => new Set([...current].filter((id) => !deletedIdSet.has(id))))
      onRefresh()
      const errors = []
      const photoPaths = deletedDrivers.map((driver) => driver.ghana_card_photo).filter(Boolean)
      if (photoPaths.length) {
        try {
          const { error: photoError } = await supabase.storage.from(GHANA_CARD_BUCKET).remove(photoPaths)
          if (photoError) errors.push(`The applications were deleted, but their Ghana Card photos could not be removed: ${photoError.message}`)
        } catch (photoError) {
          errors.push(`The applications were deleted, but their Ghana Card photos could not be removed: ${photoError instanceof Error ? photoError.message : 'an unexpected error occurred.'}`)
        }
      }
      const avatarPaths = deletedDrivers.map((driver) => driver.profile_photo_url).filter(Boolean).map(driverAvatarObjectPath)
      const invalidAvatarCount = avatarPaths.filter((path) => !path).length
      const validAvatarPaths = avatarPaths.filter(Boolean)
      if (invalidAvatarCount) errors.push(`${invalidAvatarCount} profile photo URL(s) were not recognized as driver-avatars uploads and could not be removed.`)
      if (validAvatarPaths.length) {
        try {
          const { error: avatarError } = await supabase.storage.from(DRIVER_AVATAR_BUCKET).remove(validAvatarPaths)
          if (avatarError) errors.push(`The applications were deleted, but their profile photos could not be removed: ${avatarError.message}`)
        } catch (avatarError) {
          errors.push(`The applications were deleted, but their profile photos could not be removed: ${avatarError instanceof Error ? avatarError.message : 'an unexpected error occurred.'}`)
        }
      }
      if (deletedIds.length !== count) {
        errors.push(`Deleted ${deletedIds.length} of ${count} selected applications; the remaining applications could not be deleted.`)
      }
      if (errors.length) setError(errors.join(' '))
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : 'An unexpected error occurred.'
      setError(`The selected applications could not be deleted: ${message}`)
    } finally {
      bulkDeleteInProgress.current = false
      setWorking('')
    }
  }

  return <div>
    <div className="mb-5">
      <p className="mb-2 text-sm font-semibold text-slate-300">Filter by application status</p>
      <div role="group" aria-label="Filter by application status" className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-800 bg-[#080E1E] p-1.5">{driverStatuses.map((status) => <button key={status} onClick={() => changeFilter(status)} aria-pressed={filter === status} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all ${filter === status ? 'bg-gradient-to-r from-amber-500 to-amber-400 font-bold text-slate-950 shadow-md shadow-amber-500/20' : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'}`}>{status}</button>)}</div>
    </div>
    <div className="mb-5 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
      <Field label="Search Driver Pipeline">
        <input className={inputClass} type="search" value={searchTerm} onChange={(event) => changeSearch(event.target.value)} placeholder="Search by name, phone, area, or Ghana Card..." />
      </Field>
      <Field label="Sort drivers">
        <select className={inputClass} value={sortBy} onChange={(event) => changeSort(event.target.value)}>
          <option value="newest">Newest First</option>
          <option value="rating">Highest Rating</option>
        </select>
      </Field>
      <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={exportDrivers}>Export CSV</button>
    </div>
    {error && <div className="mb-4"><Notice error>{error}</Notice></div>}
    <BulkActionBar
      itemCount={listed.length}
      itemLabel="driver applications"
      selectedCount={selectedCount}
      allSelected={allVisibleSelected}
      onToggleAll={toggleSelectAll}
      onClear={() => setSelectedIds(new Set())}
      onVerify={() => updateSelectedDrivers('Verified')}
      onPlace={() => updateSelectedDrivers('Placed')}
      canPlace={placeableCount > 0}
      onDelete={deleteSelected}
      busy={Boolean(working)}
    />
    {listed.length === 0 ? <p className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-6 text-center text-sm text-slate-300">No drivers found for this filter and search.</p> : <div className="space-y-4">{listed.map((driver) => {
      const assignedVehicle = vehicles.find((vehicle) => String(vehicle.id) === String(driver.selected_vehicle_id))
      const vehicleCategory = assignedVehicle?.vehicle_category || driver.vehicle_category || 'Compact Car'
      const imageName = assignedVehicle?.car_model || driver.preferred_vehicle || driver.preferred_car || 'Any Available Compact Car'
      const selectedVehicleName = assignedVehicle ? vehicleSummary(assignedVehicle) : driver.preferred_vehicle || driver.preferred_car || ANY_AVAILABLE_VEHICLE
      const phone = normalizeGhanaPhoneNumber(driver.phone_number)
      const messageUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hello ${driver.full_name}, we are contacting you regarding your driver application. Please reply to arrange your verification. Regards, Ibis Mobility & Fleet Services.`)}` : ''
      const savingDriver = working === driver.id
      return <article key={driver.id} className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-2xl shadow-black/20 sm:p-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="min-w-0 space-y-4 lg:col-span-7">
            <header className="rounded-xl border border-amber-400/20 bg-[#080E1E] p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <label className="mt-1 flex shrink-0 cursor-pointer items-center" aria-label={`Select ${driver.full_name}`}>
                  <input className="accent-amber-500 h-4 w-4 cursor-pointer rounded" type="checkbox" checked={selectedIds.has(driver.id)} onChange={(event) => toggleSelected(driver.id, event.target.checked)} disabled={Boolean(working)} />
                </label>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words text-lg font-bold text-white">{driver.full_name}</h3>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${driver.vetting_status === 'Placed' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : driver.vetting_status === 'Rejected' ? 'border-rose-400/40 bg-rose-500/10 text-rose-200' : driver.vetting_status === 'Verified' ? 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-200'}`}>{driver.vetting_status || 'Pending'}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                    <span>Ghana Card: {driver.ghana_card_number || '—'}</span>
                    <span>Gender: {driver.gender || '—'}</span>
                    <span>{driver.phone_number || 'Phone not provided'}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {messageUrl
                      ? <a className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:underline" href={messageUrl} target="_blank" rel="noreferrer"><MessageCircle size={14} aria-hidden="true" />Message on WhatsApp</a>
                      : <span className="text-xs text-slate-500">WhatsApp unavailable · no phone number</span>}
                    <DriverPortalActions driver={driver} />
                  </div>
                </div>
              </div>
            </header>

            <section aria-label="KYC metrics">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-amber-200">KYC &amp; Applicant Details</h4>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[['Area', driver.area_of_residence || '—'], ['License Class', driver.license_class || '—'], ['Rating', driver.app_rating ?? '—'], ['Years Experience', driver.years_experience ?? '—'], ['Remittance', driver.payment_preference || '—'], ['Deposit Readiness', driver.deposit_ready || '—']].map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-amber-400/15 bg-amber-500/5 p-2.5">
                  <dt className="text-[11px] text-slate-400">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-slate-100">{value}</dd>
                </div>)}
              </dl>
            </section>

            <section className="rounded-xl border border-amber-500/25 bg-[#080E1E] p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-amber-100">Guarantor Verification</h4>
                <p className="text-[11px] text-slate-400">Private contact details · Operations only</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {[1, 2].map((number) => {
                  const name = driver[`guarantor_${number}_name`]
                  const guarantorPhone = driver[`guarantor_${number}_phone`]
                  const normalizedPhone = normalizeGhanaPhoneNumber(guarantorPhone)
                  const verification = parseDriverAdminNotes(driver.admin_notes).verifications[number]
                  const relationship = driver[`guarantor_${number}_relationship`]
                  const occupation = driver[`guarantor_${number}_occupation`]
                  const ghanaCard = driver[`guarantor_${number}_ghana_card`]
                  const residentialArea = driver[`guarantor_${number}_residential_area`]
                  const whatsappMessage = `Hello ${name || 'there'}, this is Ibis Mobility & Fleet Services, Weija-Gbawe. Please confirm that you are a guarantor for ${driver.full_name}'s driver application. Reply to let us know if you agree or if you need clarification. Thank you.`
                  return <div key={number} className="min-w-0 rounded-lg border border-slate-700 bg-[#0d111a] p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-amber-300">Guarantor {number}</p>
                    <p className="mt-2 break-words font-semibold text-white">{name || 'Not provided'}</p>
                    <p className="mt-1 text-xs text-slate-400">{relationship || 'Relationship not provided'}{occupation ? ` · ${occupation}` : ''}</p>
                    <p className="mt-2 break-words text-xs text-slate-300">Ghana Card: {ghanaCard || 'Not provided'}</p>
                    <p className="mt-1 break-words text-xs text-slate-300">Residential Area / GhanaPostGPS: {residentialArea || 'Not provided'}</p>
                    {guarantorPhone && isValidGhanaPhoneNumber(guarantorPhone)
                      ? <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                        <a className="font-semibold text-amber-300 hover:underline" href={`tel:+${normalizedPhone}`}>{guarantorPhone}</a>
                        <a className="font-semibold text-emerald-300 hover:underline" href={`https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMessage)}`} target="_blank" rel="noreferrer">Verify via WhatsApp</a>
                      </div>
                      : <p className="mt-2 text-sm text-slate-500">{guarantorPhone ? 'A valid Ghana phone number is required for WhatsApp verification.' : 'Phone not provided'}</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 pt-3">
                      <label className="flex min-w-0 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                        <input
                          className="h-4 w-4 shrink-0 accent-amber-400"
                          type="checkbox"
                          checked={Boolean(verification?.verified)}
                          onChange={(event) => setGuarantorVerified(driver, number, event.target.checked)}
                          disabled={Boolean(working)}
                          aria-label={`Guarantor ${number} Verified`}
                        />
                        <span>Guarantor {number} Verified</span>
                      </label>
                      {verification?.verified && <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-200">
                        Verified • {formatDayMonth(verification.verifiedAt)}
                      </span>}
                    </div>
                  </div>
                })}
              </div>
            </section>

            <CidVerificationPanel driver={driver} busy={Boolean(working)} onSave={updateDriver} />
          </section>

          <aside className="min-w-0 space-y-4 lg:col-span-5">
            <section className="rounded-xl border border-amber-400/20 bg-[#080E1E] p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-amber-200">Chosen Asset &amp; Assignment</h4>
                <span className="rounded-full border border-slate-600 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-300">{vehicleCategory}</span>
              </div>
              <FleetVehicleVisual name={imageName} category={vehicleCategory} className="w-full" />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words text-sm font-bold text-white">{selectedVehicleName}</p>
                <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-100">{assignedVehicle?.condition || driver.vehicle_condition || 'Slightly Used'}</span>
              </div>
              {assignedVehicle && <p className="mt-2 text-xs tabular-nums text-slate-300">Weekly remittance: GHS {money(assignedVehicle.driver_all_in_weekly)}</p>}
              {vehicleCategory === 'Electric Vehicle (EV)' && <p className="mt-1 text-xs text-cyan-200">EV charging: {driver.ev_charging_ready ? 'Ready' : 'Not confirmed'}</p>}
            </section>

            <GhanaCardReview
              driver={driver}
              onDecline={() => declineIdMismatch(driver)}
              onVerify={() => updateDriver(driver.id, { vetting_status: 'Verified' })}
              onPreview={() => setPreviewDriver(driver)}
            />

            <Field label="Assigned Lot Vehicle">
              <select className={inputClass} value={driver.selected_vehicle_id || ''} disabled={Boolean(working)} onChange={(event) => assignVehicle(driver, event.target.value)}>
                <option value="">Unassigned / Preferred Only</option>
                {availableVehicles.map((vehicle) => <option key={vehicle.id} value={String(vehicle.id)}>{vehicleSummary(vehicle)}</option>)}
                {vehicles.filter((vehicle) => vehicle.status !== 'Available' && String(vehicle.id) === String(driver.selected_vehicle_id)).map((vehicle) => <option key={vehicle.id} value={String(vehicle.id)}>{vehicleSummary(vehicle)} — {vehicle.status || 'Unavailable'}</option>)}
              </select>
              {savingDriver && <span role="status" className="mt-1 block text-xs text-amber-200">Saving vehicle assignment…</span>}
            </Field>

            <Field label="Admin Notes">
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={notes[driver.id] ?? parseDriverAdminNotes(driver.admin_notes).notes}
                onChange={(event) => setNotes((current) => ({ ...current, [driver.id]: event.target.value }))}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={adminNotesButtonClass} disabled={Boolean(working)} onClick={() => updateDriver(driver.id, {
                admin_notes: serializeDriverAdminNotes(
                  notes[driver.id] ?? parseDriverAdminNotes(driver.admin_notes).notes,
                  parseDriverAdminNotes(driver.admin_notes).verifications
                )
              })}>
                {savingDriver ? 'Saving…' : 'Save Notes'}
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-200 transition-colors hover:border-emerald-300/60 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/25 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={Boolean(working) || ['Verified', 'Placed'].includes(driver.vetting_status)}
                onClick={() => updateDriver(driver.id, { vetting_status: 'Verified' })}
              >
                <ShieldCheck size={15} aria-hidden="true" />{savingDriver ? 'Saving…' : 'Verify KYC'}
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-amber-300/50 bg-amber-400/15 px-3 py-2 text-sm font-bold text-amber-100 transition hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={Boolean(working) || driver.vetting_status !== 'Verified'}
                onClick={() => updateDriver(driver.id, { vetting_status: 'Placed' })}
              >
                {savingDriver ? 'Saving…' : 'Placed'}
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                disabled={Boolean(working)}
                onClick={() => updateDriver(driver.id, { vetting_status: 'Rejected' })}
              >
                {savingDriver ? 'Saving…' : 'Rejected'}
              </button>
              <button type="button" className={`${deleteButtonClass} col-span-2`} disabled={Boolean(working)} onClick={() => deleteDriver(driver)}>
                <Trash2 size={15} aria-hidden="true" />{savingDriver ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </aside>
        </div>
      </article>
    })}</div>}
    {previewDriver && <DriverPortalPreviewModal driver={previewDriver} vehicles={vehicles} onClose={() => setPreviewDriver(null)} />}
  </div>
}

function CidVerificationPanel({ driver, busy, onSave }) {
  const [form, setForm] = useState(() => ({
    cid_officer_name: driver.cid_officer_name || '',
    cid_badge_number: driver.cid_badge_number || '',
    cid_station: driver.cid_station || '',
    cid_officer_phone: driver.cid_officer_phone || '',
    cid_reference_number: driver.cid_reference_number || '',
    cid_verification_status: driver.cid_verification_status || 'Pending',
    cid_fee_paid: Boolean(driver.cid_fee_paid),
    has_two_guarantors: Boolean(driver.has_two_guarantors),
    cid_notes: driver.cid_notes || ''
  }))
  const [saved, setSaved] = useState(false)

  function updateField(event) {
    const { name, value, type, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setSaved(false)
  }

  async function saveChecklistField(field, value) {
    const previousValue = form[field]
    setForm((current) => ({ ...current, [field]: value }))
    setSaved(false)
    const patch = { [field]: value }
    if (field === 'cid_fee_paid') patch.cid_fee_amount = 300
    const savedSuccessfully = await onSave(driver.id, patch)
    if (!savedSuccessfully) setForm((current) => ({ ...current, [field]: previousValue }))
    setSaved(savedSuccessfully)
  }

  async function saveVerification(event) {
    event.preventDefault()
    const savedSuccessfully = await onSave(driver.id, {
      cid_officer_name: form.cid_officer_name.trim() || null,
      cid_badge_number: form.cid_badge_number.trim() || null,
      cid_station: form.cid_station.trim() || null,
      cid_officer_phone: form.cid_officer_phone.trim() || null,
      cid_reference_number: form.cid_reference_number.trim() || null,
      cid_verification_status: form.cid_verification_status,
      cid_fee_amount: 300,
      cid_fee_paid: form.cid_fee_paid,
      has_two_guarantors: form.has_two_guarantors,
      cid_notes: form.cid_notes.trim() || null
    })
    setSaved(savedSuccessfully)
  }

  const officerPhone = normalizeGhanaPhoneNumber(form.cid_officer_phone)

  return <details className="mt-4 rounded-xl border border-amber-500/40 bg-slate-900/90 p-4">
    <summary className="cursor-pointer font-bold text-amber-300">CID Background &amp; Guarantor Verification (GHS 300 Fee)</summary>
    <form className="mt-4 space-y-4" onSubmit={saveVerification}>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-700 bg-[#080E1E] p-3 text-xs font-semibold text-slate-200">
          <input className="mt-0.5 h-4 w-4 accent-amber-500" type="checkbox" checked={form.has_two_guarantors} disabled={busy} onChange={(event) => saveChecklistField('has_two_guarantors', event.target.checked)} />
          Guarantors recorded
        </label>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-700 bg-[#080E1E] p-3 text-xs font-semibold text-slate-200">
          <input className="mt-0.5 h-4 w-4 accent-amber-500" type="checkbox" checked={form.cid_verification_status === 'Cleared'} disabled={busy} onChange={(event) => saveChecklistField('cid_verification_status', event.target.checked ? 'Cleared' : 'Pending')} />
          CID background cleared
        </label>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-700 bg-[#080E1E] p-3 text-xs font-semibold text-slate-200">
          <input className="mt-0.5 h-4 w-4 accent-amber-500" type="checkbox" checked={form.cid_fee_paid} disabled={busy} onChange={(event) => saveChecklistField('cid_fee_paid', event.target.checked)} />
          GHS 300 fee paid
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Verifying CID Officer Full Name" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_officer_name" value={form.cid_officer_name} onChange={updateField} autoComplete="off" />
        </Field>
        <Field label="Service / Badge Number" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_badge_number" value={form.cid_badge_number} onChange={updateField} autoComplete="off" />
        </Field>
        <Field label="CID Office / Station" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_station" value={form.cid_station} onChange={updateField} placeholder="e.g., Weija Divisional CID / CID HQ" autoComplete="off" />
        </Field>
        <Field label="CID Officer Phone Number" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_officer_phone" type="tel" value={form.cid_officer_phone} onChange={updateField} autoComplete="off" />
          {form.cid_officer_phone && <span className="mt-2 flex gap-3 text-sm">
            <a className="font-semibold text-amber-300 hover:underline" href={`tel:+${officerPhone}`}>Call</a>
            <a className="font-semibold text-emerald-300 hover:underline" href={`https://wa.me/${officerPhone}`} target="_blank" rel="noreferrer">WhatsApp</a>
          </span>}
        </Field>
        <Field label="Clearance / Report Reference No." labelClassName="text-slate-200">
          <input className={inputClass} name="cid_reference_number" value={form.cid_reference_number} onChange={updateField} autoComplete="off" />
        </Field>
        <Field label="Verification Status" labelClassName="text-slate-200">
          <select className={inputClass} name="cid_verification_status" value={form.cid_verification_status} onChange={updateField}>
            {['Pending', 'Cleared', 'Flagged'].map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-[#080E1E] p-3">
        <div>
          <p className="text-sm font-semibold text-slate-100">Verification Fee: GHS 300</p>
          <p className="mt-1 text-xs text-slate-400">GHS 300 — {form.cid_fee_paid ? 'Paid' : 'Unpaid'}</p>
        </div>
        {saved && <span role="status" className="text-xs font-semibold text-emerald-300">Checklist saved</span>}
      </div>
      <Field label="Verification Remarks" labelClassName="text-slate-200">
        <textarea className={`${inputClass} min-h-24 resize-y`} name="cid_notes" value={form.cid_notes} onChange={updateField} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button className={buttonClass} type="submit" disabled={busy}>Save CID Verification</button>
        {saved && <span role="status" className="text-sm font-semibold text-emerald-300">CID verification saved.</span>}
      </div>
    </form>
  </details>
}

function GhanaCardReview({ driver, onDecline, onVerify, onPreview }) {
  const [open, setOpen] = useState(false)
  const [signedUrl, setSignedUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [matchConfirmed, setMatchConfirmed] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return undefined
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open])

  async function viewPhoto() {
    if (!driver.ghana_card_photo) { setError('No Ghana Card photo is available for this driver.'); return }
    setBusy(true)
    setError('')
    setImageLoaded(false)
    setMatchConfirmed(false)
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .createSignedUrl(driver.ghana_card_photo, 300)
      if (signedUrlError) { setError(signedUrlError.message); return }
      setSignedUrl(data.signedUrl)
      setOpen(true)
    } catch (signedUrlError) {
      setError(signedUrlError instanceof Error ? signedUrlError.message : 'The Ghana Card photo could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  async function decline() {
    const updated = await onDecline()
    if (updated) setOpen(false)
    else setError('The rejection could not be saved. Check the pipeline error for details.')
  }

  async function verify() {
    const updated = await onVerify()
    if (updated) setOpen(false)
    else setError('Verification could not be saved. Check the pipeline error for details.')
  }

  return <>
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <button className={idReviewButtonClass} onClick={viewPhoto} disabled={busy}>
          <IdCard size={16} />{busy ? 'Loading ID…' : 'View Ghana Card ID'}
        </button>
        <button type="button" className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 shadow-sm transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25" onClick={onPreview}>
          <Eye size={16} />Preview Portal
        </button>
      </div>
      {!driver.ghana_card_photo && <span className="text-xs text-amber-200">No ID photo uploaded</span>}
      {error && <span role="alert" className="max-w-xs text-xs text-red-700">{error}</span>}
    </div>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/75 p-4" role="dialog" aria-modal="true" aria-labelledby={`ghana-card-title-${driver.id}`}>
      <section className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0B1120] text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-700 p-5">
          <div><h2 id={`ghana-card-title-${driver.id}`} className="text-lg font-bold text-navy">Ghana Card ID Verification</h2><p className="mt-1 text-sm text-slate-600">{driver.full_name} · {driver.ghana_card_number}</p></div>
          <button type="button" className={secondaryButtonClass} onClick={() => setOpen(false)} aria-label="Close Ghana Card photo"><X size={18} /></button>
        </div>
        <div className="p-5">
          <img className="mx-auto max-h-[60vh] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain" src={signedUrl} alt={`Front of Ghana Card for ${driver.full_name}`} onLoad={() => setImageLoaded(true)} onError={() => { setImageLoaded(false); setError('The signed Ghana Card image could not be displayed. Request a new photo preview.') }} />
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slateink">
            <input className="mt-1 h-4 w-4 shrink-0 accent-amber-700" type="checkbox" checked={matchConfirmed} disabled={!imageLoaded} onChange={(event) => setMatchConfirmed(event.target.checked)} />
            <span>I inspected the photo; the name and Ghana Card number match the application.</span>
          </label>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button className={secondaryButtonClass} onClick={() => setOpen(false)}>Close</button>
            <button className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition hover:bg-red-100" onClick={decline} disabled={busy}>Decline (ID Mismatch)</button>
            <button className={buttonClass} onClick={verify} disabled={busy || !imageLoaded || !matchConfirmed}>Confirm ID &amp; Verify</button>
          </div>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
        </div>
      </section>
    </div>}
  </>
}

const newVehicle = {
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

function Inventory({ vehicles, onRefresh, onDelete, onUpdate, showSubmissions = true, submissionsOnly = false }) {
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

function VehicleCard({ vehicle, selected, onToggleSelected, onEdit, onDelete, onRefresh, onUpdate, onWarning, saving }) {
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

function ShowcaseLauncher({ navigate }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function launch(event) {
    event.preventDefault()
    setError('')
    if (!/^\d{4}$/.test(pin)) { setError('Enter a 4-digit PIN.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    setBusy(true)
    try {
      const { error: saveError } = await supabase.rpc('set_dealer_showcase_pin', { p_pin: pin })
      if (saveError) { setError(saveError.message); return }
      setPin('')
      navigate('/dealer-view')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The Dealer Showcase PIN could not be saved.')
    } finally {
      setBusy(false)
    }
  }
  return <section className="max-w-xl rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-lg shadow-black/30 sm:p-5"><div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10 text-amber-300"><ShieldCheck /></div><h2 className="mt-4 text-xl font-bold text-white">Dealer Showcase Mode Launcher</h2><p className="mt-2 text-sm leading-relaxed text-slate-300">Set or replace the shared Dealer Showcase PIN. Dealers enter it to view verified driver profiles; the PIN is stored as a hash in Supabase.</p><form className="mt-5" onSubmit={launch}><div className="max-w-xs"><Field label="4-Digit PIN" icon={LockKeyhole}><input className={inputClass} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} type="password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required /></Field></div>{error && <div className="mt-4"><Notice error>{error}</Notice></div>}<button className={`${buttonClass} mt-5 w-full sm:w-auto`} type="submit" disabled={busy}><LockKeyhole size={18} />{busy ? 'Saving PIN…' : 'Save PIN & Launch Dealer Showcase'}</button></form></section>
}

function DealerPage() {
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

function DealerPortrait({ driver }) {
  const [failed, setFailed] = useState(false)
  const photoUrl = driver.profile_photo_url || driver.avatar_url || ''
  return <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/70 bg-slate-900 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.12)]">
    {photoUrl && !failed
      ? <img className="h-full w-full object-cover" src={photoUrl} alt={`${driver.display_name} portrait`} onError={() => setFailed(true)} />
      : <UserRound size={25} aria-hidden="true" />}
  </div>
}

function Info({ label, value }) {
  return <div><dt className="text-xs font-medium text-slate-400">{label}</dt><dd className="mt-1 font-semibold text-slate-100">{value || '—'}</dd></div>
}

function AgreementModal({ driver, onClose }) {
  const signature = useRef(null)
  const card = useRef(null)
  const [details, setDetails] = useState({
    lot: '',
    vehicle: driver.assigned_vehicle || '',
    payout: '',
    duration: String(driver.contract_duration_months || '24')
  })
  const [receiptMetadata, setReceiptMetadata] = useState({ reference: '', issuedAt: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (key) => (event) => setDetails((current) => ({ ...current, [key]: event.target.value }))

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [busy, onClose])

  async function downloadAgreement() {
    setError('')
    if (!details.lot || !details.vehicle || !details.payout || !details.duration) { setError('Complete all vehicle and agreement details before downloading.'); return }
    if (!signature.current || signature.current.isEmpty()) { setError('Please sign the agreement before downloading.'); return }
    if (!card.current) { setError('The agreement could not be prepared. Please try again.'); return }
    setBusy(true)
    try {
      const timestamp = new Date().toISOString()
      const reference = `IMFS-PL-${timestamp.replace(/\D/g, '').slice(0, 14)}-${String(driver.id).replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase()}`
      setReceiptMetadata({
        reference,
        issuedAt: `${timestamp.slice(0, 10)} ${timestamp.slice(11, 19)} GMT`
      })
      await new Promise((resolve) => window.requestAnimationFrame(resolve))
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(card.current, { backgroundColor: '#ffffff', scale: 2, useCORS: true })
      const link = document.createElement('a')
      link.download = `${reference}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : 'The signed copy could not be downloaded.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="fixed inset-0 z-40 overflow-y-auto bg-navy/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="agreement-title">
    <div className="mx-auto my-2 max-w-2xl rounded-2xl border border-slate-700/80 bg-[#0B1120] text-slate-100 shadow-2xl sm:my-8">
      <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-slate-700 bg-[#0B1120] px-5 py-4"><div><h2 id="agreement-title" className="font-bold text-navy">Placement Agreement</h2><p className="text-sm text-slate-500">{driver.display_name}</p></div><button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close agreement" onClick={onClose}><X /></button></div>
      <div className="space-y-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Dealer/Lot Name"><input className={inputClass} value={details.lot} onChange={update('lot')} /></Field>
          <Field label="Assigned Vehicle & Plate/Chassis"><input className={inputClass} value={details.vehicle} onChange={update('vehicle')} /></Field>
          <Field label="Agreed Dealer Net Weekly Payout (GHS)"><input className={inputClass} type="number" min="0" step="0.01" value={details.payout} onChange={update('payout')} /></Field>
          <Field label="Contract Duration (Months)"><input className={inputClass} type="number" min="1" value={details.duration} onChange={update('duration')} /></Field>
        </div>
        <div ref={card} id="placement-receipt" className="space-y-5 rounded-xl border border-amber-300 bg-white p-5 text-slate-900 shadow-lg">
          <header className="border-b-2 border-amber-400 pb-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Ibis Mobility & Fleet Services · Placement Receipt</p>
            <h3 className="mt-1 text-xl font-bold text-navy">Driver Placement &amp; Handover</h3>
            <p className="mt-2 break-all text-xs font-semibold text-slate-600">Reference: {receiptMetadata.reference || 'Generated on download'}</p>
            <p className="mt-1 text-xs text-slate-600">Issued: {receiptMetadata.issuedAt || 'Generated on download'}</p>
          </header>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <Info label="Driver Name" value={driver.display_name} />
            <Info label="Masked Ghana Card" value={driver.masked_ghana_card} />
            <Info label="Assigned Vehicle" value={details.vehicle} />
            <Info label="All-In Rate (Weekly)" value={driver.weekly_rate == null ? 'Not set' : `GHS ${money(driver.weekly_rate)} / Week`} />
            <Info label="All-In Rate (Monthly)" value={driver.monthly_rate == null ? 'Not set' : `GHS ${money(driver.monthly_rate)} / Month`} />
            <Info label="Initial Deposit" value={driver.initial_deposit == null ? 'Not set' : `GHS ${money(driver.initial_deposit)}`} />
            <Info label="Dealer / Lot" value={details.lot} />
            <Info label="Dealer Net Weekly Payout" value={details.payout ? `GHS ${money(details.payout)} / Week` : '—'} />
            <Info label="Contract Duration" value={`${details.duration} Months`} />
          </dl>
          <div className="rounded-xl bg-slate-50 p-4"><h4 className="font-bold text-slateink">Agreement Summary</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700"><li>Non-Circumvention and {details.duration}-month Anti-Bypass protection apply to this placement.</li><li>Ibis Mobility & Fleet Services guarantees the agreed Dealer Net Payout of GHS {details.payout || '—'} weekly.</li><li>Bi-weekly physical vehicle inspection and GPS monitoring are part of fleet management.</li><li>The driver onboarding deposit covers Comprehensive Insurance and GPS and is paid only at the dealership after vehicle inspection.</li></ul></div>
          <div><h4 className="font-semibold text-slateink">Dealer Signature</h4><div className="signature-canvas mt-2 h-36 overflow-hidden rounded-lg border border-slate-300 bg-white"><SignatureCanvas ref={signature} penColor="#0F172A" canvasProps={{ 'aria-label': 'Dealer signature pad' }} /></div><p className="mt-1 text-xs text-slate-500">Signed electronically at the time of download.</p></div>
        </div>
        <div className="flex justify-end"><button type="button" className={secondaryButtonClass} onClick={() => signature.current?.clear()}>Clear Signature</button></div>
        {error && <Notice error>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2"><button className={secondaryButtonClass} onClick={onClose}>Cancel</button><button className={buttonClass} onClick={downloadAgreement} disabled={busy}><Download size={17} />{busy ? 'Preparing…' : 'Confirm & Download Signed Copy'}</button></div>
      </div>
    </div>
  </div>
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [installPrompt, setInstallPrompt] = useState(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIosSafari, setIsIosSafari] = useState(false)
  const [toast, setToast] = useState('')
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!supabase)
  const [portalDriver, setPortalDriver] = useState(null)
  const [crestLoaded, setCrestLoaded] = useState(false)
  const [bootAnimationDone, setBootAnimationDone] = useState(false)
  const [bootSplashFadingOut, setBootSplashFadingOut] = useState(false)
  const [bootSplashHidden, setBootSplashHidden] = useState(false)

  useEffect(() => {
    if (!crestLoaded || bootAnimationDone) return undefined
    const timer = window.setTimeout(() => setBootAnimationDone(true), 1600)
    return () => window.clearTimeout(timer)
  }, [bootAnimationDone, crestLoaded])

  useEffect(() => {
    if (bootAnimationDone) return undefined
    const timer = window.setTimeout(() => {
      setCrestLoaded(true)
      setBootAnimationDone(true)
    }, 3500)
    return () => window.clearTimeout(timer)
  }, [bootAnimationDone])

  useEffect(() => {
    if (!crestLoaded || !authReady || !bootAnimationDone) return undefined
    setBootSplashFadingOut(true)
    const timer = window.setTimeout(() => setBootSplashHidden(true), 250)
    return () => window.clearTimeout(timer)
  }, [authReady, bootAnimationDone, crestLoaded])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setToast(`Authentication state could not be checked: ${error.message}`)
          setAuthReady(true)
          return
        }
        setSession(data.session)
        setAuthReady(true)
      })
      .catch((error) => {
        if (active) {
          setToast(error instanceof Error ? `Authentication state could not be checked: ${error.message}` : 'Authentication state could not be checked.')
          setAuthReady(true)
        }
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      setAuthReady(true)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (location.pathname !== '/' || !authReady) return
    const isActiveDriver = Boolean(portalDriver)
      || Boolean(session?.user && session.user.app_metadata?.role !== 'operations_admin')
    if (!isActiveDriver) return
    window.history.replaceState({}, '', DRIVER_PORTAL_PATH)
    navigate(DRIVER_PORTAL_PATH, { replace: true })
  }, [authReady, location.pathname, navigate, portalDriver, session])

  useEffect(() => {
    const userAgent = navigator.userAgent
    const isIosDevice = /iPad|iPhone|iPod/i.test(userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const isSafari = /Safari/i.test(userAgent) && !/(CriOS|FxiOS|EdgiOS|OPiOS)/i.test(userAgent)
    setIsIosSafari(isIosDevice && isSafari)
    setIsInstalled(
      window.matchMedia('(display-mode: standalone)').matches
      || navigator.standalone === true
    )

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const handleAppInstalled = () => {
      setInstallPrompt(null)
      setIsInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    const handleToast = (event) => {
      setToast(String(event.detail || ''))
      window.clearTimeout(window.__ibisToastTimer)
      window.__ibisToastTimer = window.setTimeout(() => setToast(''), 2600)
    }
    window.addEventListener('ibis-toast', handleToast)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      window.removeEventListener('ibis-toast', handleToast)
    }
  }, [])

  async function installApp() {
    if (isIosSafari || !installPrompt) {
      showFloatingToast('Tap Browser Menu -> Install App / Add to Home Screen')
      return
    }
    try {
      await installPrompt.prompt()
      const { outcome } = await installPrompt.userChoice
      if (outcome === 'accepted') setIsInstalled(true)
      setInstallPrompt(null)
    } catch (installError) {
      console.error('The app install prompt could not be opened.', installError)
      window.dispatchEvent(new CustomEvent('ibis-toast', { detail: 'The app install prompt could not be opened.' }))
      setInstallPrompt(null)
    }
  }

  async function signOutEverywhere() {
    if (supabase) {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } else if (session?.user) throw new Error(supabaseSetupMessage)
    setSession(null)
    setPortalDriver(null)
    window.dispatchEvent(new Event('ibis-global-signout'))
    navigate('/')
  }

  return <AppShellContext.Provider value={{
    session,
    portalDriver,
    setPortalDriver,
    installAvailable: !isInstalled && (Boolean(installPrompt) || isIosSafari),
    installPromptAvailable: !isInstalled && Boolean(installPrompt),
    installApp,
    signOutEverywhere
  }}>
    <Routes>
      <Route path="/" element={<WelcomeLanding />} />
      <Route path="/apply" element={<ApplyPage />} />
      <Route path="/list-vehicle" element={<ListVehiclePage />} />
      <Route path="/driver-portal" element={<DriverPortalPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/dealer-view" element={<DealerPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {toast && <div role="status" aria-live="polite" aria-atomic="true" className="fixed bottom-24 left-1/2 z-[90] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-amber-400/40 bg-[#080E1E]/95 px-4 py-3 text-center text-sm font-bold text-amber-100 shadow-2xl backdrop-blur-xl sm:bottom-4">{toast}</div>}
    {!bootSplashHidden && <BootSplash
      crestLoaded={crestLoaded}
      onCrestLoad={() => setCrestLoaded(true)}
      isFadingOut={bootSplashFadingOut}
    />}
  </AppShellContext.Provider>
}

export default App
