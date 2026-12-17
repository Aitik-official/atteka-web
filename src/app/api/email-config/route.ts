import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { EmailConfig } from "@/models/EmailConfig";

export async function GET() {
  try {
    await connectToDatabase();
    const doc: any = await EmailConfig.findOne({ configKey: "DEFAULT" }).lean();
    return NextResponse.json({
      success: true,
      source: "db",
      data: { hostName: doc?.hostName || "", portNo: doc?.portNo || "" }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load email config" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const next = {
      hostName: String(body.hostName || "").trim(),
      portNo: String(body.portNo || "").trim()
    };
    await connectToDatabase();
    const saved: any = await EmailConfig.findOneAndUpdate(
      { configKey: "DEFAULT" },
      { $set: next },
      { upsert: true, new: true }
    ).lean();
    return NextResponse.json({
      success: true,
      source: "db",
      message: "E-Mail configuration saved",
      data: { hostName: saved?.hostName || next.hostName, portNo: saved?.portNo || next.portNo }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to save email config" }, { status: 500 });
  }
}
