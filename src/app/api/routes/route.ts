import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Route } from "@/models/Route";

function collectLocations(routes: any[]) {
  const cities = new Set<string>();
  for (const r of routes) {
    if (r.origin) cities.add(String(r.origin).toUpperCase());
    String(r.destination || "")
      .split("+")
      .map((p) => p.trim().toUpperCase())
      .filter(Boolean)
      .forEach((c) => cities.add(c));
  }
  const list = Array.from(cities).sort();
  return { origins: list, destinations: list };
}

function normalizePayload(body: any) {
  const destination = String(body.destination || "").trim().toUpperCase();
  const firstCity = destination.split("+")[0]?.trim() || "";
  const code =
    String(body.code || "").trim().toUpperCase() ||
    `RT${Date.now().toString().slice(-6)}`;

  return {
    code,
    stateName: body.stateName || body.state || "",
    destination,
    latitude: body.latitude != null ? String(body.latitude).trim() : "",
    longitude: body.longitude != null ? String(body.longitude).trim() : "",
    geofencingKm: Number(body.geofencingKm) || 2,
    origin: String(body.origin || firstCity).trim().toUpperCase(),
    distanceKm: Number(body.distanceKm) || 0,
    transitHours: Number(body.transitHours) || 24,
    isActive: body.isActive !== false && body.active !== false && body.active !== "N"
  };
}

export async function GET() {
  try {
    await connectToDatabase();
    const routes = await Route.find().sort({ createdAt: -1 }).lean();
    const locations = collectLocations(routes);
    return NextResponse.json({
      success: true,
      count: routes.length,
      data: routes,
      locations,
      source: "db"
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load routes" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const payload = normalizePayload(body);
    if (!payload.destination) {
      return NextResponse.json({ error: "Destination is required" }, { status: 400 });
    }

    await connectToDatabase();
    const created = await Route.create(payload);
    return NextResponse.json({ success: true, message: "Route created", data: created }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Route code already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Failed to create route" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { _id } = body;
    const payload = normalizePayload(body);
    if (!payload.destination && !_id) {
      return NextResponse.json({ error: "Route identifier is required" }, { status: 400 });
    }

    await connectToDatabase();
    const query = _id ? { _id } : { code: payload.code };
    const updated = await Route.findOneAndUpdate(query, { $set: payload }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "Route not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Route updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update route" }, { status: 500 });
  }
}
