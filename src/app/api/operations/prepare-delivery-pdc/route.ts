import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Consignment } from "@/models/Consignment";

type Row = {
  id: string;
  docketNo: string;
  docketDate: string;
  docketDateLabel: string;
  bookingBranch: string;
  consigneeName: string;
  pkgsTotal: number;
  weightTotal: number;
  vehicleNo: string;
  ewayBillNo: string;
};

function toIso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function fmtDate(d: Date | string | undefined) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB");
}

function mapDoc(doc: any): Row {
  const raw = doc.bookingDate || doc.createdAt || new Date();
  return {
    id: String(doc._id || doc.docketNo),
    docketNo: String(doc.docketNo || "").toUpperCase(),
    docketDate: toIso(new Date(raw)),
    docketDateLabel: fmtDate(raw),
    bookingBranch: String(doc.bookingBranch || "ALC1").toUpperCase(),
    consigneeName: String(doc.consignee?.name || doc.billingParty || "").toUpperCase(),
    pkgsTotal: Number(doc.packageDetails?.packagesCount || 1),
    weightTotal: Number(doc.packageDetails?.actualWeight || doc.packageDetails?.chargedWeight || 0),
    vehicleNo: String(doc.vehicleNo || "-"),
    ewayBillNo: String(doc.ewayBillNo || "-")
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const docketNos = (searchParams.get("docketNos") || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  try {
    await connectToDatabase();
    const query: any = { status: { $nin: ["CANCELLED"] } };

    if (docketNos.length) {
      query.docketNo = { $in: docketNos };
    } else if (from || to) {
      query.bookingDate = {};
      if (from) query.bookingDate.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) query.bookingDate.$lte = new Date(`${to}T23:59:59.999Z`);
    }

    const docs = await Consignment.find(query).sort({ bookingDate: -1 }).limit(300);
    const rows = docs.map(mapDoc);

    return NextResponse.json({ success: true, data: rows, total: rows.length, source: "db" });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load dockets", data: [], total: 0, source: "db" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { RBAC, requireApiSession } = await import("@/lib/rbac");
    const gate = await requireApiSession(req, RBAC.opsWrite);
    if ("error" in gate) return gate.error;

    const body = await req.json();
    const { createDeliveryPdc } = await import("@/lib/operationsPdcEngine");
    const result = await createDeliveryPdc({
      selected: Array.isArray(body.selected) ? body.selected : [],
      vendor: body.vendor,
      vehicleNo: body.vehicleNo,
      manualPdcNo: body.manualPdcNo,
      pdcDate: body.pdcDate,
      pdcTime: body.pdcTime,
      deliveryBy: body.deliveryBy,
      deliveryLocation: body.deliveryLocation,
      remark: body.remark
    });

    return NextResponse.json({
      success: true,
      message: result.message,
      data: result,
      source: "db"
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to prepare Delivery PDC" },
      { status: Number(error?.status) || 500 }
    );
  }
}
