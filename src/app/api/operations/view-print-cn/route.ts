import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Consignment } from "@/models/Consignment";

type Row = {
  id: string;
  cnNo: string;
  origin: string;
  destination: string;
  totalPackages: number;
  mfNo: string;
  pdcNo: string;
  bookingDate: string;
};

function toIsoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function mapDoc(doc: any): Row {
  const hash = String(doc.docketNo || "")
    .split("")
    .reduce((s: number, ch: string) => s + ch.charCodeAt(0), 0);
  const trip = String(doc.tripSheetNo || "").toUpperCase();
  return {
    id: String(doc._id || doc.docketNo),
    cnNo: String(doc.docketNo || "").toUpperCase(),
    origin: String(doc.fromLocation || "").toUpperCase(),
    destination: String(doc.toLocation || "").toUpperCase(),
    totalPackages: Number(doc.packageDetails?.packagesCount || 1),
    mfNo: trip || `MF${String(1000 + (hash % 9000))}`,
    pdcNo: trip ? `PDC${trip.slice(-6)}` : `PDC${String(2000 + (hash % 8000))}`,
    bookingDate: toIsoDate(new Date(doc.bookingDate || doc.createdAt || Date.now()))
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const cnNo = (searchParams.get("cnNo") || "").trim().toUpperCase();

  try {
    await connectToDatabase();
    const query: any = {};

    if (cnNo) {
      query.docketNo = { $regex: cnNo, $options: "i" };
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
      { error: error?.message || "Failed to load CNs", data: [], total: 0, source: "db" },
      { status: 500 }
    );
  }
}
