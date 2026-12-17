import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { SacCode } from "@/models/SacCode";

export async function GET() {
  try {
    await connectToDatabase();
    const list = await SacCode.find().sort({ sacCode: 1 }).lean();
    return NextResponse.json({ success: true, count: list.length, data: list, source: "db" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load SAC codes" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const sacCode = String(body.sacCode || "").trim();
    if (!sacCode) {
      return NextResponse.json({ error: "SAC Code is required" }, { status: 400 });
    }

    const updates: any = {};
    if (typeof body.used === "boolean") updates.used = body.used;
    if (typeof body.description === "string") updates.description = body.description;
    if (typeof body.isActive === "boolean") updates.isActive = body.isActive;

    await connectToDatabase();
    const updated = await SacCode.findOneAndUpdate({ sacCode }, { $set: updates }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "SAC Code not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "SAC Code updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update SAC code" }, { status: 500 });
  }
}

/** Bulk mark used / unused for selected codes */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const codes: string[] = Array.isArray(body.sacCodes)
      ? body.sacCodes.map((c: any) => String(c).trim()).filter(Boolean)
      : [];
    const used = body.used !== false;

    if (codes.length === 0) {
      return NextResponse.json({ error: "Select at least one SAC code" }, { status: 400 });
    }

    await connectToDatabase();
    await SacCode.updateMany({ sacCode: { $in: codes } }, { $set: { used } });
    return NextResponse.json({
      success: true,
      message: `${codes.length} SAC code(s) marked as ${used ? "Used" : "Unused"}`,
      count: codes.length
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update SAC codes" }, { status: 500 });
  }
}
