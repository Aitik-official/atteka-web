import { NextRequest, NextResponse } from "next/server";
import { RBAC, requireApiSession } from "@/lib/rbac";
import { connectToDatabase } from "@/lib/mongodb";
import { CompanyAdvancePayment } from "@/models/CompanyAdvancePayment";
import { TripSettlement } from "@/models/TripSettlement";
import { TripSheet } from "@/models/TripSheet";

function extractBranchCode(raw: string) {
  const s = String(raw || "").trim().toUpperCase();
  if (!s) return "";
  return (s.includes(" - ") ? s.split(" - ")[0] : s).trim();
}

function buildDateRange(dateMode: string, from: string, to: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (dateMode === "today") {
    const end = new Date(today);
    end.setHours(23, 59, 59, 999);
    return { $gte: today, $lte: end };
  }
  if (dateMode === "last7") {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return { $gte: start, $lte: end };
  }
  if (dateMode === "range" && (from || to)) {
    const range: Record<string, Date> = {};
    if (from) range.$gte = new Date(`${from}T00:00:00.000Z`);
    if (to) range.$lte = new Date(`${to}T23:59:59.999Z`);
    return Object.keys(range).length ? range : null;
  }
  return null;
}

function toDmy(d?: Date | string | null) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${dt.getFullYear()}`;
}

export async function GET(req: NextRequest) {
  const gate = await requireApiSession(req, RBAC.anyAuth);
  if ("error" in gate) return gate.error;

  const { searchParams } = new URL(req.url);
  const action = String(searchParams.get("action") || "").trim().toLowerCase();
  const dateMode = String(searchParams.get("dateMode") || "range");
  const from = String(searchParams.get("from") || "");
  const to = String(searchParams.get("to") || "");
  const docNo = String(searchParams.get("docNo") || "").trim().toUpperCase();
  const vehicleNo = String(searchParams.get("vehicleNo") || "").trim().toUpperCase();

  try {
    await connectToDatabase();
    const dateRange = buildDateRange(dateMode, from, to);

    if (action === "change_payment_branch" || action === "cancel_vehicle_advance") {
      const q: Record<string, unknown> = { status: { $ne: "CANCELLED" } };
      if (dateMode === "docNo" && docNo) {
        q.$or = [
          { documentNo: { $regex: docNo, $options: "i" } },
          { tripsheetNo: { $regex: docNo, $options: "i" } }
        ];
      } else {
        if (dateRange) q.documentDate = dateRange;
        if (docNo) {
          q.$or = [
            { documentNo: { $regex: docNo, $options: "i" } },
            { tripsheetNo: { $regex: docNo, $options: "i" } }
          ];
        }
      }
      if (vehicleNo && vehicleNo !== "--SHOW ALL--") {
        q.vehicleNo = vehicleNo;
      }

      const advRows = await CompanyAdvancePayment.find(q).sort({ documentDate: -1 }).limit(200).lean();
      const mapped = advRows.map((a: any) => ({
        id: String(a._id),
        documentNo: String(a.documentNo || ""),
        tripsheetNo: String(a.tripsheetNo || ""),
        date: toDmy(a.documentDate),
        vehicleNo: String(a.vehicleNo || ""),
        driverName: String(a.driverName || "-"),
        branch: String(a.branch || "ALC1"),
        payMode: String(a.payMode || "CASH"),
        amount: Number(a.amount || 0),
        status: String(a.status || "PAID"),
        remark: String(a.remark || ""),
        recordKind: "ADVANCE" as const
      }));

      // For Change Payment Branch, also include non-cancelled TripSheets matching filters
      if (action === "change_payment_branch") {
        const tsQ: Record<string, unknown> = { status: { $ne: "CANCELLED" } };
        if (dateMode === "docNo" && docNo) {
          tsQ.$or = [
            { tripSheetNo: { $regex: docNo, $options: "i" } },
            { manualTripSheetNo: { $regex: docNo, $options: "i" } }
          ];
        } else {
          if (dateRange) tsQ.tripDate = dateRange;
          if (docNo) {
            tsQ.$or = [
              { tripSheetNo: { $regex: docNo, $options: "i" } },
              { manualTripSheetNo: { $regex: docNo, $options: "i" } }
            ];
          }
        }
        if (vehicleNo && vehicleNo !== "--SHOW ALL--") tsQ.vehicleNo = vehicleNo;
        const sheets = await TripSheet.find(tsQ).sort({ tripDate: -1 }).limit(100).lean();
        const existingAdvDocs = new Set(mapped.map((m) => m.documentNo));
        for (const ts of sheets as any[]) {
          const no = String(ts.tripSheetNo || "");
          if (!no || existingAdvDocs.has(no)) continue;
          mapped.push({
            id: String(ts._id),
            documentNo: no,
            tripsheetNo: no,
            date: toDmy(ts.tripDate),
            vehicleNo: String(ts.vehicleNo || ""),
            driverName: String(ts.driverName || ts.vendorName || "-"),
            branch: String(ts.advancePayableBranch || ts.location || "ALC1"),
            payMode: "TRIPSHEET",
            amount: Number(ts.advanceAmt || ts.freight || 0),
            status: String(ts.status || "PREPARED"),
            remark: String(ts.exceptionalRemark || ts.route || ""),
            recordKind: "ADVANCE" as const
          });
        }
      }

      return NextResponse.json({ success: true, count: mapped.length, data: mapped });
    }

    if (action === "cancel_trip_settlement") {
      const q: Record<string, unknown> = { status: "SETTLED" };
      if (dateMode === "docNo" && docNo) {
        q.$or = [
          { documentNo: { $regex: docNo, $options: "i" } },
          { tripsheetNo: { $regex: docNo, $options: "i" } }
        ];
      } else {
        if (dateRange) q.documentDate = dateRange;
        if (docNo) {
          q.$or = [
            { documentNo: { $regex: docNo, $options: "i" } },
            { tripsheetNo: { $regex: docNo, $options: "i" } }
          ];
        }
      }
      if (vehicleNo && vehicleNo !== "--SHOW ALL--") q.vehicleNo = vehicleNo;

      const rows = await TripSettlement.find(q).sort({ documentDate: -1 }).limit(200).lean();
      const mapped = rows.map((s: any) => ({
        id: String(s._id),
        documentNo: String(s.documentNo || ""),
        tripsheetNo: String(s.tripsheetNo || ""),
        date: toDmy(s.documentDate),
        vehicleNo: String(s.vehicleNo || ""),
        driverName: String(s.driverName || "-"),
        branch: String(s.branch || "ALC1"),
        route: String(s.route || `${s.fromLocation || ""}-${s.toLocation || ""}`),
        amount: Number(s.netPayable ?? s.tripExpense ?? 0),
        freight: Number(s.grossFreight || 0),
        tripExpense: Number(s.tripExpense || 0),
        status: String(s.status || "SETTLED"),
        remark: String(s.remark || "")
      }));

      return NextResponse.json({ success: true, count: mapped.length, data: mapped });
    }

    return NextResponse.json({ error: "Unsupported vehicle exceptional action" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to fetch records" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const gate = await requireApiSession(req, RBAC.exceptionalWrite);
  if ("error" in gate) return gate.error;

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "").trim().toLowerCase();
    const docList: string[] = Array.isArray(body.documentNos)
      ? body.documentNos.map((d: any) => String(d || "").trim().toUpperCase()).filter(Boolean)
      : [];
    const singleRef = String(body.refNumber || "").trim().toUpperCase();
    const targets = docList.length ? docList : singleRef ? [singleRef] : [];

    const branch = extractBranchCode(String(body.branch || ""));
    const reason = String(body.reason || "").trim();

    if (!targets.length) {
      return NextResponse.json({ error: "Select or enter at least one Reference / Document Number" }, { status: 400 });
    }

    await connectToDatabase();

    if (action === "change_payment_branch") {
      if (!branch) {
        return NextResponse.json({ error: "New Responsible Branch is required" }, { status: 400 });
      }
      let updatedCount = 0;
      for (const refNumber of targets) {
        const adv = await CompanyAdvancePayment.findOneAndUpdate(
          { $or: [{ documentNo: refNumber }, { tripsheetNo: refNumber }] },
          { $set: { branch, remark: reason || `Payment branch changed to ${branch}` } },
          { new: true }
        );
        if (adv) {
          updatedCount += 1;
          continue;
        }
        const ts = await TripSheet.findOneAndUpdate(
          { $or: [{ tripSheetNo: refNumber }, { manualTripSheetNo: refNumber }] },
          { $set: { advancePayableBranch: branch, exceptionalRemark: reason || `Payment branch changed to ${branch}` } },
          { new: true }
        );
        if (ts) updatedCount += 1;
      }

      if (!updatedCount) {
        return NextResponse.json(
          { error: `No advance payment or tripsheet found matching ${targets.join(", ")}` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Payment branch updated to ${branch} for ${updatedCount} document(s)`
      });
    }

    if (action === "cancel_vehicle_advance") {
      let cancelledCount = 0;
      for (const refNumber of targets) {
        const adv: any = await CompanyAdvancePayment.findOne({ documentNo: refNumber });
        if (!adv || adv.status === "CANCELLED") continue;
        adv.status = "CANCELLED";
        adv.remark = reason ? `Cancelled: ${reason}` : "Cancelled via Company Vehicle Exceptional";
        await adv.save();
        cancelledCount += 1;
      }
      if (!cancelledCount) {
        return NextResponse.json(
          { error: `No active advance payment found matching ${targets.join(", ")}` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Cancelled ${cancelledCount} vehicle advance payment(s) successfully`
      });
    }

    if (action === "cancel_trip_settlement") {
      let cancelledCount = 0;
      for (const refNumber of targets) {
        const settle: any = await TripSettlement.findOne({
          $or: [{ documentNo: refNumber }, { tripsheetNo: refNumber }]
        });
        if (!settle || settle.status === "CANCELLED") continue;
        settle.status = "CANCELLED";
        settle.remark = reason ? `Cancelled: ${reason}` : "Cancelled via Company Vehicle Exceptional";
        await settle.save();

        if (settle.tripsheetNo) {
          await TripSheet.findOneAndUpdate(
            { tripSheetNo: settle.tripsheetNo },
            { $set: { status: "IN_TRANSIT", exceptionalRemark: `Settlement ${settle.documentNo} cancelled` } }
          );
        }
        cancelledCount += 1;
      }
      if (!cancelledCount) {
        return NextResponse.json(
          { error: `No settled trip settlement found matching ${targets.join(", ")}` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Cancelled ${cancelledCount} trip settlement(s) and re-opened linked tripsheet(s)`
      });
    }

    return NextResponse.json({ error: "Unsupported vehicle exceptional action" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to execute override" },
      { status: 500 }
    );
  }
}
