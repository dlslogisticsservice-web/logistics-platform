import { NextResponse } from "next/server";
import { getRoute } from "@/lib/routing/ors";
import { getTenantContext } from "@/lib/tenant/context";
import { checkFeatureAccess, FeatureAccessError } from "@/lib/billing/limits";

type LatLng = [number, number];

function isLatLngTuple(value: unknown): value is LatLng {
  if (!Array.isArray(value) || value.length < 2) return false;
  const lat = Number(value[0]);
  const lng = Number(value[1]);
  return Number.isFinite(lat) && Number.isFinite(lng);
}

export async function POST(req: Request) {
  try {
    const { points } = await req.json();
    const rawPoints = Array.isArray(points) ? points : [];
    const normalizedPoints = rawPoints
      .filter(isLatLngTuple)
      .map(([lat, lng]) => [Number(lat), Number(lng)] as LatLng);

    if (!normalizedPoints || normalizedPoints.length < 2) {
      return NextResponse.json({ error: "Invalid points" }, { status: 400 });
    }

    const tenantContext = await getTenantContext(req);
    try {
      await checkFeatureAccess(tenantContext.organizationId, 'optimization');
    } catch (error) {
      if (error instanceof FeatureAccessError) {
        // Non-breaking fallback keeps the same contract for UI callers.
        return NextResponse.json({ route: normalizedPoints });
      }
      throw error;
    }

    const route = await getRoute(normalizedPoints);
    return NextResponse.json({ route });
  } catch (err) {
    console.error("API ERROR:", err);
    return NextResponse.json({ error: "Route failed" }, { status: 500 });
  }
}
