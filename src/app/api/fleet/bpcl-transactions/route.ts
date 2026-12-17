import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { BpclSaleTransaction } from "@/models/BpclSaleTransaction";

function parseDate(value?: string | null) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const vehicleNo = (searchParams.get("vehicleNo") || "").trim().toUpperCase();
  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  const useVehicleOnly = searchParams.get("mode") === "vehicle";

  try {
    await connectToDatabase();

    const query: any = {};
    if (useVehicleOnly && vehicleNo) {
      query.vehicleNo = vehicleNo;
    } else {
      if (vehicleNo) query.vehicleNo = vehicleNo;
      if (from || to) {
        query.transactionDate = {};
        if (from) query.transactionDate.$gte = from;
        if (to) {
          const end = new Date(to);
          end.setHours(23, 59, 59, 999);
          query.transactionDate.$lte = end;
        }
      }
    }

    const data = await BpclSaleTransaction.find(query).sort({ transactionDate: -1 });
    const totals = data.reduce(
      (acc, row) => {
        acc.productQty += Number(row.productQty) || 0;
        acc.transactionAmount += Number(row.transactionAmount) || 0;
        return acc;
      },
      { productQty: 0, transactionAmount: 0 }
    );

    return NextResponse.json({
      success: true,
      count: data.length,
      data,
      totals,
      source: "mongodb"
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to load BPCL transactions" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const vehicleNo = String(body.vehicleNo || "").trim().toUpperCase();
    const transactionId =
      String(body.transactionId || "").trim() || `BPCL-TXN-${Date.now().toString().slice(-8)}`;
    const productQty = Number(body.productQty) || 0;
    const rate = Number(body.rate) || 0;
    const transactionAmount =
      body.transactionAmount !== undefined ? Number(body.transactionAmount) : productQty * rate;

    if (!vehicleNo) {
      return NextResponse.json({ error: "Vehicle No is required" }, { status: 400 });
    }

    const record: any = {
      vehicleNo,
      cardNumber: String(body.cardNumber || "").trim(),
      roName: String(body.roName || "").trim(),
      roLocation: String(body.roLocation || "").trim(),
      roContactNo: String(body.roContactNo || "").trim(),
      transactionId,
      transactionDate: body.transactionDate ? new Date(body.transactionDate) : new Date(),
      transactionStatus: String(body.transactionStatus || "SUCCESS").trim(),
      productName: String(body.productName || "HSD / DIESEL").trim(),
      productQty,
      rate,
      transactionAmount,
      cmsOpeningBal: Number(body.cmsOpeningBal) || 0,
      cmsClosingBal: Number(body.cmsClosingBal) || 0,
      walletBalance: Number(body.walletBalance) || 0,
      tripSheetNo: String(body.tripSheetNo || "").trim().toUpperCase(),
      tripSheetDate: body.tripSheetDate ? new Date(body.tripSheetDate) : undefined,
      voucherNo: String(body.voucherNo || "").trim().toUpperCase(),
      voucherDate: body.voucherDate ? new Date(body.voucherDate) : undefined
    };

    await connectToDatabase();
    const saved = await BpclSaleTransaction.create(record);
    return NextResponse.json(
      { success: true, message: "BPCL transaction saved", data: saved, source: "mongodb" },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Transaction Id already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message || "Failed to save BPCL transaction" }, { status: 500 });
  }
}
