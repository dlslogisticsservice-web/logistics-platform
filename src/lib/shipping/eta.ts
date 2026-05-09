type EtaParams = {
  driverLat: number;
  driverLng: number;
  destinationLat: number;
  destinationLng: number;
};

const EARTH_RADIUS_KM = 6371;
const AVERAGE_SPEED_KMH = 40;

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function haversineDistanceKm(params: {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
}) {
  const deltaLat = toRadians(params.toLat - params.fromLat);
  const deltaLng = toRadians(params.toLng - params.fromLng);

  const fromLatRad = toRadians(params.fromLat);
  const toLatRad = toRadians(params.toLat);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(fromLatRad) * Math.cos(toLatRad) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function calculateEtaMinutes(params: EtaParams) {
  const distanceKm = haversineDistanceKm({
    fromLat: params.driverLat,
    fromLng: params.driverLng,
    toLat: params.destinationLat,
    toLng: params.destinationLng,
  });

  const etaHours = distanceKm / AVERAGE_SPEED_KMH;
  return Math.max(0, Math.ceil(etaHours * 60));
}
