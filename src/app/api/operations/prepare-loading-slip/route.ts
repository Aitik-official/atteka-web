import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { TripSheet } from "@/models/TripSheet";

type Row = {
  id: string;
  tripSheetNo: string;
  docketNo: string;
  docketDate: string;
  docketDateLabel: string;
  customerName: string;
  fromLocation: string;
  toLocation: string;
  vehicleNo: string;
  freightAmt: number;
  advanceAmt: number;
  balanceAmt: number;
};

function fmtLabel(d: Date | string | undefined) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function toIso(d: Date | string | undefined) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toISOString().slice(0, 10);
}

function flattenTrip(ts: any): Row[] {
  const dockets = Array.isArray(ts.dockets) ? ts.dockets : [];
  const freight = Number(ts.freight || 0);
  const advance = Number(ts.advanceAmt || 0);
  const balance = Number(ts.balanceAmt || freight - advance);
  if (!dockets.length) {
    return [
      {
        id: String(ts._id || ts.tripSheetNo),
        tripSheetNo: String(ts.tripSheetNo || ""),
        docketNo: "-",
        docketDate: toIso(ts.tripDate),
        docketDateLabel: fmtLabel(ts.tripDate),
        customerName: String(ts.customerName || "").toUpperCase(),
        fromLocation: String(ts.pickupLocation || "").toUpperCase(),
        toLocation: String(ts.deliveryLocation || "").toUpperCase(),
        vehicleNo: String(ts.vehicleNo || "").toUpperCase(),
        freightAmt: freight,
        advanceAmt: advance,
        balanceAmt: balance
      }
    ];
  }
  return dockets.map((d: any, idx: number) => ({
    id: `${ts._id || ts.tripSheetNo}-${idx}`,
    tripSheetNo: String(ts.tripSheetNo || ""),
    docketNo: String(d.docketNo || "-").toUpperCase(),
    docketDate: toIso(d.refDate || ts.tripDate),
    docketDateLabel: fmtLabel(d.refDate || ts.tripDate),
    customerName: String(ts.customerName || d.consignorName || "").toUpperCase(),
    fromLocation: String(ts.pickupLocation || "").toUpperCase(),
    toLocation: String(ts.deliveryLocation || d.deliveryAddress || "").toUpperCase(),
    vehicleNo: String(ts.vehicleNo || "").toUpperCase(),
    freightAmt: freight,
    advanceAmt: advance,
    balanceAmt: balance
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const docketNo = (searchParams.get("docketNo") || "").trim().toUpperCase();

  try {
    await connectToDatabase();
    const list = await TripSheet.find({
      $or: [
        { sheetKind: { $in: ["TRIP", "THC"] } },
        { tripSheetNo: { $regex: /^(TS|THC)/i } }
      ],
      status: { $ne: "CANCELLED" }
    })
      .sort({ createdAt: -1 })
      .limit(200);

    let rows = list.flatMap(flattenTrip);

    if (docketNo) {
      rows = rows.filter((r) => r.docketNo.includes(docketNo) || r.tripSheetNo.includes(docketNo));
    } else if (from || to) {
      rows = rows.filter((r) => {
        if (from && r.docketDate && r.docketDate < from) return false;
        if (to && r.docketDate && r.docketDate > to) return false;
        return true;
      });
    }

    return NextResponse.json({ success: true, data: rows, total: rows.length, source: "db" });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load loading slips", data: [], total: 0 },
      { status: 500 }
    );
  }
}
