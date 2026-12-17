import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { CustomerBill } from "@/models/CustomerBill";
import { Consignment } from "@/models/Consignment";
import { postBillLedger } from "@/lib/booksEngine";
import { RBAC, requireApiSession } from "@/lib/rbac";

export async function GET() {
  try {
    await connectToDatabase();
    const bills = await CustomerBill.find().sort({ createdAt: -1 });
    return NextResponse.json({ success: true, data: bills });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to load bills" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const gate = await requireApiSession(req, RBAC.financeWrite);
    if ("error" in gate) return gate.error;

    const body = await req.json();
    const {
      customerCode,
      customerName,
      customerGstin,
      partyAddress,
      destinationAddress,
      city,
      sacCode,
      gstPercent,
      manualBillNo,
      billDate,
      collectionBranch,
      billingBranch,
      remark,
      gstBranch,
      dateFrom,
      dateTo,
      consignmentIds,
      lineItems,
      customChargeColumns,
      billFormat,
      preparedBy,
      totalFreight,
      taxAmount,
      igst,
      cgst,
      sgst,
      grandTotal
    } = body;

    if (!customerName) {
      return NextResponse.json({ error: "Billing party is required" }, { status: 400 });
    }
    if (!Array.isArray(consignmentIds) || consignmentIds.length === 0) {
      return NextResponse.json({ error: "Select at least one CN / docket" }, { status: 400 });
    }

    const docketNos = consignmentIds.map((d: string) => String(d).trim().toUpperCase()).filter(Boolean);

    // Resolve POD per docket — each must have its own unique POD before billing
    await connectToDatabase();
    const mongoCns = await Consignment.find({ docketNo: { $in: docketNos } }).lean();

    const podAttachments: { docketNo: string; podUrl: string; podFileName?: string }[] = [];
    const missingPod: string[] = [];
    const seenPod = new Map<string, string>();
    const duplicatePod: string[] = [];

    for (const dn of docketNos) {
      const mongo = mongoCns.find((c) => String(c.docketNo || "").toUpperCase() === dn);
      const podUrl = String(mongo?.podUrl || "").trim();
      if (!podUrl) {
        missingPod.push(dn);
        continue;
      }
      const prev = seenPod.get(podUrl);
      if (prev) duplicatePod.push(`${dn} shares POD with ${prev}`);
      else seenPod.set(podUrl, dn);
      podAttachments.push({
        docketNo: dn,
        podUrl,
        podFileName: (mongo as any)?.podFileName || ""
      });
    }

    if (missingPod.length > 0) {
      return NextResponse.json(
        {
          error: `POD required for each docket. Missing: ${missingPod.join(", ")}`
        },
        { status: 400 }
      );
    }
    if (duplicatePod.length > 0) {
      return NextResponse.json(
        {
          error: `Each docket must use a different POD. ${duplicatePod.join("; ")}`
        },
        { status: 400 }
      );
    }

    const arcCount = docketNos.filter((dn: string) => /^ARC/i.test(dn)).length;
    const isRoadCarrier =
      /road\s*carrier/i.test(String(billFormat || "")) ||
      (arcCount > 0 && arcCount >= docketNos.length / 2);

    const autoPrefix = isRoadCarrier ? "BLARC126" : "BLALC126";
    const billNumber =
      (manualBillNo && String(manualBillNo).trim()) ||
      `${autoPrefix}${Date.now().toString().slice(-5)}`;

    const resolvedFormat =
      billFormat ||
      (isRoadCarrier ? "Ateka Road Carrier Bill Format" : "Ateka Logistics Customer Bill Format");

    const billRecord: any = {
      billNumber: String(billNumber).toUpperCase(),
      billDate: billDate ? new Date(billDate) : new Date(),
      customerCode: customerCode || "CUST-001",
      customerName,
      customerGstin: customerGstin || "",
      partyAddress: partyAddress || "",
      destinationAddress: destinationAddress || "",
      city: city || "",
      sacCode: sacCode || "996511",
      gstPercent: Number(gstPercent) || 5,
      collectionBranch: collectionBranch || (isRoadCarrier ? "ARC1" : "ALC1"),
      billingBranch: billingBranch || (isRoadCarrier ? "ARC1" : "ALC1"),
      gstBranch: gstBranch || "",
      remark: remark || "",
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      consignments: docketNos,
      podAttachments,
      lineItems: lineItems || [],
      customChargeColumns: Array.isArray(customChargeColumns) ? customChargeColumns : [],
      billType: "Freight Bill",
      billFormat: resolvedFormat,
      advanceAmount: Number(body.advanceAmount ?? body.advanceAmt ?? 0) || 0,
      balanceAmount:
        Number(body.balanceAmount) ||
        Math.max(
          0,
          (Number(grandTotal) || 0) - (Number(body.advanceAmount ?? body.advanceAmt ?? 0) || 0)
        ),
      preparedBy: preparedBy || "ANISHA OZARKAR",
      totalFreight: Number(totalFreight) || 0,
      taxAmount: Number(taxAmount) || 0,
      igst: Number(igst) || 0,
      cgst: Number(cgst) || 0,
      sgst: Number(sgst) || 0,
      grandTotal: Number(grandTotal) || 0,
      status: "GENERATED"
    };

    const newBill = await CustomerBill.create(billRecord);

    // Mark linked consignments as BILLED
    await Consignment.updateMany(
      { docketNo: { $in: docketNos } },
      { $set: { status: "BILLED" } }
    );

    await postBillLedger({
      billNumber: billRecord.billNumber,
      customerName: billRecord.customerName,
      totalFreight: billRecord.totalFreight,
      taxAmount: billRecord.taxAmount,
      grandTotal: billRecord.grandTotal,
      branchCode: billRecord.billingBranch
    });

    return NextResponse.json({
      success: true,
      message: "Transport bill generated",
      data: newBill,
      ledgerPosted: true
    }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
