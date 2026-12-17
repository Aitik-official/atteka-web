import { NextRequest, NextResponse } from "next/server";
import { RBAC, requireApiSession } from "@/lib/rbac";
import {
  listAdvancePayablePdcs,
  updateAdvancePayableBranch
} from "@/lib/exceptionalOpsEngine";
import {
  getBillForRemarkAddress,
  listGstOptionsForBill,
  updateBillRemarkAddress
} from "@/lib/billRemarkAddressEngine";
import { getExceptionalFinanceModule } from "@/lib/exceptionalFinanceModules";
import { connectToDatabase } from "@/lib/mongodb";
import { CustomerBill } from "@/models/CustomerBill";
import { MoneyReceipt } from "@/models/MoneyReceipt";
import { FinanceVoucher } from "@/models/FinanceVoucher";
import { TripSheet } from "@/models/TripSheet";

function toIso(d?: Date | string | null) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const gate = await requireApiSession(req, RBAC.anyAuth);
  if ("error" in gate) return gate.error;

  const { searchParams } = new URL(req.url);
  const slug = String(searchParams.get("slug") || "").trim();

  // 1) Change Remark & Bill Address
  if (slug === "edit-bill-remark-and-bill-address") {
    const billNo = String(searchParams.get("billNo") || searchParams.get("billNumber") || "")
      .trim()
      .toUpperCase();
    if (!billNo) {
      return NextResponse.json({ error: "Enter Bill No." }, { status: 400 });
    }
    try {
      if (searchParams.get("gstOptions") === "1") {
        const options = await listGstOptionsForBill(billNo);
        return NextResponse.json({ success: true, count: options.length, data: options, source: "db" });
      }
      const bill = await getBillForRemarkAddress(billNo);
      if (!bill) {
        return NextResponse.json({ error: `Bill ${billNo} not found` }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: bill, source: (bill as any).source || "db" });
    } catch (error: any) {
      return NextResponse.json(
        { error: error?.message || "Failed to load bill" },
        { status: Number(error?.status) || 500 }
      );
    }
  }

  // 2) Assign Advance Payment Branch
  if (slug === "edit-pdc-advance-payable-branch") {
    const dateMode = String(searchParams.get("dateMode") || "range");
    const from = String(searchParams.get("from") || "");
    const to = String(searchParams.get("to") || "");
    const pdcNo = String(searchParams.get("pdcNo") || "").trim().toUpperCase();
    const vendorCode = String(searchParams.get("vendorCode") || "").trim().toUpperCase();
    const branch = String(searchParams.get("branch") || "").trim().toUpperCase();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let fromDate = from;
    let toDate = to;

    if (dateMode === "today") {
      fromDate = today.toISOString().slice(0, 10);
      toDate = fromDate;
    } else if (dateMode === "last7") {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      fromDate = start.toISOString().slice(0, 10);
      toDate = today.toISOString().slice(0, 10);
    }

    try {
      if (dateMode === "pdcNo" && !pdcNo) {
        return NextResponse.json({ error: "Enter PDC No" }, { status: 400 });
      }
      const rows = await listAdvancePayablePdcs({
        dateMode,
        from: fromDate,
        to: toDate,
        pdcNo,
        vendorCode: vendorCode || undefined
      });
      return NextResponse.json({
        success: true,
        count: rows.length,
        data: rows,
        filters: { dateMode, from: fromDate, to: toDate, vendorCode: vendorCode || null, branch: branch || null },
        source: "db",
        hint: rows.length
          ? `PDC Nos: ${rows.slice(0, 5).map((r) => r.documentNo).join(" · ")}`
          : "No PDC rows for this criteria"
      });
    } catch (error: any) {
      return NextResponse.json({ error: error?.message || "Failed to load PDC list" }, { status: 500 });
    }
  }

  // 3) Dynamic Exceptional Finance Modules lookup
  const mod = getExceptionalFinanceModule(slug);
  if (!mod) {
    return NextResponse.json({ error: "Unknown exceptional finance module" }, { status: 404 });
  }

  try {
    await connectToDatabase();

    // Multi-PDC filter list for Cancel Multiple PDC Advance Entry
    if (slug === "cancel-multiple-pdc-advance-entry" && searchParams.get("list") === "1") {
      const dateMode = String(searchParams.get("dateMode") || "range");
      const from = String(searchParams.get("from") || "");
      const to = String(searchParams.get("to") || "");
      const pdcNo = String(searchParams.get("pdcNo") || "").trim().toUpperCase();
      const vendorCode = String(searchParams.get("vendorCode") || "").trim().toUpperCase();

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let fromDate = from;
      let toDate = to;
      if (dateMode === "today") {
        fromDate = today.toISOString().slice(0, 10);
        toDate = fromDate;
      } else if (dateMode === "last7") {
        const start = new Date(today);
        start.setDate(start.getDate() - 6);
        fromDate = start.toISOString().slice(0, 10);
        toDate = today.toISOString().slice(0, 10);
      }

      const rows = await listAdvancePayablePdcs({
        dateMode,
        from: fromDate,
        to: toDate,
        pdcNo,
        vendorCode: vendorCode || undefined
      });
      return NextResponse.json({ success: true, count: rows.length, data: rows, source: "db" });
    }

    // Recent document hints from MongoDB for Step 1 lookup card
    if (searchParams.get("recent") === "1") {
      let hints: { docNo: string; label: string }[] = [];
      if (mod.target === "BILL") {
        const rows = await CustomerBill.find({ status: { $ne: "CANCELLED" } })
          .select("billNumber customerName")
          .sort({ billDate: -1 })
          .limit(6)
          .lean();
        hints = (rows as any[]).map((b) => ({
          docNo: String(b.billNumber),
          label: `${b.billNumber} (${b.customerName || ""})`
        }));
      } else if (mod.target === "MR") {
        const rows = await MoneyReceipt.find()
          .select("mrNumber customerName")
          .sort({ mrDate: -1 })
          .limit(6)
          .lean();
        hints = (rows as any[]).map((m) => ({
          docNo: String(m.mrNumber),
          label: `${m.mrNumber} (${m.customerName || ""})`
        }));
      } else if (mod.target === "VOUCHER") {
        const rows = await FinanceVoucher.find({ status: { $ne: "Cancelled" } })
          .select("voucherNumber party voucherKind")
          .sort({ voucherDate: -1 })
          .limit(6)
          .lean();
        hints = (rows as any[]).map((v) => ({
          docNo: String(v.voucherNumber),
          label: `${v.voucherNumber} (${v.party || v.voucherKind || ""})`
        }));
      } else {
        const rows = await TripSheet.find({ status: { $ne: "CANCELLED" } })
          .select("tripSheetNo vehicleNo vendorName")
          .sort({ tripDate: -1 })
          .limit(6)
          .lean();
        hints = (rows as any[]).map((t) => ({
          docNo: String(t.tripSheetNo),
          label: `${t.tripSheetNo} (${t.vehicleNo || t.vendorName || ""})`
        }));
      }
      return NextResponse.json({ success: true, hints });
    }

    const docNo = String(searchParams.get("docNo") || "").trim().toUpperCase();
    if (!docNo) {
      return NextResponse.json({ error: `Enter ${mod.docLabel}` }, { status: 400 });
    }

    if (mod.target === "BILL") {
      const bill: any = await CustomerBill.findOne({ billNumber: docNo }).lean();
      if (!bill) return NextResponse.json({ error: `Bill ${docNo} not found` }, { status: 404 });
      return NextResponse.json({
        success: true,
        data: {
          docNo: bill.billNumber,
          summary: `${bill.customerCode} : ${bill.customerName}`,
          date: toIso(bill.billDate),
          branch: bill.collectionBranch || bill.billingBranch || "ALC1",
          amount: Number(bill.grandTotal || 0),
          extra: {
            billingBranch: bill.billingBranch || "ALC1",
            collectionBranch: bill.collectionBranch || bill.billingBranch || "ALC1",
            freight: Number(bill.totalFreight || 0),
            tax: Number(bill.taxAmount || 0),
            status: bill.status || "GENERATED"
          },
          current: {
            collectionBranch: bill.collectionBranch || bill.billingBranch || "ALC1",
            totalFreight: Number(bill.totalFreight || 0),
            taxAmount: Number(bill.taxAmount || 0),
            billDate: toIso(bill.billDate)
          }
        }
      });
    }

    if (mod.target === "MR") {
      const mr: any = await MoneyReceipt.findOne({ mrNumber: docNo }).lean();
      if (!mr) return NextResponse.json({ error: `Money Receipt ${docNo} not found` }, { status: 404 });
      return NextResponse.json({
        success: true,
        data: {
          docNo: mr.mrNumber,
          summary: `${mr.customerCode} : ${mr.customerName}`,
          date: toIso(mr.mrDate),
          branch: String(mr.meta?.branch || "ALC1"),
          amount: Number(mr.totalReceived || 0),
          extra: {
            paymentMode: mr.paymentMode || "NEFT",
            bankAccount: String(mr.meta?.bankAccount || mr.referenceNumber || "")
          },
          current: {
            paymentMode: mr.paymentMode || "NEFT",
            bankAccount: String(mr.meta?.bankAccount || mr.referenceNumber || "")
          }
        }
      });
    }

    if (mod.target === "VOUCHER") {
      const v: any = await FinanceVoucher.findOne({ voucherNumber: docNo }).lean();
      if (!v) return NextResponse.json({ error: `Voucher ${docNo} not found` }, { status: 404 });
      return NextResponse.json({
        success: true,
        data: {
          docNo: v.voucherNumber,
          summary: `${v.voucherKind} · ${v.party || v.payTo || "-"}`,
          date: toIso(v.voucherDate),
          branch: v.branch || "ALC1",
          amount: Number(v.netPayable ?? v.amount ?? 0),
          extra: {
            voucherKind: v.voucherKind,
            accountHead: String(v.payload?.acDescription || v.voucherType || ""),
            narration: v.narration || "",
            tdsAmount: Number(v.tdsAmount || 0)
          },
          current: {
            voucherDate: toIso(v.voucherDate),
            accountHead: String(v.payload?.acDescription || v.voucherType || ""),
            narration: v.narration || "",
            amount: Number(v.amount || 0),
            tdsAmount: Number(v.tdsAmount || 0)
          }
        }
      });
    }

    // PDC / TripSheet
    const firstKey = docNo.split(",")[0].trim();
    const ts: any = await TripSheet.findOne({
      $or: [{ tripSheetNo: firstKey }, { manualPdcNo: firstKey }, { manualTripSheetNo: firstKey }]
    }).lean();
    if (!ts) return NextResponse.json({ error: `PDC / TripSheet ${firstKey} not found` }, { status: 404 });
    const currentBalanceBranch = String(ts.balancePayableBranch || ts.location || "ALC1");
    const currentAdvanceBranch = String(ts.advancePayableBranch || ts.location || "ALC1");
    return NextResponse.json({
      success: true,
      data: {
        docNo: ts.tripSheetNo,
        summary: `${ts.vehicleNo} · ${ts.vendorName || ts.customerName || "-"}`,
        date: toIso(ts.tripDate),
        branch:
          slug === "edit-pdc-balance-payable-branch" ? currentBalanceBranch : currentAdvanceBranch,
        amount: Number(ts.pdcAmount ?? ts.freight ?? 0),
        extra: {
          vehicleNo: ts.vehicleNo || "",
          advanceAmt: Number(ts.advanceAmt || 0),
          balanceAmt: Number(ts.balanceAmt || 0),
          advancePayableBranch: currentAdvanceBranch,
          balancePayableBranch: currentBalanceBranch,
          status: ts.status || "PREPARED"
        },
        current: {
          branch:
            slug === "edit-pdc-balance-payable-branch" ? currentBalanceBranch : currentAdvanceBranch,
          pdcAmount: Number(ts.pdcAmount ?? ts.freight ?? 0),
          reason: ts.exceptionalRemark || ""
        }
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Lookup failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const gate = await requireApiSession(req, RBAC.exceptionalWrite);
  if ("error" in gate) return gate.error;

  try {
    const body = await req.json().catch(() => ({}));
    const slug = String(body.slug || "").trim();

    if (slug === "edit-bill-remark-and-bill-address") {
      const updated = await updateBillRemarkAddress({
        billNumber: body.billNumber || body.billNo,
        remark: body.remark,
        billAddress: body.billAddress ?? body.partyAddress,
        customerGstin: body.customerGstin ?? body.gstin,
        destinationAddress: body.destinationAddress,
        city: body.city,
        pinCode: body.pinCode ?? body.pincode
      });
      return NextResponse.json({
        success: true,
        message: `Bill ${updated.billNumber} remark & address updated — print will show new details`,
        data: updated,
        source: (updated as any).source || "db"
      });
    }

    if (slug === "edit-pdc-advance-payable-branch") {
      const documentNos: string[] = Array.isArray(body.documentNos)
        ? body.documentNos.map((n: string) => String(n).trim().toUpperCase()).filter(Boolean)
        : [];
      const newBranch = String(body.advancePayableBranch || "").trim().toUpperCase();
      if (!documentNos.length) return NextResponse.json({ error: "Select at least one PDC" }, { status: 400 });
      if (!newBranch) return NextResponse.json({ error: "Advance Payable Branch is required" }, { status: 400 });

      const updated = await updateAdvancePayableBranch(documentNos, newBranch);
      if (!updated.length) return NextResponse.json({ error: "No matching PDC found" }, { status: 404 });

      return NextResponse.json({
        success: true,
        message: `Advance payable branch set to ${newBranch} for ${updated.length} PDC(s)`,
        data: updated,
        source: "db"
      });
    }

    // Dynamic Exceptional Finance modules
    const mod = getExceptionalFinanceModule(slug);
    if (!mod) {
      return NextResponse.json({ error: "Unknown exceptional finance module" }, { status: 404 });
    }

    const docNo = String(body.docNo || "").trim().toUpperCase();
    const documentNos: string[] = Array.isArray(body.documentNos)
      ? body.documentNos.map((k: any) => String(k || "").trim().toUpperCase()).filter(Boolean)
      : [];
    const values = body.values && typeof body.values === "object" ? body.values : {};
    if (!docNo && !documentNos.length) {
      return NextResponse.json({ error: `Enter ${mod.docLabel}` }, { status: 400 });
    }

    await connectToDatabase();

    if (slug === "edit-bill-collection-branch") {
      const br = String(values.collectionBranch || "").trim().toUpperCase();
      if (!br) return NextResponse.json({ error: "Collection Branch is required" }, { status: 400 });
      const bill = await CustomerBill.findOneAndUpdate(
        { billNumber: docNo },
        { $set: { collectionBranch: br } },
        { new: true }
      );
      if (!bill) return NextResponse.json({ error: `Bill ${docNo} not found` }, { status: 404 });
      return NextResponse.json({ success: true, message: `Collection branch updated to ${br} on ${docNo}` });
    }

    if (slug === "edit-bill-amount" || slug === "edit-dedicated-bill-amount") {
      const totalFreight = Number(values.totalFreight);
      const taxAmount = Number(values.taxAmount || 0);
      if (!Number.isFinite(totalFreight) || totalFreight < 0) {
        return NextResponse.json({ error: "Enter a valid freight amount" }, { status: 400 });
      }
      const existing: any = await CustomerBill.findOne({ billNumber: docNo });
      if (!existing) return NextResponse.json({ error: `Bill ${docNo} not found` }, { status: 404 });
      const wasIgst = Number(existing.igst || 0) > 0 && Number(existing.cgst || 0) === 0;
      const grandTotal = Number((totalFreight + taxAmount).toFixed(2));
      existing.totalFreight = totalFreight;
      existing.taxAmount = taxAmount;
      existing.igst = wasIgst ? taxAmount : 0;
      existing.cgst = wasIgst ? 0 : Number((taxAmount / 2).toFixed(2));
      existing.sgst = wasIgst ? 0 : Number((taxAmount / 2).toFixed(2));
      existing.grandTotal = grandTotal;
      await existing.save();
      return NextResponse.json({
        success: true,
        message: `Bill ${docNo} amount updated to ₹ ${grandTotal.toLocaleString("en-IN")}`
      });
    }

    if (slug === "edit-bill-date") {
      const dt = new Date(values.billDate);
      if (Number.isNaN(dt.getTime())) return NextResponse.json({ error: "Enter a valid Bill Date" }, { status: 400 });
      const bill = await CustomerBill.findOneAndUpdate(
        { billNumber: docNo },
        { $set: { billDate: dt } },
        { new: true }
      );
      if (!bill) return NextResponse.json({ error: `Bill ${docNo} not found` }, { status: 404 });
      return NextResponse.json({ success: true, message: `Bill ${docNo} date updated to ${values.billDate}` });
    }

    if (slug === "edit-mr-bank-account") {
      const paymentMode = String(values.paymentMode || "").trim();
      const bankAccount = String(values.bankAccount || "").trim();
      const mr: any = await MoneyReceipt.findOne({ mrNumber: docNo });
      if (!mr) return NextResponse.json({ error: `Money Receipt ${docNo} not found` }, { status: 404 });
      if (paymentMode) mr.paymentMode = paymentMode;
      if (bankAccount) {
        mr.referenceNumber = bankAccount;
        mr.meta = { ...(mr.meta || {}), bankAccount };
      }
      await mr.save();
      return NextResponse.json({ success: true, message: `MR ${docNo} bank/payment mode updated` });
    }

    if (slug === "edit-voucher-date") {
      const dt = new Date(values.voucherDate);
      if (Number.isNaN(dt.getTime())) return NextResponse.json({ error: "Enter a valid Voucher Date" }, { status: 400 });
      const v = await FinanceVoucher.findOneAndUpdate(
        { voucherNumber: docNo },
        { $set: { voucherDate: dt } },
        { new: true }
      );
      if (!v) return NextResponse.json({ error: `Voucher ${docNo} not found` }, { status: 404 });
      return NextResponse.json({ success: true, message: `Voucher ${docNo} date updated` });
    }

    if (slug === "edit-account-head") {
      const head = String(values.accountHead || "").trim();
      if (!head) return NextResponse.json({ error: "Account Head is required" }, { status: 400 });
      const v: any = await FinanceVoucher.findOne({ voucherNumber: docNo });
      if (!v) return NextResponse.json({ error: `Voucher ${docNo} not found` }, { status: 404 });
      v.voucherType = head;
      v.payload = { ...(v.payload || {}), acDescription: head };
      await v.save();
      return NextResponse.json({ success: true, message: `Voucher ${docNo} account head updated` });
    }

    if (slug === "edit-narration") {
      const narration = String(values.narration || "").trim();
      if (!narration) return NextResponse.json({ error: "Narration is required" }, { status: 400 });
      const v = await FinanceVoucher.findOneAndUpdate(
        { voucherNumber: docNo },
        { $set: { narration } },
        { new: true }
      );
      if (!v) return NextResponse.json({ error: `Voucher ${docNo} not found` }, { status: 404 });
      return NextResponse.json({ success: true, message: `Voucher ${docNo} narration updated` });
    }

    if (slug === "edit-voucher-amount") {
      const amount = Number(values.amount);
      const tdsAmount = Number(values.tdsAmount || 0);
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Enter a valid voucher amount" }, { status: 400 });
      }
      const netPayable = Number(Math.max(0, amount - tdsAmount).toFixed(2));
      const v = await FinanceVoucher.findOneAndUpdate(
        { voucherNumber: docNo },
        { $set: { amount, tdsAmount, netPayable } },
        { new: true }
      );
      if (!v) return NextResponse.json({ error: `Voucher ${docNo} not found` }, { status: 404 });
      return NextResponse.json({ success: true, message: `Voucher ${docNo} amount updated to ₹ ${amount}` });
    }

    if (slug === "edit-pdc-balance-payable-branch") {
      const branch = String(values.branch || "").trim().toUpperCase();
      if (!branch) return NextResponse.json({ error: "Balance Payable Branch is required" }, { status: 400 });
      const ts = await TripSheet.findOneAndUpdate(
        { $or: [{ tripSheetNo: docNo }, { manualPdcNo: docNo }, { manualTripSheetNo: docNo }] },
        { $set: { balancePayableBranch: branch } },
        { new: true }
      );
      if (!ts) return NextResponse.json({ error: `PDC ${docNo} not found` }, { status: 404 });
      return NextResponse.json({ success: true, message: `Balance payable branch set to ${branch} on ${ts.tripSheetNo}` });
    }

    if (slug === "cancel-pdc-advance-entry" || slug === "cancel-multiple-pdc-advance-entry") {
      const keys = documentNos.length
        ? documentNos
        : docNo.split(",").map((k) => k.trim()).filter(Boolean);
      const reason = String(values.reason || "Advance cancelled via Exceptional Finance").trim();
      const matched = await TripSheet.find({
        $or: [{ tripSheetNo: { $in: keys } }, { manualPdcNo: { $in: keys } }]
      });
      if (!matched.length) {
        return NextResponse.json({ error: `No matching PDC found for ${keys.join(", ")}` }, { status: 404 });
      }
      for (const ts of matched) {
        const total = Number(ts.pdcAmount || ts.freight || 0);
        ts.advanceAmt = 0;
        ts.balanceAmt = total;
        ts.exceptionalRemark = reason;
        await ts.save();
      }
      return NextResponse.json({
        success: true,
        message: `Cancelled advance entry on ${matched.length} PDC(s) and restored balance`
      });
    }

    if (slug === "edit-pdc-non-financial-to-financial") {
      const pdcAmount = Number(values.pdcAmount);
      if (!Number.isFinite(pdcAmount) || pdcAmount <= 0) {
        return NextResponse.json({ error: "Enter a valid positive financial amount" }, { status: 400 });
      }
      const ts: any = await TripSheet.findOne({
        $or: [{ tripSheetNo: docNo }, { manualPdcNo: docNo }, { manualTripSheetNo: docNo }]
      });
      if (!ts) return NextResponse.json({ error: `PDC ${docNo} not found` }, { status: 404 });
      ts.pdcAmount = pdcAmount;
      ts.freight = pdcAmount;
      ts.balanceAmt = Math.max(0, pdcAmount - Number(ts.advanceAmt || 0));
      ts.exceptionalRemark = String(values.reason || "Converted non-financial PDC to financial");
      await ts.save();
      return NextResponse.json({
        success: true,
        message: `PDC ${ts.tripSheetNo} converted to financial (₹ ${pdcAmount.toLocaleString("en-IN")})`
      });
    }

    return NextResponse.json({ error: "Module not implemented" }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update" },
      { status: Number(error?.status) || 500 }
    );
  }
}
