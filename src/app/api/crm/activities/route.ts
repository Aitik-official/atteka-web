import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { CrmActivity } from "@/models/CrmActivity";

export async function GET() {
  try {
    await connectToDatabase();
    const rows = await CrmActivity.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({ success: true, count: rows.length, data: rows, source: "db" });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load activities", data: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }
    const count = await CrmActivity.countDocuments();
    const activityCode =
      String(body.activityCode || "").trim().toUpperCase() ||
      `ACT${String(count + 1).padStart(4, "0")}`;

    const created = await CrmActivity.create({
      activityCode,
      scheduledTime: String(body.scheduledTime || "10:00 AM"),
      scheduledDate: String(body.scheduledDate || new Date().toISOString().slice(0, 10)),
      title,
      activityType: body.activityType || "Operations",
      description: String(body.description || "").trim(),
      branch: String(body.branch || "ALC1").toUpperCase(),
      status: body.status || "SCHEDULED"
    });
    return NextResponse.json({ success: true, data: created, source: "db" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to create activity" }, { status: 500 });
  }
}
