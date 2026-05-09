import { getDistance } from '@/lib/dispatch';

export type DispatchPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export type BatchOrder = {
  id: string;
  lat: number;
  lng: number;
  clusterId: string;
  priority: DispatchPriority;
};

export type BatchDriver = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  status: string;
  activeOrders: number;
  clusterId: string;
  hasBatchInCluster?: boolean;
};

export type TripOrder = BatchOrder & {
  stopNumber: number;
  etaMinutes: number;
};

export type DispatchTrip = {
  driverId: string;
  orders: TripOrder[];
  route: Array<{ lat: number; lng: number }>;
  totalETA: number;
  status: 'active';
  label: string;
};

export type BatchScoreResult = {
  driver: BatchDriver;
  score: number;
  etaMinutes: number;
  clusterPenalty: number;
  batchingBonus: number;
  priorityWeight: number;
};

const PRIORITY_VALUE: Record<DispatchPriority, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export function resolvePriority(value: unknown): DispatchPriority {
  const normalized = String(value || '').trim().toUpperCase();
  if (normalized === 'HIGH' || normalized === 'MEDIUM' || normalized === 'LOW') {
    return normalized;
  }
  return 'MEDIUM';
}

export function estimateETA(driver: BatchDriver, order: BatchOrder): number {
  const distance = getDistance(driver.lat, driver.lng, order.lat, order.lng);
  const avgSpeed = 30;
  const trafficFactor = 1.2 + Math.random() * 0.5;
  return (distance / avgSpeed) * 60 * trafficFactor;
}

function averagePriorityWeight(group: BatchOrder[]): number {
  if (group.length === 0) return 0;
  const avg = group.reduce((sum, item) => sum + PRIORITY_VALUE[item.priority], 0) / group.length;
  // Lower score is better. Higher priority should lower score.
  return -avg * 2;
}

function movingTowardCluster(driver: BatchDriver, group: BatchOrder[]): boolean {
  // Without trajectory history, same-cluster is used as a direction proxy.
  return group.some((order) => order.clusterId === driver.clusterId);
}

export function optimizeRoute(stops: Array<{ lat: number; lng: number; id: string }>): Array<{ lat: number; lng: number; id: string }> {
  if (stops.length <= 1) return [...stops];

  const remaining = [...stops];
  const route: Array<{ lat: number; lng: number; id: string }> = [];
  let current = remaining.shift()!;
  route.push(current);

  while (remaining.length) {
    let nextIndex = 0;
    let minDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i];
      const d = getDistance(current.lat, current.lng, candidate.lat, candidate.lng);
      if (d < minDistance) {
        minDistance = d;
        nextIndex = i;
      }
    }

    const [next] = remaining.splice(nextIndex, 1);
    route.push(next);
    current = next;
  }

  return route;
}

export function sortStopsByPriorityThenDistance(
  stops: BatchOrder[],
  driver: BatchDriver
): BatchOrder[] {
  return [...stops].sort((a, b) => {
    const p = PRIORITY_VALUE[b.priority] - PRIORITY_VALUE[a.priority];
    if (p !== 0) return p;

    const da = getDistance(driver.lat, driver.lng, a.lat, a.lng);
    const db = getDistance(driver.lat, driver.lng, b.lat, b.lng);
    return da - db;
  });
}

export function scoreDriverForGroup(group: BatchOrder[], driver: BatchDriver): BatchScoreResult {
  const firstStop = sortStopsByPriorityThenDistance(group, driver)[0];
  const etaMinutes = estimateETA(driver, firstStop);
  const sameCluster = group.some((order) => order.clusterId === driver.clusterId);
  const clusterPenalty = sameCluster ? -5 : 10;
  const directionPenalty = movingTowardCluster(driver, group) ? -3 : 5;
  const batchingBonus = driver.hasBatchInCluster ? -6 : 0;
  const priorityWeight = averagePriorityWeight(group);

  const score =
    etaMinutes * 0.4 +
    driver.activeOrders * 2 +
    clusterPenalty +
    directionPenalty +
    batchingBonus +
    priorityWeight;

  return {
    driver,
    score,
    etaMinutes,
    clusterPenalty,
    batchingBonus,
    priorityWeight,
  };
}

export function groupOrders(orders: BatchOrder[], maxDistanceKm = 2): BatchOrder[][] {
  const groups: BatchOrder[][] = [];

  const seedOrders = [...orders].sort((a, b) => {
    const p = PRIORITY_VALUE[b.priority] - PRIORITY_VALUE[a.priority];
    if (p !== 0) return p;
    return a.id.localeCompare(b.id);
  });

  for (const order of seedOrders) {
    let placed = false;

    for (const group of groups) {
      const sameCluster = group[0]?.clusterId === order.clusterId;
      if (!sameCluster) continue;

      const closeEnough = group.some(
        (existing) => getDistance(existing.lat, existing.lng, order.lat, order.lng) < maxDistanceKm
      );

      if (closeEnough) {
        group.push(order);
        placed = true;
        break;
      }
    }

    if (!placed) {
      groups.push([order]);
    }
  }

  return groups;
}

export function buildTrip(driver: BatchDriver, groupedOrders: BatchOrder[]): DispatchTrip {
  const sortedByPriorityDistance = sortStopsByPriorityThenDistance(groupedOrders, driver);
  const optimized = optimizeRoute(
    sortedByPriorityDistance.map((order) => ({ id: order.id, lat: order.lat, lng: order.lng }))
  );

  let rollingLat = driver.lat;
  let rollingLng = driver.lng;
  let totalETA = 0;

  const orders: TripOrder[] = optimized.map((stop, index) => {
    const original = groupedOrders.find((item) => item.id === stop.id)!;
    const distanceKm = getDistance(rollingLat, rollingLng, stop.lat, stop.lng);
    const segmentEta = (distanceKm / 30) * 60 * (1.2 + Math.random() * 0.5);
    totalETA += segmentEta;
    rollingLat = stop.lat;
    rollingLng = stop.lng;

    return {
      ...original,
      stopNumber: index + 1,
      etaMinutes: Math.max(1, Math.round(totalETA)),
    };
  });

  return {
    driverId: driver.id,
    orders,
    route: optimized.map((item) => ({ lat: item.lat, lng: item.lng })),
    totalETA: Math.max(1, Math.round(totalETA)),
    status: 'active',
    label: `Trip with ${orders.length} orders`,
  };
}
