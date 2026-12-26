import { FLEET_VEHICLE_IMAGES } from '../lib/constants.js'

export function FleetVehicleVisual({ name = '', category = '', className = '' }) {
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
