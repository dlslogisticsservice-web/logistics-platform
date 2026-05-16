import type L from 'leaflet';

type DriverLike = {
  name: string;
  status: string;
  vehicleType?: string | null;
};

type OrderLike = {
  stopNumber: number;
  status: string;
  isSelected?: boolean;
  isDimmed?: boolean;
};

function normalizeVehicleType(vehicleType?: string | null): 'bike' | 'car' {
  const value = String(vehicleType || '').toLowerCase();
  if (value.includes('bike') || value.includes('motorcycle') || value.includes('scooter')) {
    return 'bike';
  }
  return 'car';
}

function driverTone(status: string): string {
  switch (status) {
    case 'AVAILABLE':
      return '#22c55e';
    case 'BUSY':
    case 'IN_TRANSIT':
    case 'ON_DELIVERY':
      return '#3b82f6';
    default:
      return '#9ca3af';
  }
}

function orderTone(status: string): string {
  switch (status) {
    case 'DELIVERED':
      return '#94a3b8';
    case 'IN_TRANSIT':
    case 'PICKED_UP':
    case 'OUT_FOR_DELIVERY':
      return '#0f766e';
    default:
      return '#2563eb';
  }
}

function vehicleSvg(vehicle: 'bike' | 'car'): string {
  if (vehicle === 'bike') {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true" class="vehicle-svg">
        <path d="M5 16a2.5 2.5 0 1 0 0 .01M19 16a2.5 2.5 0 1 0 0 .01" />
        <path d="M7.5 16h4.7l2.2-4h2.4" />
        <path d="M11 12l-1.8-3H7" />
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" class="vehicle-svg">
      <path d="M3 15.5h18v2H3z" />
      <path d="M5 15.5l1.8-5h9.4l2.5 5" />
      <circle cx="7" cy="18" r="1.8" />
      <circle cx="17" cy="18" r="1.8" />
    </svg>
  `;
}

function packageSvg(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" class="package-svg">
      <path d="M3.5 8.2L12 3l8.5 5.2v9.6L12 23l-8.5-5.2z" />
      <path d="M12 23V13.5" />
      <path d="M3.5 8.2l8.5 5.3 8.5-5.3" />
    </svg>
  `;
}

export function createDriverIcon(
  leaflet: typeof L,
  driver: DriverLike,
  options?: { headingDeg?: number }
): L.DivIcon {
  const vehicle = normalizeVehicleType(driver.vehicleType);
  const tone = driverTone(driver.status);
  const headingDeg = Number.isFinite(options?.headingDeg) ? Number(options?.headingDeg) : 0;

  return leaflet.divIcon({
    className: 'marker-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `
      <div class="driver-marker driver-${vehicle}" style="--marker-color:${tone};--rotation-deg:${headingDeg}deg;">
        <div class="driver-name">${driver.name}</div>
        <div class="driver-pin-wrap">
          <div class="driver-pin-icon">${vehicleSvg(vehicle)}</div>
          <div class="driver-pin-stem"></div>
        </div>
      </div>
    `,
  });
}

export function createOrderIcon(
  leaflet: typeof L,
  order: OrderLike
): L.DivIcon {
  const tone = orderTone(order.status);
  const isSelected = Boolean(order.isSelected);
  const isDimmed = Boolean(order.isDimmed);

  return leaflet.divIcon({
    className: 'marker-div-icon',
    iconSize: [38, 42],
    iconAnchor: [19, 38],
    html: `
      <div class="order-marker${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}" style="--order-color:${tone};">
        <div class="order-badge">${order.stopNumber}</div>
        <div class="order-icon-wrap">${packageSvg()}</div>
      </div>
    `,
  });
}

export function headingBetween(from: [number, number], to: [number, number]): number {
  const lat1 = (from[0] * Math.PI) / 180;
  const lat2 = (to[0] * Math.PI) / 180;
  const dLon = ((to[1] - from[1]) * Math.PI) / 180;

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return (bearing + 360) % 360;
}
