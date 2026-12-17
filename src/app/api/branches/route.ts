import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Branch } from "@/models/Branch";

function normalizeBranchPayload(body: any) {
  const branchCode = String(body.branchCode || "").trim().toUpperCase();
  const branchName = String(body.branchName || body.locationName || "").trim();
  return {
    locationHierarchy: String(body.locationHierarchy || "BRANCH").trim().toUpperCase(),
    branchCode,
    branchName,
    state: body.state || "",
    city: body.city || "",
    pincode: body.pincode || body.pinCode || "",
    gstin: String(body.gstin || body.gstNo || "").trim().toUpperCase(),
    gstRegistrationDate: body.gstRegistrationDate ? new Date(body.gstRegistrationDate) : undefined,
    address: body.address || "",
    latitude: body.latitude || "",
    longitude: body.longitude || "",
    stdCode: body.stdCode || "",
    telNo: body.telNo || "",
    faxNo: body.faxNo || "",
    phone: body.phone || body.mobileNo || "",
    email: body.email || body.emailId || "",
    branchSealUrl: body.branchSealUrl || "",
    regionBranch: body.regionBranch || "",
    esicCode: body.esicCode || "",
    isHub: body.locationHierarchy === "HUB" || body.isHub === true,
    isActive: body.isActive !== false && body.branchActive !== false
  };
}

export async function GET() {
  try {
    await connectToDatabase();
    const branches = await Branch.find().sort({ branchName: 1 }).lean();
    return NextResponse.json({ success: true, data: branches, source: "db" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load branches" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const payload = normalizeBranchPayload(body);
    if (!payload.branchCode || !payload.branchName) {
      return NextResponse.json({ error: "Location Code and Location Name are required" }, { status: 400 });
    }

    await connectToDatabase();
    const newBranch = await Branch.create(payload);
    return NextResponse.json({ success: true, message: "Location saved", data: newBranch }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Location Code already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Failed to save location" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { _id } = body;
    const payload = normalizeBranchPayload(body);
    if (!payload.branchCode && !_id) {
      return NextResponse.json({ error: "Location identifier is required" }, { status: 400 });
    }

    await connectToDatabase();
    const query = _id ? { _id } : { branchCode: payload.branchCode };
    const updated = await Branch.findOneAndUpdate(query, { $set: payload }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Location updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update location" }, { status: 500 });
  }
}
