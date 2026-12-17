import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { CrmLead } from "@/models/CrmLead";

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const status = (searchParams.get("status") || "").trim().toUpperCase();
    const query: any = {};
    if (status) query.status = status;
    const rows = await CrmLead.find(query).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ success: true, count: rows.length, data: rows, source: "db" });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load leads", data: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const companyName = String(body.companyName || "").trim();
    const contactPerson = String(body.contactPerson || "").trim();
    if (!companyName || !contactPerson) {
      return NextResponse.json(
        { error: "Company Name and Contact Person are required" },
        { status: 400 }
      );
    }
    const count = await CrmLead.countDocuments();
    const leadCode =
      String(body.leadCode || "").trim().toUpperCase() ||
      `L${String(count + 1).padStart(5, "0")}`;

    const created = await CrmLead.create({
      leadCode,
      companyName,
      contactPerson,
      phone: String(body.phone || "").trim(),
      email: String(body.email || "").trim(),
      origin: String(body.origin || "").trim().toUpperCase(),
      destination: String(body.destination || "").trim().toUpperCase(),
      estimatedWeight: String(body.estimatedWeight || "").trim(),
      inquiryDate: String(body.inquiryDate || new Date().toISOString().slice(0, 10)),
      status: body.status || "NEW",
      source: String(body.source || "CRM Hub"),
      remarks: String(body.remarks || "")
    });
    return NextResponse.json({ success: true, data: created, source: "db" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to create lead" }, { status: 500 });
  }
}
