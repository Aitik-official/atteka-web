import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Consignment } from "@/models/Consignment";
import { Vendor } from "@/models/Vendor";

type CnRow = {
  id: string;
  cnNo: string;
  cnDate: string;
  cnDateLabel: string;
  payBasis: string;
  consignorName: string;
  consignorAddress: string;
  phoneNo: string;
  destination: string;
  pkgs: number;
  totalWt: number;
};

function fmtCnDate(d: Date | string | undefined) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function toIso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function mapCn(doc: any): CnRow {
  const raw = doc.bookingDate || doc.createdAt || new Date();
  return {
    id: String(doc._id || doc.docketNo),
    cnNo: String(doc.docketNo || "").toUpperCase(),
    cnDate: toIso(new Date(raw)),
    cnDateLabel: fmtCnDate(raw),
    payBasis: String(doc.paymentBasis || "TBB").replace("TO_PAY", "ToPay"),
    consignorName: String(doc.consignor?.name || doc.billingParty || "").toUpperCase(),
    consignorAddress: String(doc.consignor?.address || ""),
    phoneNo: String(doc.consignor?.phone || ""),
    destination: String(doc.toLocation || "").toUpperCase(),
    pkgs: Number(doc.packageDetails?.packagesCount || 1),
    totalWt: Number(doc.packageDetails?.actualWeight || doc.packageDetails?.chargedWeight || 0)
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  if (searchParams.get("vendors") === "1") {
    try {
      await connectToDatabase();
      const docs = await Vendor.find({ isActive: { $ne: false } }).sort({ name: 1 }).limit(200);
      return NextResponse.json({
        success: true,
        source: "db",
        data: docs.map((v: any) => {
          const code = String(v.vendorCode || v.code || "");
          const name = String(v.name || "");
          return { code, name, label: `${code}: ${name} - ${code}` };
        })
      });
    } catch (error: any) {
      return NextResponse.json({ error: error?.message || "Failed to load vendors", data: [] }, { status: 500 });
    }
  }

  const mode = (searchParams.get("mode") || "date").toLowerCase();
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const docketNos = (searchParams.get("docketNos") || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const vendor = (searchParams.get("vendor") || "").trim().toLowerCase();

  try {
    await connectToDatabase();
    const query: any = { status: { $nin: ["CANCELLED", "BILLED"] } };

    if (mode === "docket" && docketNos.length) {
      query.docketNo = { $in: docketNos };
    } else if (from || to) {
      query.bookingDate = {};
      if (from) query.bookingDate.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) query.bookingDate.$lte = new Date(`${to}T23:59:59.999Z`);
    }

    const docs = await Consignment.find(query).sort({ bookingDate: -1 }).limit(200);
    let rows = docs.map(mapCn);

    if (vendor) {
      rows = rows.filter((r) => r.consignorName.toLowerCase().includes(vendor));
    }

    return NextResponse.json({ success: true, data: rows, total: rows.length, source: "db" });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load CNs", data: [], total: 0, source: "db" },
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
    const { createPickupPdc } = await import("@/lib/operationsPdcEngine");
    const result = await createPickupPdc({
      selectedCnNos: Array.isArray(body.selectedCnNos) ? body.selectedCnNos : [],
      vendor: String(body.vendor || ""),
      vehicleNo: body.vehicleNo,
      manualPdcNo: body.manualPdcNo,
      pdcDate: body.pdcDate,
      pickup: body.pickup,
      drop: body.drop,
      distanceTraveled: Number(body.distanceTraveled || 0),
      contractAmount: Number(body.contractAmount || 0),
      remark: body.remark,
      financialAt: body.financialAt,
      financialType: body.financialType
    });

    return NextResponse.json({
      success: true,
      message: result.message,
      data: result,
      source: "db"
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to prepare Pickup PDC" },
      { status: Number(error?.status) || 500 }
    );
  }
}
