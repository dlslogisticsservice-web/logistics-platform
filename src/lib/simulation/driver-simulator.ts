type RouteStop = {
  id: string;
  lat: number;
  lng: number;
  orderId: string;
  status: 'PENDING' | 'DELIVERED';
};

type Driver = {
  id: string;
  name: string;
  phone: string;
  latitude: number;
  longitude: number;
  status: 'AVAILABLE' | 'IN_TRANSIT' | 'OFFLINE';
  route: RouteStop[];
  activeStopIndex: number;
};

// Route coordinates (Cairo)
const routePath = [
  [30.0444, 31.2357],
  [30.0454, 31.2367],
  [30.0464, 31.2377],
  [30.0474, 31.2387],
  [30.0484, 31.2397],
  [30.0494, 31.2407],
  [30.0500, 31.2417],
];

const route: RouteStop[] = [
  { id: 's1', lat: 30.0454, lng: 31.2367, orderId: 'ORD-1', status: 'PENDING' },
  { id: 's2', lat: 30.0474, lng: 31.2387, orderId: 'ORD-2', status: 'PENDING' },
  { id: 's3', lat: 30.0500, lng: 31.2417, orderId: 'ORD-3', status: 'PENDING' },
];

let drivers: Driver[] = [
  {
    id: 'drv_1',
    name: 'Ahmed Hassan',
    phone: '01000000001',
    latitude: routePath[0][0],
    longitude: routePath[0][1],
    status: 'IN_TRANSIT',
    route: route.map((stop) => ({ ...stop })),
    activeStopIndex: 0,
  },
  {
    id: 'drv_2',
    name: 'Omar Khaled',
    phone: '01000000002',
    latitude: 30.0500,
    longitude: 31.2400,
    status: 'AVAILABLE',
    route: [],
    activeStopIndex: 0,
  },
  {
    id: 'drv_3',
    name: 'Youssef Ali',
    phone: '01000000003',
    latitude: 30.0350,
    longitude: 31.2250,
    status: 'IN_TRANSIT',
    route: [],
    activeStopIndex: 0,
  }
];

let step = 0;

export function updateDriverLocations() {
  step = (step + 1) % routePath.length;

  drivers = drivers.map(d => {
    // Drv_1 follows the exact route path back and forth or in a loop
    if (d.id === 'drv_1') {
      const nextLat = routePath[step][0];
      const nextLng = routePath[step][1];
      let nextRoute = d.route.map((stop) => ({ ...stop }));
      let nextActiveStopIndex = d.activeStopIndex;

      const activeStop = nextRoute[nextActiveStopIndex];
      if (activeStop) {
        const reachedStop = Math.abs(activeStop.lat - nextLat) < 0.0002 && Math.abs(activeStop.lng - nextLng) < 0.0002;
        if (reachedStop) {
          nextRoute[nextActiveStopIndex] = { ...activeStop, status: 'DELIVERED' };
          nextActiveStopIndex += 1;
        }
      }

      return {
        ...d,
        latitude: nextLat,
        longitude: nextLng,
        route: nextRoute,
        activeStopIndex: nextActiveStopIndex,
        status: nextActiveStopIndex >= nextRoute.length ? 'AVAILABLE' : 'IN_TRANSIT',
      };
    }
    
    // Other drivers drift randomly
    return {
      ...d,
      latitude: d.latitude + (Math.random() - 0.5) * 0.002,
      longitude: d.longitude + (Math.random() - 0.5) * 0.002,
    };
  });
}

export function getDrivers() {
  updateDriverLocations();
  return drivers;
}
