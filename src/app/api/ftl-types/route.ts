import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { FtlType } from "@/models/FtlType";

function nextSrNo(list: { srNo?: number }[]) {
  const nums = list.map((x) => Number(x.srNo) || 0);
  return (nums.length ? Math.max(...nums) : 1000) + 1;
}

function normalize(body: any, srNo?: number) {
  return {
    srNo: Number(body.srNo) || srNo || 0,
    ftlType: String(body.ftlType || body.vehicleType || "").trim().toUpperCase(),
    maxWeight: Number(body.maxWeight ?? body.maximumWeight) || 0,
    approxMileage: Number(body.approxMileage ?? body.mileage) || 0,
    length: Number(body.length) || 0,
    breadth: Number(body.breadth) || 0,
    height: Number(body.height) || 0,
    isActive: body.isActive === true || body.activeFlag === true || body.activeFlag === "Yes"
  };
}

export async function GET() {
  try {
    await connectToDatabase();
    const list = await FtlType.find().sort({ srNo: 1 }).lean();
    return NextResponse.json({ success: true, data: list, source: "db" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load FTL types" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!String(body.ftlType || body.vehicleType || "").trim()) {
      return NextResponse.json({ error: "FTL Type is required" }, { status: 400 });
    }

    await connectToDatabase();
    const existing = await FtlType.find().select("srNo");
    const srNo = Number(body.srNo) || nextSrNo(existing);
    const payload = normalize(body, srNo);
    const created = await FtlType.create(payload);
    return NextResponse.json({ success: true, message: "Vehicle type saved", data: created }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "FTL Type / Sr.no already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Failed to save FTL type" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { _id } = body;
    const payload = normalize(body, Number(body.srNo) || undefined);
    if (!payload.ftlType && !_id) {
      return NextResponse.json({ error: "FTL Type identifier is required" }, { status: 400 });
    }

    await connectToDatabase();
    const query = _id ? { _id } : { ftlType: payload.ftlType };
    const updated = await FtlType.findOneAndUpdate(query, { $set: payload }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "FTL Type not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Vehicle type updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update FTL type" }, { status: 500 });
  }
}
