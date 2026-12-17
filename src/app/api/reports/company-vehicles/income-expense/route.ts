import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { TripSheet } from "@/models/TripSheet";
import { TripSettlement } from "@/models/TripSettlement";
import { CompanyAdvancePayment } from "@/models/CompanyAdvancePayment";
import { BpclSaleTransaction } from "@/models/BpclSaleTransaction";
import { Consignment } from "@/models/Consignment";

function parseDate(v?: string | null) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIso(d?: Date | string | null) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
}

function extractBranch(raw: string) {
  const t = raw.replace(/^-+|-+$/g, "").trim();
  if (!t || /show all/i.test(t) || /^select$/i.test(t)) return "";
  return (t.includes(" - ") ? t.split(" - ").pop()! : t).trim().toUpperCase();
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") || "trip").trim().toLowerCase();
    const from = parseDate(searchParams.get("from"));
    const to = parseDate(searchParams.get("to"));
    const branch = extractBranch(searchParams.get("branch") || "");
    const vehicleFilter = (searchParams.get("vehicleNo") || "").trim().toUpperCase();

    const end = to ? new Date(to) : null;
    if (end) end.setHours(23, 59, 59, 999);

    await connectToDatabase();
    const dateFilter = (field: string) => {
      if (!from && !end) return {};
      const r: any = {};
      if (from) r.$gte = from;
      if (end) r.$lte = end;
      return { [field]: r };
    };
    const [trips, settlements, advances, bpcls, cns] = await Promise.all([
      TripSheet.find({ status: { $ne: "CANCELLED" }, ...dateFilter("tripDate") })
        .sort({ tripDate: -1 })
        .limit(500)
        .lean(),
      TripSettlement.find({ status: { $ne: "CANCELLED" } }).lean(),
      CompanyAdvancePayment.find({ status: { $ne: "CANCELLED" } }).lean(),
      BpclSaleTransaction.find(dateFilter("transactionDate")).lean(),
      Consignment.find({ status: { $ne: "CANCELLED" }, tripSheetNo: { $exists: true, $ne: "" } })
        .select("tripSheetNo financials")
        .lean()
    ]);

    const settleByTrip = new Map<string, any>();
    for (const s of settlements as any[]) {
      const key = String(s.tripsheetNo || "").toUpperCase();
      if (key) settleByTrip.set(key, s);
    }

    const advByTrip = new Map<string, number>();
    for (const a of advances as any[]) {
      const key = String(a.tripsheetNo || "").toUpperCase();
      if (key) advByTrip.set(key, (advByTrip.get(key) || 0) + Number(a.amount || 0));
    }

    const bpclByTrip = new Map<string, number>();
    for (const b of bpcls as any[]) {
      const key = String(b.tripSheetNo || "").toUpperCase();
      if (key) bpclByTrip.set(key, (bpclByTrip.get(key) || 0) + Number(b.transactionAmount || 0));
    }

    const cnFreightByTrip = new Map<string, number>();
    for (const c of cns as any[]) {
      const key = String(c.tripSheetNo || "").toUpperCase();
      if (key) {
        cnFreightByTrip.set(
          key,
          (cnFreightByTrip.get(key) || 0) + Number(c.financials?.freightAmount || c.financials?.subTotal || 0)
        );
      }
    }

    const tripRows = (trips as any[])
      .filter((t) => {
        const br = String(t.location || t.advancePayableBranch || "ALC1").toUpperCase();
        if (branch && !br.includes(branch)) return false;
        const veh = String(t.vehicleNo || "").toUpperCase();
        if (vehicleFilter && !veh.includes(vehicleFilter)) return false;
        return true;
      })
      .map((t) => {
        const tripNo = String(t.tripSheetNo || "").toUpperCase();
        const s = settleByTrip.get(tripNo);
        const income = Number(
          (s?.grossFreight || 0) > 0
            ? s.grossFreight
            : (t.freight || 0) > 0
              ? t.freight
              : cnFreightByTrip.get(tripNo) || 0
        );

        const settledDiesel = Number(s?.dieselExpense || 0);
        const fuelExpense = settledDiesel > 0 ? settledDiesel : Number(bpclByTrip.get(tripNo) || 0);

        let operatingExpense = 0;
        if (s) {
          operatingExpense =
            Number(s.tollExpense || 0) +
            Number(s.foodingExpense || 0) +
            Number(s.borderNakaCharges || 0) +
            Number(s.loadingExpense || 0) +
            Number(s.unloadingLabor || 0) +
            Number(s.rtoCharges || 0) +
            Number(s.parkingExpense || 0) +
            Number(s.repairMaintenance || 0) +
            Number(s.driverIncentive || 0) +
            Number(s.otherExpense || 0) +
            Number(s.penalty || 0);
          if (operatingExpense === 0 && Number(s.tripExpense || 0) > settledDiesel) {
            operatingExpense = Number(s.tripExpense || 0) - settledDiesel;
          }
        } else {
          operatingExpense = Number(advByTrip.get(tripNo) || t.advanceAmt || 0);
        }

        const totalExpense = Number((fuelExpense + operatingExpense).toFixed(2));
        const netProfit = Number((income - totalExpense).toFixed(2));
        const marginPct = income > 0 ? Number(((netProfit / income) * 100).toFixed(1)) : 0;

        return {
          id: String(t._id || tripNo),
          tripSheetNo: tripNo,
          tripDate: toIso(t.tripDate),
          vehicleNo: String(t.vehicleNo || "-").toUpperCase(),
          driverName: String(t.driverName || s?.driverName || "-"),
          route: String(t.route || `${t.pickupLocation || ""} -> ${t.deliveryLocation || ""}`).trim(),
          branch: String(t.location || t.advancePayableBranch || "ALC1").toUpperCase(),
          status: s ? "SETTLED" : String(t.status || "PREPARED"),
          income: Number(income.toFixed(2)),
          fuelExpense: Number(fuelExpense.toFixed(2)),
          operatingExpense: Number(operatingExpense.toFixed(2)),
          totalExpense,
          netProfit,
          marginPct
        };
      });

    if (mode === "vehicle") {
      const byVeh = new Map<string, any>();
      for (const r of tripRows) {
        const existing = byVeh.get(r.vehicleNo) || {
          id: r.vehicleNo,
          vehicleNo: r.vehicleNo,
          driverName: r.driverName,
          tripsCount: 0,
          income: 0,
          fuelExpense: 0,
          operatingExpense: 0,
          totalExpense: 0,
          netProfit: 0,
          marginPct: 0
        };
        existing.tripsCount += 1;
        existing.income += r.income;
        existing.fuelExpense += r.fuelExpense;
        existing.operatingExpense += r.operatingExpense;
        existing.totalExpense += r.totalExpense;
        byVeh.set(r.vehicleNo, existing);
      }

      const vehRows = Array.from(byVeh.values()).map((v) => {
        const income = Number(v.income.toFixed(2));
        const totalExpense = Number(v.totalExpense.toFixed(2));
        const netProfit = Number((income - totalExpense).toFixed(2));
        return {
          ...v,
          income,
          fuelExpense: Number(v.fuelExpense.toFixed(2)),
          operatingExpense: Number(v.operatingExpense.toFixed(2)),
          totalExpense,
          netProfit,
          marginPct: income > 0 ? Number(((netProfit / income) * 100).toFixed(1)) : 0
        };
      });

      vehRows.sort((a, b) => b.netProfit - a.netProfit);

      const totalIncome = vehRows.reduce((s, r) => s + r.income, 0);
      const totalExpense = vehRows.reduce((s, r) => s + r.totalExpense, 0);

      return NextResponse.json({
        success: true,
        mode: "vehicle",
        source: "db",
        count: vehRows.length,
        data: vehRows,
        summary: {
          totalIncome: Number(totalIncome.toFixed(2)),
          totalExpense: Number(totalExpense.toFixed(2)),
          netProfit: Number((totalIncome - totalExpense).toFixed(2))
        }
      });
    }

    const totalIncome = tripRows.reduce((s, r) => s + r.income, 0);
    const totalExpense = tripRows.reduce((s, r) => s + r.totalExpense, 0);

    return NextResponse.json({
      success: true,
      mode: "trip",
      source: "db",
      count: tripRows.length,
      data: tripRows,
      summary: {
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpense: Number(totalExpense.toFixed(2)),
        netProfit: Number((totalIncome - totalExpense).toFixed(2))
      }
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to load vehicle income/expense report" },
      { status: 500 }
    );
  }
}
