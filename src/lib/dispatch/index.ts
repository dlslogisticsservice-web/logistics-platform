export type SmartDispatchOrder = {
  lat: number;
  lng: number;
};

export type SmartDispatchDriver = {
  id: string;
  name?: string;
  lat: number;
  lng: number;
  status: string;
  activeOrders?: number;
};

export type SmartDispatchScore = {
  driver: SmartDispatchDriver;
  driverId: string;
  score: number;
  distance: number;
  eta: number;
  etaMinutes: number;
  activeOrders: number;
  clusterPenalty: number;
  directionPenalty: number;
  batchingBonus: number;
  clusterId: string | null;
};

export type SmartDispatchContext = {
  mode?: 'simple' | 'advanced';
  orderClusterId?: string | null;
  driverClusterById?: Record<string, string | null | undefined>;
  driverMovingTowardById?: Record<string, boolean | undefined>;
  driverHasBatchInOrderClusterById?: Record<string, boolean | undefined>;
};

export function getDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function estimateETA(driver: SmartDispatchDriver, order: SmartDispatchOrder): number {
  const distance = getDistance(driver.lat, driver.lng, order.lat, order.lng);
  const avgSpeed = 30;
  const trafficFactor = 1.2 + Math.random() * 0.5;
  return (distance / avgSpeed) * 60 * trafficFactor;
}

export function assignBestDriver(
  order: SmartDispatchOrder,
  drivers: SmartDispatchDriver[],
  context?: SmartDispatchContext
): SmartDispatchScore | null {
  console.log(`[Dispatch] evaluating drivers...`);

  if (!drivers || !Array.isArray(drivers) || drivers.length === 0) {
    return null;
  }

  const availableDrivers = drivers.filter((driver) => {
    const isAvailable = String(driver.status || '').toLowerCase() === 'available';
    const hasLocation = Number.isFinite(driver.lat) && Number.isFinite(driver.lng);
    return isAvailable && hasLocation;
  });

  if (!availableDrivers.length) return null;

  const mode = context?.mode || 'advanced';
  const scored = availableDrivers.map((driver) => {
    const distance = getDistance(driver.lat, driver.lng, order.lat, order.lng);
    const workload = driver.activeOrders || 0;
    const eta = estimateETA(driver, order);

    if (mode === 'simple') {
      const simpleScore = distance * 0.5 + workload * 0.3 + eta * 0.2;
      return {
        driver,
        driverId: driver.id,
        score: simpleScore,
        distance,
        eta,
        etaMinutes: eta,
        activeOrders: workload,
        clusterPenalty: 0,
        directionPenalty: 0,
        batchingBonus: 0,
        clusterId: null,
      };
    }

    const driverClusterId = context?.driverClusterById?.[driver.id] || null;
    const sameCluster = Boolean(
      context?.orderClusterId &&
      driverClusterId &&
      context.orderClusterId === driverClusterId
    );
    const movingToward = Boolean(context?.driverMovingTowardById?.[driver.id]);
    const hasBatchInOrderCluster = Boolean(context?.driverHasBatchInOrderClusterById?.[driver.id]);

    const clusterPenalty = sameCluster ? -5 : 10;
    const directionPenalty = movingToward ? -3 : 5;
    const batchingBonus = hasBatchInOrderCluster ? -6 : 0;

    const baseScore = distance * 0.5 + workload * 0.3 + eta * 0.2;
    const score = baseScore + clusterPenalty + directionPenalty + batchingBonus;

    return {
      driver,
      driverId: driver.id,
      score,
      distance,
      eta,
      etaMinutes: eta,
      activeOrders: workload,
      clusterPenalty,
      directionPenalty,
      batchingBonus,
      clusterId: driverClusterId,
    };
  });

  scored.sort((a, b) => a.score - b.score);

  const bestDriver = scored[0] || null;
  if (bestDriver) {
    console.log(`[Dispatch] best driver selected: ${bestDriver.driver.id}`);
  }
  
  return bestDriver;
}