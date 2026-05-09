import { NextResponse } from 'next/server';

const PROVIDERS = [
  'https://router.project-osrm.org',
  'https://routing.openstreetmap.de/routed-car',
];
const TIMEOUT_MS = 4000;

function bezierCurve(points: [number, number][], steps = 48): [number, number][] {
  if (points.length < 2) return points;
  if (points.length === 2) {
    const [a, b] = points;
    const midLat = (a[0] + b[0]) / 2;
    const midLng = (a[1] + b[1]) / 2;
    const dLat = b[0] - a[0];
    const dLng = b[1] - a[1];
    const offset = 0.08;
    const ctrlLat = midLat - dLng * offset;
    const ctrlLng = midLng + dLat * offset;
    const curve: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      curve.push([
        u * u * a[0] + 2 * u * t * ctrlLat + t * t * b[0],
        u * u * a[1] + 2 * u * t * ctrlLng + t * t * b[1],
      ]);
    }
    return curve;
  }
  const result: [number, number][] = [];
  const segSteps = Math.ceil(steps / (points.length - 1));
  for (let seg = 0; seg < points.length - 1; seg++) {
    const p0 = points[Math.max(0, seg - 1)];
    const p1 = points[seg];
    const p2 = points[seg + 1];
    const p3 = points[Math.min(points.length - 1, seg + 2)];
    for (let i = 0; i <= segSteps; i++) {
      const t = i / segSteps;
      const t2 = t * t;
      const t3 = t2 * t;
      const lat = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const lng = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      if (i === 0 && seg > 0) continue;
      result.push([lat, lng]);
    }
  }
  return result;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    return res;
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
}

async function tryOSRM(points: [number, number][], mode: string): Promise<[number, number][] | null> {
  const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
  for (const base of PROVIDERS) {
    try {
      const path = mode === 'trip'
        ? `${base}/trip/v1/driving/${coords}?overview=full&geometries=geojson&roundtrip=false&source=first&destination=last`
        : `${base}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
      const res = await fetchWithTimeout(path);
      if (!res.ok) continue;
      const data = await res.json();
      if (mode === 'trip') {
        const allCoords: [number, number][] = [];
        for (const trip of data.trips || []) {
          const geom = trip?.geometry?.coordinates;
          if (Array.isArray(geom)) allCoords.push(...geom.map(([lng, lat]: number[]) => [lat, lng] as [number, number]));
        }
        if (allCoords.length > 1) return allCoords;
      } else {
        const geometry = data?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(geometry) && geometry.length > 1) return geometry.map(([lng, lat]: [number, number]) => [lat, lng]);
      }
    } catch { /* try next */ }
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get('points') || '';
    const mode = searchParams.get('mode') || 'route';
    const points: [number, number][] = raw.split(';').map((p) => p.split(',').map(Number) as [number, number]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
    if (points.length < 2) return NextResponse.json({ error: 'Need at least 2 points' }, { status: 400 });
    const roadPath = await tryOSRM(points, mode);
    if (roadPath && roadPath.length > 1) return NextResponse.json({ path: roadPath, source: 'osrm' });
    return NextResponse.json({ path: bezierCurve(points, 48), source: 'curve' });
  } catch (err) {
    return NextResponse.json({ error: 'Routing error', detail: String(err) }, { status: 500 });
  }
}
