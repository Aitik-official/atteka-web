import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { CrmVisit } from "@/models/CrmVisit";
import { CrmLead } from "@/models/CrmLead";

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const leadCode = (searchParams.get("leadCode") || "").trim().toUpperCase();
    const wantLeads = searchParams.get("leads") === "1";

    if (wantLeads) {
      const leads = await CrmLead.find().sort({ leadCode: 1 }).lean();
      return NextResponse.json({
        success: true,
        source: "mongodb",
        data: (leads as any[]).map((l) => ({
          leadCode: l.leadCode,
          customerName: l.companyName,
          contactPerson: l.contactPerson
        }))
      });
    }

    const query: any = {};
    if (leadCode) query.leadCode = leadCode;
    const data = await CrmVisit.find(query).sort({ createdAt: -1 });
    return NextResponse.json({ success: true, count: data.length, data, source: "mongodb" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const leadCode = String(body.leadCode || "").trim().toUpperCase();
    const customerName = String(body.customerName || "").trim();
    const visitDateTime = String(body.visitDateTime || "").trim();
    const visitRemark = String(body.visitRemark || "").trim();

    if (!leadCode) {
      return NextResponse.json({ error: "Lead Code is required" }, { status: 400 });
    }
    if (!customerName) {
      return NextResponse.json({ error: "Customer Name is required" }, { status: 400 });
    }
    if (!visitDateTime) {
      return NextResponse.json({ error: "Visit Date & time is required" }, { status: 400 });
    }
    if (!visitRemark) {
      return NextResponse.json({ error: "Visit Remark is required" }, { status: 400 });
    }

    const saved = await CrmVisit.create({
      leadCode,
      customerName,
      contactPerson: String(body.contactPerson || "").trim(),
      prospectStatus: String(body.prospectStatus || "").trim(),
      visitDateTime,
      visitRemark,
      nextVisitDateTime: String(body.nextVisitDateTime || "").trim(),
      conveyanceExpenses: Number(body.conveyanceExpenses) || 0
    });
    return NextResponse.json(
      { success: true, message: "Visit details saved successfully", data: saved, source: "mongodb" },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
