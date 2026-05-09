"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, PackageCheck, Play, SkipForward, Truck } from "lucide-react";
import { Button } from "@/components/ui/Button";

const DriverMap = dynamic(() => import("@/components/DriverMap"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[280px] items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-sm text-[var(--muted)]">
      Loading map...
    </div>
  ),
});

interface Driver {
  id: string;
  name: string;
  phone?: string;
  status?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface RouteOrder {
  id: string;
  trackingId: string;
  customerName: string;
  deliveryAddress: string;
  status: string;
  driverLat?: number | null;
  driverLng?: number | null;
}

interface RouteStop {
  id: string;
  sequence: number;
  status: string;
  estimatedArrival?: string | null;
  order: RouteOrder;
  lat?: number;
  lng?: number;
}

interface DriverRoute {
  id: string;
  status: string;
  zone?: string | null;
  stops: RouteStop[];
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

export default function DriverSimulationPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [routes, setRoutes] = useState<DriverRoute[]>([]);
  const [activeRouteId, setActiveRouteId] = useState("");
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [routeStops, setRouteStops] = useState<RouteStop[]>([]);
  const [driverLocation, setDriverLocation] = useState({ lat: 30.0444, lng: 31.2357 });
  const [isSimulating, setIsSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchRoutes = useCallback(async (driverId: string) => {
    if (!driverId) {
      setRoutes([]);
      setActiveRouteId("");
      setCurrentStopIndex(0);
      return;
    }

    const res = await fetch(`/api/routes?driverId=${driverId}`, { cache: "no-store" });
    const json = (await res.json()) as ApiEnvelope<DriverRoute[]>;
    const fetchedRoutes = Array.isArray(json?.data)
      ? json.data.map((route) => ({
          ...route,
          stops: Array.isArray(route.stops)
            ? route.stops.map((stop) => ({
                ...stop,
                lat: Number(stop?.order?.driverLat ?? 30.0444),
                lng: Number(stop?.order?.driverLng ?? 31.2357),
              }))
            : [],
        }))
      : [];
    setRoutes(fetchedRoutes);

    if (fetchedRoutes.length === 0) {
      setActiveRouteId("");
      setCurrentStopIndex(0);
      return;
    }

    setActiveRouteId((prev) => (prev && fetchedRoutes.some((r) => r.id === prev) ? prev : fetchedRoutes[0].id));
  }, []);

  useEffect(() => {
    const fetchDrivers = async () => {
      try {
        const res = await fetch("/api/drivers", { cache: "no-store" });
        const json = (await res.json()) as ApiEnvelope<Driver[]>;
        const fetchedDrivers = Array.isArray(json?.data) ? json.data : [];
        setDrivers(fetchedDrivers);
      } catch {
        setError("Failed to fetch drivers.");
      }
    };

    void fetchDrivers();
  }, []);

  useEffect(() => {
    const selectedDriver = drivers.find((d) => d.id === selectedDriverId);
    if (selectedDriver?.latitude != null && selectedDriver?.longitude != null) {
      setDriverLocation({ lat: selectedDriver.latitude, lng: selectedDriver.longitude });
    }
    void fetchRoutes(selectedDriverId).catch(() => setError("Failed to fetch routes for selected driver."));
  }, [selectedDriverId, drivers, fetchRoutes]);

  useEffect(() => {
    const interval = setInterval(() => {
      setDriverLocation((prev) => ({
        lat: prev.lat + 0.001,
        lng: prev.lng + 0.001,
      }));
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const activeRoute = useMemo(
    () => routes.find((route) => route.id === activeRouteId) ?? null,
    [routes, activeRouteId]
  );

  useEffect(() => {
    setRouteStops(activeRoute?.stops ?? []);
  }, [activeRoute]);

  useEffect(() => {
    console.log("driverLocation:", driverLocation);
    console.log("routeStops:", routeStops);
  }, [driverLocation, routeStops]);

  const currentStop = activeRoute?.stops[currentStopIndex] ?? null;
  const remainingStops = activeRoute
    ? activeRoute.stops.filter((stop, idx) => idx >= currentStopIndex && stop.status !== "COMPLETED").length
    : 0;

  const etaLabel = useMemo(() => {
    const etaValue = currentStop?.estimatedArrival;
    if (!etaValue) return "-";

    const etaMs = new Date(etaValue).getTime();
    if (!Number.isFinite(etaMs)) return "-";

    const mins = Math.max(0, Math.round((etaMs - Date.now()) / 60000));
    return `${mins} min`;
  }, [currentStop?.estimatedArrival]);

  const handleStartRoute = async () => {
    if (!activeRoute || !selectedDriverId) return;

    try {
      setBusy(true);
      setError(null);

      const res = await fetch("/api/routes/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId: activeRoute.id, driverId: selectedDriverId }),
      });

      if (!res.ok) {
        const payload = await res.json();
        throw new Error(payload?.message || "Failed to start route.");
      }

      setRoutes((prev) => prev.map((route) => (route.id === activeRoute.id ? { ...route, status: "IN_PROGRESS" } : route)));
      setIsSimulating(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start route.");
    } finally {
      setBusy(false);
    }
  };

  const handleNextStop = () => {
    if (!activeRoute) return;
    setCurrentStopIndex((prev) => Math.min(prev + 1, Math.max(activeRoute.stops.length - 1, 0)));
  };

  const handleDeliverStop = async () => {
    if (!activeRoute || !selectedDriverId || !currentStop) return;

    try {
      setBusy(true);
      setError(null);

      const res = await fetch("/api/orders/deliver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: currentStop.order.id,
          routeId: activeRoute.id,
          driverId: selectedDriverId,
          currentLat: driverLocation.lat,
          currentLng: driverLocation.lng,
        }),
      });

      if (!res.ok) {
        const payload = await res.json();
        throw new Error(payload?.message || "Failed to deliver stop.");
      }

      await fetchRoutes(selectedDriverId);
      setCurrentStopIndex((prev) => (activeRoute.stops.length > 0 ? Math.min(prev + 1, activeRoute.stops.length - 1) : 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to deliver stop.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 p-6 text-[var(--text)]">
      <div className="mb-6 flex items-center gap-3">
        <Truck className="h-6 w-6 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-bold">Driver Simulation Panel</h1>
          <p className="text-sm text-[var(--muted)]">Simulate driver progress, deliveries, and ETA updates.</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-xl ds-card p-5">
          <label className="mb-2 block text-sm font-medium text-[var(--text)]">Driver Selector</label>
          <select
            value={selectedDriverId}
            onChange={(e) => {
              setSelectedDriverId(e.target.value);
              setCurrentStopIndex(0);
            }}
            className="mb-5 w-full ds-input rounded-lg py-2"
          >
            <option value="">Select driver</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name} {driver.phone ? `(${driver.phone})` : ""}
              </option>
            ))}
          </select>

          <div className="mb-4 flex items-center gap-3">
            <label className="text-sm font-medium text-[var(--text)]">Assigned Route</label>
            <select
              value={activeRouteId}
              onChange={(e) => {
                setActiveRouteId(e.target.value);
                setCurrentStopIndex(0);
              }}
              className="ds-input rounded-lg py-1.5"
            >
              <option value="">Select route</option>
              {routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.id.slice(0, 12)}... ({route.status})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {activeRoute?.stops.map((stop, idx) => (
              <div
                key={stop.id}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  idx === currentStopIndex
                    ? "border-emerald-400 bg-emerald-50"
                    : stop.status === "COMPLETED"
                      ? "border-[var(--border)] bg-[var(--input-bg-alt)] opacity-70"
                      : "border-[var(--border)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-semibold">Stop {stop.sequence}: {stop.order.trackingId}</p>
                  <span className="rounded-full bg-[var(--input-bg-alt)] px-2 py-0.5 text-xs">{stop.status}</span>
                </div>
                <p className="text-[var(--muted)]">{stop.order.customerName} - {stop.order.deliveryAddress}</p>
              </div>
            ))}
            {activeRoute && activeRoute.stops.length === 0 && (
              <p className="text-sm text-[var(--muted)]">No stops on this route.</p>
            )}
            {!activeRoute && (
              <p className="text-sm text-[var(--muted)]">Select a driver to load assigned routes.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl ds-card p-5">
          <div className="mb-4 overflow-hidden rounded-lg border border-[var(--border)]">
            <DriverMap driverLocation={driverLocation} stops={routeStops || []} />
          </div>
          <h2 className="mb-4 text-lg font-semibold">Live Info</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg p-3 bg-[var(--input-bg-alt)]">
              <p className="text-[var(--muted)]">Current Stop</p>
              <p className="font-semibold">{currentStop?.order.trackingId || "-"}</p>
            </div>
            <div className="rounded-lg p-3 bg-[var(--input-bg-alt)]">
              <p className="text-[var(--muted)]">Remaining Stops</p>
              <p className="font-semibold">{remainingStops}</p>
            </div>
            <div className="rounded-lg p-3 bg-[var(--input-bg-alt)]">
              <p className="text-[var(--muted)]">ETA</p>
              <p className="font-semibold">{etaLabel}</p>
            </div>
            <div className="rounded-lg p-3 bg-[var(--input-bg-alt)]">
              <p className="text-[var(--muted)]">Route Status</p>
              <p className="font-semibold">{activeRoute?.status || "-"}</p>
            </div>
          </div>

          <div className="mt-4 rounded-lg ds-card p-4 font-mono text-sm">
            <p>Driver Location</p>
            <p>lat: {driverLocation.lat.toFixed(6)}</p>
            <p>lng: {driverLocation.lng.toFixed(6)}</p>
            <p className={`mt-2 text-xs font-semibold ${isSimulating ? "text-emerald-600" : "text-[var(--muted)]"}`}>
              {isSimulating ? "LIVE GPS SIMULATION" : "SIMULATION IDLE"}
            </p>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-xl ds-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={handleStartRoute} disabled={!activeRoute || busy}>
            <Play className="h-4 w-4" />
            Start Route
          </Button>
          <Button onClick={handleNextStop} disabled={!activeRoute || busy} variant="ghost">
            <SkipForward className="h-4 w-4" />
            Next Stop
          </Button>
          <Button onClick={handleDeliverStop} disabled={!currentStop || busy} variant="success">
            <PackageCheck className="h-4 w-4" />
            Deliver Stop
          </Button>
        </div>
      </section>
    </div>
  );
}
