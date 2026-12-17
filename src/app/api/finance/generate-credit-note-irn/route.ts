import { NextRequest, NextResponse } from "next/server";
import {
  addDaysIso,
  formatDmy,
  generateAndSaveIrn,
  listBillsForIrn,
  listIrnCustomers,
  mapIrnStatus,
  parseIsoDate,
  splitBillGst,
  toIsoDay
} from "@/lib/irnServiceHelper";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  if (searchParams.get("customers") === "1") {
    const customers = await listIrnCustomers();
    return NextResponse.json({
      success: true,
      data: customers
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const from = parseIsoDate(searchParams.get("from"), addDaysIso(today, -6));
  const to = parseIsoDate(searchParams.get("to"), today);
  const showAll = searchParams.get("showAll") === "1";
  const customer = (searchParams.get("customer") || "").trim().toUpperCase();

  const { docs, source } = await listBillsForIrn({
    isCreditNote: true,
    from,
    to,
    showAll,
    customer
  });

  const rows = docs.map((b: any) => {
    const gst = splitBillGst(b);
    return {
      id: String(b._id || b.billNumber),
      creditNoteDate: formatDmy(b.billDate),
      creditNoteDateIso: toIsoDay(b.billDate),
      creditNoteNo: String(b.billNumber || ""),
      party: `${b.customerCode || ""} : ${b.customerName || ""}`.trim(),
      partyCode: String(b.customerCode || ""),
      branch: String(b.billingBranch || "ALC1"),
      gstin: String(b.customerGstin || ""),
      sacCode: String(b.sacCode || "996511"),
      incomeHeads: String(b.remark || "FREIGHT INCOME ADJUSTMENT"),
      amount: gst.amount,
      igst: gst.igst,
      cgst: gst.cgst,
      sgst: gst.sgst,
      grossAmount: gst.grossAmount,
      irnStatus: mapIrnStatus(b.irnDetails?.status),
      irn: b.irnDetails?.irn || null,
      ackNo: b.irnDetails?.ackNo || null
    };
  });

  return NextResponse.json({
    success: true,
    count: rows.length,
    data: rows,
    source,
    meta: {
      from: showAll ? null : from,
      to: showAll ? null : to,
      showAll,
      customer: customer || null,
      gstIntegration: process.env.GST_IRP_MODE === "live" ? "live" : "pending"
    }
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const creditNoteNo = String(body.creditNoteNo || "").trim().toUpperCase();
    const res = await generateAndSaveIrn({ docNumber: creditNoteNo, isCreditNote: true });

    return NextResponse.json({
      success: true,
      message: res.message,
      gstIntegration: res.isSimulated ? "pending" : "live",
      data: {
        creditNoteNo: res.billNumber,
        irn: res.irn,
        ackNo: res.ackNo,
        ackDate: res.ackDate,
        status: "Generated",
        signedInvoice: null,
        signedQRCode: null,
        preparedPayload: res.gstPayload
      }
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Credit Note IRN generation failed" },
      { status: Number(error?.status) || 500 }
    );
  }
}
