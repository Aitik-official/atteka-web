import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { CustomerBill } from "@/models/CustomerBill";
import { GstOperation } from "@/models/GstOperation";
import { gstService } from "@/services/gstService";
import { formatDmy } from "@/lib/irnServiceHelper";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const includeCancelled = searchParams.get("includeCancelled") === "1";

  try {
    await connectToDatabase();
    const statusFilter = includeCancelled
      ? { $in: ["GENERATED", "CANCELLED"] }
      : "GENERATED";

    const bills = await CustomerBill.find({
      "irnDetails.irn": { $exists: true, $ne: "" },
      "irnDetails.status": statusFilter
    })
      .sort({ "irnDetails.ackDate": -1, billDate: -1 })
      .limit(300)
      .lean();

    const rows = (bills as any[]).map((b) => ({
      documentType: b.billType === "Credit Note" ? "Credit Note" : "Invoice",
      documentNo: String(b.billNumber || ""),
      documentDate: formatDmy(b.billDate),
      party: `${b.customerCode || ""} : ${b.customerName || ""}`.trim(),
      branch: String(b.billingBranch || "ALC1"),
      gstin: String(b.customerGstin || ""),
      ackNo: String(b.irnDetails?.ackNo || ""),
      ackDate: formatDmy(b.irnDetails?.ackDate),
      irnNo: String(b.irnDetails?.irn || ""),
      status: b.irnDetails?.status === "CANCELLED" ? "Cancelled" : "Generated",
      cancelReason: null,
      cancelledAt: b.irnDetails?.status === "CANCELLED" ? b.updatedAt : null
    }));

    return NextResponse.json({
      success: true,
      count: rows.length,
      data: rows,
      source: "db",
      meta: { gstIntegration: process.env.GST_IRP_MODE === "live" ? "live" : "pending" }
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load IRNs", data: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const documentNo = String(body.documentNo || body.billInvoiceNo || "").trim().toUpperCase();
    const irnNo = String(body.irnNo || "").trim();
    const reason = String(body.reason || body.cancelReason || "1").trim() || "1";

    if (!documentNo && !irnNo) {
      return NextResponse.json({ success: false, error: "documentNo or irnNo required" }, { status: 400 });
    }

    await connectToDatabase();
    const bill: any = await CustomerBill.findOne(
      documentNo ? { billNumber: documentNo } : { "irnDetails.irn": irnNo }
    );

    if (!bill || !bill.irnDetails?.irn) {
      return NextResponse.json({ success: false, error: "IRN document not found" }, { status: 404 });
    }

    if (bill.irnDetails.status === "CANCELLED") {
      return NextResponse.json({ success: false, error: "IRN is already cancelled" }, { status: 400 });
    }

    const cancelPayload = {
      Irn: bill.irnDetails.irn,
      CnlRsn: reason,
      CnlRem: reason === "1" ? "Duplicate" : reason === "2" ? "Data entry mistake" : "Others"
    };

    const result = await gstService.cancelIRN(bill.irnDetails.irn, cancelPayload.CnlRem);

    bill.irnDetails.status = "CANCELLED";
    await bill.save();

    await GstOperation.create({
      referenceDocNumber: bill.billNumber,
      gstin: bill.customerGstin || "",
      operationType: "CANCEL_IRN",
      irnNumber: bill.irnDetails.irn,
      ackNumber: bill.irnDetails.ackNo,
      status: "CANCELLED",
      isSimulated: result.isSimulated,
      responsePayload: { cancelPayload, result }
    });

    return NextResponse.json({
      success: true,
      message: result.message,
      gstIntegration: result.isSimulated ? "pending" : "live",
      data: {
        documentNo: bill.billNumber,
        irnNo: bill.irnDetails.irn,
        status: "Cancelled",
        cancelReason: reason,
        preparedCancelPayload: cancelPayload
      }
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Cancel IRN failed" },
      { status: 500 }
    );
  }
}
