# Code Citations

## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude *
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x
```


## License: unknown
https://github.com/jammil002/capstone-api/blob/d8e2d9c940418bf269ec83cdc8ac4426952e4f64/pathfinding.ts

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```


## License: MIT
https://github.com/ntaft/vilnatroupe-globe-d3/blob/46fe39465bcb72ec0af3f999d38aef84a2c8a0f6/js/main.js

```
````typescript
// filepath: src/lib/dispatch/index.ts
import { prisma } from "@/lib/prisma";

interface Location {
  latitude: number;
  longitude: number;
}

interface Driver {
  id: string;
  name: string;
  location?: Location | null;
}

interface Order {
  id: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

function haversineDistance(a: Location, b: Location): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
```

