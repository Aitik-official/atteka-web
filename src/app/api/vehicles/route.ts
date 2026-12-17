import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Vehicle } from "@/models/Vehicle";

function nextSr(list: { srNo?: number }[]) {
  const nums = list.map((x) => Number(x.srNo) || 0);
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

function toDate(v: any) {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function normalize(body: any, srNo?: number) {
  const vendorName = String(body.vendorName || "COMPANY VEHICLE").trim().toUpperCase();
  let ownerType: "COMPANY" | "ATTACHED" | "MARKET" = body.ownerType || "COMPANY";
  if (!body.ownerType) {
    if (vendorName.includes("ATTACH")) ownerType = "ATTACHED";
    else if (vendorName.includes("MARKET")) ownerType = "MARKET";
    else ownerType = "COMPANY";
  }

  return {
    srNo: Number(body.srNo) || srNo || undefined,
    vendorName,
    vehicleNumber: String(body.vehicleNumber || body.vehicleNo || "").trim().toUpperCase(),
    vehicleType: String(body.vehicleType || "").trim().toUpperCase(),
    ownerType,
    registrationDate: toDate(body.registrationDate || body.vehicleRegistrationDate),
    insurancePolicyNumber: String(body.insurancePolicyNumber || "").trim().toUpperCase(),
    insuranceUpto: toDate(body.insuranceUpto),
    puccNumber: String(body.puccNumber || "").trim().toUpperCase(),
    puccUpto: toDate(body.puccUpto || body.puccUptoDate),
    nationalPermitNumber: String(body.nationalPermitNumber || body.permitNumber || "").trim().toUpperCase(),
    nationalPermitUpto: toDate(body.nationalPermitUpto),
    fitnessUpto: toDate(body.fitnessUpto || body.fitnessUpTo),
    engineNo: String(body.engineNo || "").trim().toUpperCase(),
    chassisNo: String(body.chassisNo || body.chasisNo || "").trim().toUpperCase(),
    vehicleModel: body.vehicleModel || "",
    noOfTyre: Number(body.noOfTyre) || 0,
    vehicleSpeed: body.vehicleSpeed || "Kmph",
    capacityTons: Number(body.capacityTons) || 0,
    driverName: body.driverName || "",
    driverPhone: body.driverPhone || "",
    isActive: body.isActive !== false && body.active !== false
  };
}

export async function GET() {
  try {
    await connectToDatabase();
    const vehicles = await Vehicle.find().sort({ srNo: 1, vehicleNumber: 1 }).lean();
    return NextResponse.json({ success: true, count: vehicles.length, data: vehicles, source: "db" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load vehicles" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!String(body.vehicleNumber || body.vehicleNo || "").trim()) {
      return NextResponse.json({ error: "Vehicle No is required" }, { status: 400 });
    }

    await connectToDatabase();
    const existing = await Vehicle.find().select("srNo");
    const payload = normalize(body, nextSr(existing));
    const created = await Vehicle.create(payload);
    return NextResponse.json({ success: true, message: "Vehicle added", data: created }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Vehicle No already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Failed to save vehicle" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { _id } = body;
    const payload = normalize(body, Number(body.srNo) || undefined);
    if (!payload.vehicleNumber && !_id) {
      return NextResponse.json({ error: "Vehicle identifier is required" }, { status: 400 });
    }

    await connectToDatabase();
    const query = _id ? { _id } : { vehicleNumber: payload.vehicleNumber };
    const updated = await Vehicle.findOneAndUpdate(query, { $set: payload }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Vehicle updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update vehicle" }, { status: 500 });
  }
}
