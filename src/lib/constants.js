

export const GREATER_ACCRA_ZONES = {
  'West Accra': ['Weija', 'Gbawe', 'McCarthy Hill', 'Mallam', 'Bortianor', 'Kasoa'],
  'North & N1 Corridor': ['Achimota', 'Lapaz', 'Apenkwa', 'Dzorwulu', 'Dome', 'Haatso', 'Pokuase', 'Amasaman'],
  'East & Spintex Hub': ['East Legon', 'Airport Residential', 'Spintex', 'Madina', 'Adenta', 'Ashaley Botwe'],
  'Central & Coastal': ['Dansoman', 'Kaneshie', 'Circle', 'Osu', 'Labadi'],
  'Tema & Harbour Corridor': ['Tema (Comm. 1–25)', 'Sakumono', 'Lashibi', 'Ashaiman']
}

export const GREATER_ACCRA_LOCATIONS = Object.values(GREATER_ACCRA_ZONES).flat()

export const areas = GREATER_ACCRA_LOCATIONS

export const DIASPORA_COUNTRIES = {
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

export const licenseClasses = ['Class B', 'Class C', 'Class D', 'Class E', 'Class F']

export const paymentChoices = ['Daily', 'Weekly', 'Monthly']

export const locations = GREATER_ACCRA_LOCATIONS

export const vehicleStatuses = ['Available', 'Reserved', 'Placed', 'Maintenance']

export const vehicleFormStatuses = [
  { value: 'Available', label: 'Available' },
  { value: 'Placed', label: 'Assigned' },
  { value: 'Maintenance', label: 'Maintenance' }
]

export const vehicleOwnerTrackOptions = [
  { value: 'company_fleet', label: 'Company Fleet' },
  { value: 'private_owner', label: 'Private Owner' },
  { value: 'diaspora_owner', label: 'Diaspora Owner' },
  { value: 'dealership', label: 'Dealership' }
]

export function inventoryOwnerTrackValue(ownerType) {
  if (String(ownerType || '').includes('Diaspora')) return 'diaspora_owner'
  if (String(ownerType || '').includes('Private')) return 'private_owner'
  if (String(ownerType || '').includes('Company Fleet')) return 'company_fleet'
  return 'dealership'
}

export function persistedInventoryOwnerType(ownerTrack, vehicleCategory) {
  if (ownerTrack === 'private_owner') {
    return vehicleCategory === 'Motorbike' ? 'Private Motorbike Owner (Ghana)' : 'Private Car Owner (Ghana)'
  }
  if (ownerTrack === 'diaspora_owner') return 'Diaspora / Overseas Vehicle Owner'
  if (ownerTrack === 'company_fleet') return 'Company Fleet'
  return 'Commercial Dealership / Lot'
}

export const driverStatuses = ['All', 'Pending', 'Verified', 'Placed', 'Rejected']

export const tabs = ['Driver Pipeline', 'Lot Inventory & Private Margin Calculator', 'Incoming Owner Submissions', 'Dealer Showcase & SOS']

export const adminTabLabels = ['Pipeline', 'Inventory', 'Owner Submissions', 'Showcase & SOS']

export const GHANA_CARD_BUCKET = 'ghana-card-photos'

export const VEHICLE_PHOTO_BUCKET = 'vehicle-photos'

export const DRIVER_AVATAR_BUCKET = 'driver-avatars'

export const REMITTANCE_RECORD_TYPE = 'ibis-driver-weekly-remittance'

export const REMITTANCE_STATUSES = ['Pending Verification', 'Verified Paid', 'Flagged']

export const REMITTANCE_NETWORKS = ['MTN MoMo', 'Telecel Cash', 'AT Money', 'Bank Transfer']

export const REMITTANCE_HISTORY_KEY_PREFIX = 'ibis_weekly_remittance_history_'

export const GUARANTOR_VERIFICATION_MARKER = '\n[IBIS_GUARANTOR_VERIFICATIONS]\n'

export const ANY_AVAILABLE_VEHICLE = 'Any Available Compact Vehicle'

export const DRIVER_PORTAL_PATH = '/driver-portal'

export const FLEET_CATEGORIES = ['All Fleet', 'Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)']

export const FLEET_CONDITIONS = ['Brand New', 'Slightly Used']

export const STANDARD_FLEET_CATALOG = [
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

export const FLEET_VEHICLE_IMAGES = {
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

export const VEHICLE_INVENTORY_FALLBACK_MESSAGE = 'Live vehicle inventory is temporarily unavailable. You can still choose the general compact-vehicle option.'

export const IBIS_WHATSAPP_NUMBER = '233592867978'

export const APPLY_SUPPORT_WHATSAPP_URL = 'https://wa.me/233592867978?text=Hello%20Ibis%20Mobility%20%26%20Fleet%20Services%2C%20I%20have%20a%20question%20about%20applying%20for%20a%20Work%20%26%20Pay%20vehicle.'

export const money = (value) => Number(value || 0).toLocaleString('en-GH')

export const ghanaCardPattern = /^GHA-\d{9}-\d$/

export const TRAFFITECH_CAMERA_FALLBACKS = [
  { id: 'fallback-densu-weija', location_name: 'Densu River Bridge Weija Junction', corridor: 'Weija / N1', latitude: 5.5542, longitude: -0.3358, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-mallam-n1', location_name: 'Mallam Junction N1', corridor: 'Mallam / N1', latitude: 5.5736, longitude: -0.2839, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-kasoa-tollbooth', location_name: 'Kasoa Tollbooth/Highway', corridor: 'Kasoa Highway', latitude: 5.5345, longitude: -0.4168, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-apenkwa-n1', location_name: 'Apenkwa Interchange N1', corridor: 'Apenkwa / N1', latitude: 5.6052, longitude: -0.2367, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-achimota-n1', location_name: 'Achimota Overhead N1', corridor: 'Achimota / N1', latitude: 5.6194, longitude: -0.2278, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-fiesta-dzorwulu', location_name: 'Fiesta Royal / Dzorwulu N1', corridor: 'Dzorwulu / N1', latitude: 5.6115, longitude: -0.2055, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-liberation-airport', location_name: 'Liberation Road Airport', corridor: 'Airport / Liberation Road', latitude: 5.6037, longitude: -0.1745, speed_limit_kmh: 50, verified: true },
  { id: 'fallback-ring-road-central', location_name: 'Ring Road Central', corridor: 'Ring Road Central', latitude: 5.5689, longitude: -0.2064, speed_limit_kmh: 50, verified: true }
]

export const GREATER_ACCRA_RADAR_SECTORS = [
  { id: 'weija', label: 'Weija-Gbawe / McCarthy Hill', match: /weija|mccarthy/i },
  { id: 'n1', label: 'N1 George Walker Bush Hwy', match: /n1|george walker bush|apenkwa|achimota|mallam/i },
  { id: 'tema-motorway', label: 'Tema Motorway', match: /tema|motorway/i },
  { id: 'spintex', label: 'Spintex Rd', match: /spintex/i },
  { id: 'circle', label: 'Circle Interchange', match: /circle|ring road central/i },
  { id: '37-military', label: '37 Military Hospital', match: /37 military|military hospital/i }
]

export const inputClass = 'w-full rounded-xl border border-slate-700 bg-[#080E1E] px-4 py-3 text-white shadow-inner outline-none transition-all placeholder:text-slate-500 hover:border-slate-600 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25'

export const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 py-3 font-bold tracking-wide text-slate-950 shadow-lg shadow-amber-500/25 transition-all hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100'

export const secondaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-sm font-semibold text-slate-200 shadow-sm transition-all hover:border-slate-500 hover:bg-slate-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100'

export const adminNotesButtonClass = 'inline-flex items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-100 shadow-sm transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-500/40 disabled:cursor-not-allowed disabled:opacity-50'

export const deleteButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-400/40 disabled:cursor-not-allowed disabled:opacity-50'

export const idReviewButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-amber-400 shadow-sm transition-colors hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50'
