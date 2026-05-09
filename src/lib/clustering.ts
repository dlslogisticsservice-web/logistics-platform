export type ClusterPoint = {
  id: string;
  lat: number;
  lng: number;
};

export type ClusterCentroid = {
  lat: number;
  lng: number;
};

export type ClusterResult = {
  id: string;
  centroid: ClusterCentroid;
  points: ClusterPoint[];
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function distanceSquared(a: ClusterCentroid, b: ClusterCentroid): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return dLat * dLat + dLng * dLng;
}

function averageCentroid(points: ClusterPoint[]): ClusterCentroid | null {
  if (points.length === 0) return null;

  let latSum = 0;
  let lngSum = 0;
  for (const point of points) {
    latSum += point.lat;
    lngSum += point.lng;
  }

  return {
    lat: latSum / points.length,
    lng: lngSum / points.length,
  };
}

function pickInitialCentroids(points: ClusterPoint[], k: number): ClusterCentroid[] {
  if (k <= 0 || points.length === 0) return [];

  const centroids: ClusterCentroid[] = [{ lat: points[0].lat, lng: points[0].lng }];

  while (centroids.length < k) {
    let bestPoint: ClusterPoint | null = null;
    let bestDistance = -1;

    for (const point of points) {
      let minDistance = Number.POSITIVE_INFINITY;

      for (const centroid of centroids) {
        const d = distanceSquared({ lat: point.lat, lng: point.lng }, centroid);
        if (d < minDistance) {
          minDistance = d;
        }
      }

      if (minDistance > bestDistance) {
        bestDistance = minDistance;
        bestPoint = point;
      }
    }

    if (!bestPoint) {
      break;
    }

    centroids.push({ lat: bestPoint.lat, lng: bestPoint.lng });
  }

  return centroids;
}

export function runKMeans(
  inputPoints: ClusterPoint[],
  k: number,
  maxIterations = 25
): ClusterResult[] {
  const points = inputPoints.filter(
    (point) =>
      point != null &&
      typeof point.id === 'string' &&
      point.id.length > 0 &&
      isFiniteNumber(point.lat) &&
      isFiniteNumber(point.lng)
  );

  if (points.length === 0 || k <= 0) {
    return [];
  }

  const clusterCount = Math.min(Math.max(1, Math.floor(k)), points.length);
  let centroids = pickInitialCentroids(points, clusterCount);

  if (centroids.length === 0) {
    return [];
  }

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const buckets: ClusterPoint[][] = Array.from({ length: centroids.length }, () => []);

    for (const point of points) {
      let nearestIndex = 0;
      let nearestDistance = Number.POSITIVE_INFINITY;

      for (let i = 0; i < centroids.length; i++) {
        const d = distanceSquared({ lat: point.lat, lng: point.lng }, centroids[i]);
        if (d < nearestDistance) {
          nearestDistance = d;
          nearestIndex = i;
        }
      }

      buckets[nearestIndex].push(point);
    }

    let changed = false;
    const nextCentroids: ClusterCentroid[] = centroids.map((centroid, i) => {
      const avg = averageCentroid(buckets[i]);
      if (!avg) return centroid;

      if (avg.lat !== centroid.lat || avg.lng !== centroid.lng) {
        changed = true;
      }

      return avg;
    });

    centroids = nextCentroids;

    if (!changed) {
      break;
    }
  }

  const finalBuckets: ClusterPoint[][] = Array.from({ length: centroids.length }, () => []);
  for (const point of points) {
    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < centroids.length; i++) {
      const d = distanceSquared({ lat: point.lat, lng: point.lng }, centroids[i]);
      if (d < nearestDistance) {
        nearestDistance = d;
        nearestIndex = i;
      }
    }

    finalBuckets[nearestIndex].push(point);
  }

  return centroids.map((centroid, i) => ({
    id: `cluster-${i + 1}`,
    centroid,
    points: finalBuckets[i],
  }));
}
