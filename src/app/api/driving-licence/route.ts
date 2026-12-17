import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { DrivingLicence } from "@/models/DrivingLicence";

function normalizeDob(input: string) {
  const raw = String(input || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-");
    return `${d}-${m}-${y}`;
  }
  return raw;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const dob = normalizeDob(searchParams.get("dob") || "");
    const q = (searchParams.get("q") || searchParams.get("search") || "").trim();
    const licence = (searchParams.get("licence") || "").trim().toUpperCase();

    await connectToDatabase();
    const query: any = {};
    if (dob) query.dateOfBirth = dob;
    if (licence) query.licence = { $regex: licence, $options: "i" };
    if (q) {
      query.$or = [
        { fullName: { $regex: q, $options: "i" } },
        { licence: { $regex: q, $options: "i" } },
        { address1: { $regex: q, $options: "i" } },
        { address2: { $regex: q, $options: "i" } },
        { address3: { $regex: q, $options: "i" } }
      ];
    }

    const results = await DrivingLicence.find(query).sort({ createdAt: -1 }).lean();
    return NextResponse.json({
      success: true,
      count: results.length,
      data: results,
      source: "db"
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load driving licences" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const record = {
      fullName: String(body.fullName || "").trim().toUpperCase(),
      licence: String(body.licence || "").trim().toUpperCase(),
      licenceValidFrom: body.licenceValidFrom || "",
      licenceValidTo: body.licenceValidTo || "",
      dateOfBirth: normalizeDob(body.dateOfBirth || ""),
      address1: body.address1 || "",
      address2: body.address2 || "",
      address3: body.address3 || "",
      profilePicture: body.profilePicture || "",
      vehicleClasses: body.vehicleClasses || "LMV",
      rto: body.rto || "",
      status: "ACTIVE"
    };
    if (!record.licence || !record.fullName) {
      return NextResponse.json({ error: "Full Name and Licence are required" }, { status: 400 });
    }

    await connectToDatabase();
    const saved = await DrivingLicence.findOneAndUpdate(
      { licence: record.licence },
      { $set: record },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json(
      { success: true, source: "db", message: "Driving licence record saved", data: saved },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to save licence" }, { status: 500 });
  }
}
