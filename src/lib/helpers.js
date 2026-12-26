import { supabase } from './supabase.js'
import { ANY_AVAILABLE_VEHICLE, DRIVER_AVATAR_BUCKET, GHANA_CARD_BUCKET, GUARANTOR_VERIFICATION_MARKER, REMITTANCE_HISTORY_KEY_PREFIX, REMITTANCE_RECORD_TYPE, REMITTANCE_STATUSES, TRAFFITECH_CAMERA_FALLBACKS, VEHICLE_PHOTO_BUCKET } from './constants.js'

export function haversineDistanceMeters(firstLatitude, firstLongitude, secondLatitude, secondLongitude) {
  const radians = (degrees) => degrees * Math.PI / 180
  const latitudeDelta = radians(secondLatitude - firstLatitude)
  const longitudeDelta = radians(secondLongitude - firstLongitude)
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(firstLatitude)) * Math.cos(radians(secondLatitude)) * Math.sin(longitudeDelta / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc))
}

export function mergeTraffitechCameras(remoteCameras) {
  const camerasByLocation = new Map(
    TRAFFITECH_CAMERA_FALLBACKS.map((camera) => [camera.location_name.trim().toLocaleLowerCase(), camera])
  )
  remoteCameras.forEach((camera) => camerasByLocation.set(camera.location_name.trim().toLocaleLowerCase(), camera))
  return [...camerasByLocation.values()]
}

export function driverPortraitImage(gender, portraitKey) {
  const styles = { '1': 'locs', '2': 'afro', '3': 'rider', locs: 'locs', afro: 'afro', rider: 'rider' }
  const normalizedGender = String(gender || '').toLocaleLowerCase()
  const selection = String(portraitKey || '').split('-').pop()
  const style = styles[selection]
  return ['female', 'male'].includes(normalizedGender) && style
    ? `/avatars/${normalizedGender}-${style}.png`
    : null
}

export function playCameraProximityChime(audioContext) {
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

export function showFloatingToast(message) {
  window.dispatchEvent(new CustomEvent('ibis-toast', { detail: message }))
}

export function vehicleSummary(vehicle) {
  if (!vehicle) return ANY_AVAILABLE_VEHICLE
  const year = vehicle.car_year ?? ''
  const model = vehicle.car_model || 'Fleet Vehicle'
  const transmission = vehicle.transmission || 'Automatic'
  return [year, model, '—', transmission].filter(Boolean).join(' ').replace(' — ', ' — ')
}

export function vehiclePhotoObjectPath(photoUrl) {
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

export function driverAvatarObjectPath(photoUrl) {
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

export function isMissingColumnError(error, columns) {
  const message = `${error?.message || ''} ${error?.details || ''}`.toLowerCase()
  return ['PGRST204', '42703'].includes(error?.code) && columns.some((column) => message.includes(column))
}

export function parseDriverAdminNotes(value) {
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

export function serializeDriverAdminNotes(notes, verifications) {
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

export function driverRemittanceHistoryKey(driverId) {
  return `${REMITTANCE_HISTORY_KEY_PREFIX}${driverId}`
}

export function readDriverRemittanceHistory(driverId) {
  const savedHistory = window.localStorage.getItem(driverRemittanceHistoryKey(driverId))
  if (!savedHistory) return []
  const history = JSON.parse(savedHistory)
  if (!Array.isArray(history)) throw new Error('Saved remittance history is not a valid list.')
  return history.filter((record) => record && String(record.driverId) === String(driverId))
}

export function writeDriverRemittanceHistory(driverId, history) {
  window.localStorage.setItem(driverRemittanceHistoryKey(driverId), JSON.stringify(history))
}

export function remittanceProofMetadata(proof, status, version, statusUpdatedAt = '') {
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

export function remittanceProofFromStorageObject(file) {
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

export function formatDayMonth(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

export function isDisposableEmail(email) {
  const domain = String(email || '').trim().toLowerCase().split('@').pop()
  return new Set(['ddd.com', 'test.com', 'example.com', 'mailinator.com', 'tempmail.com', 'yopmail.com', '10minutemail.com']).has(domain)
}

export function initialBearingDegrees(firstLatitude, firstLongitude, secondLatitude, secondLongitude) {
  const radians = (degrees) => degrees * Math.PI / 180
  const y = Math.sin(radians(secondLongitude - firstLongitude)) * Math.cos(radians(secondLatitude))
  const x = Math.cos(radians(firstLatitude)) * Math.sin(radians(secondLatitude))
    - Math.sin(radians(firstLatitude)) * Math.cos(radians(secondLatitude)) * Math.cos(radians(secondLongitude - firstLongitude))
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
}

export function csvCell(value) {
  let text = String(value ?? '')
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function downloadCsv(filename, rows) {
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

export function compressImage(file, maxDimension = 800) {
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

export async function removeGhanaCardPhoto(path) {
  if (!supabase || !path) return ''
  try {
    const { error } = await supabase.storage.from(GHANA_CARD_BUCKET).remove([path])
    return error?.message || ''
  } catch (removeError) {
    return removeError instanceof Error ? removeError.message : 'an unexpected error occurred.'
  }
}

export async function removeDriverAvatar(photoUrl) {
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
