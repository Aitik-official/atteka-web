import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { MoneyReceipt } from "@/models/MoneyReceipt";
import { FinanceVoucher } from "@/models/FinanceVoucher";

type TdsRow = {
  id: string;
  category: "RECEIVABLE" | "PAYABLE";
  sourceType: string;
  docNumber: string;
  docDate: string;
  branch: string;
  partyCode: string;
  partyName: string;
  panNo: string;
  grossAmount: number;
  tdsAmount: number;
  netAmount: number;
  remarks: string;
};

function parseDate(v?: string | null) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function extractBranch(raw: string) {
  const t = raw.replace(/^-+|-+$/g, "").trim();
  if (!t || /show all/i.test(t) || /^select$/i.test(t)) return "";
  return (t.includes(" - ") ? t.split(" - ").pop()! : t).trim().toUpperCase();
}

function toIso(d?: Date | string | null) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const from = parseDate(searchParams.get("from"));
    const to = parseDate(searchParams.get("to"));
    const branch = extractBranch(searchParams.get("branch") || "");
    const category = (searchParams.get("category") || "ALL").trim().toUpperCase();
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const rows: TdsRow[] = [];
    const end = to ? new Date(to) : null;
    if (end) end.setHours(23, 59, 59, 999);

    await connectToDatabase();

    if (category === "ALL" || category === "RECEIVABLE") {
      const mrQ: any = { tdsDeducted: { $gt: 0 } };
      if (from || end) {
        mrQ.mrDate = {};
        if (from) mrQ.mrDate.$gte = from;
        if (end) mrQ.mrDate.$lte = end;
      }
      const mrs = await MoneyReceipt.find(mrQ).sort({ mrDate: -1 }).limit(500).lean();
      for (const m of mrs as any[]) {
        const br = String(m.meta?.branch || "ALC1").toUpperCase();
        if (branch && br !== branch) continue;
        const tds = Number(m.tdsDeducted || 0);
        const net = Number(m.totalReceived || 0);
        rows.push({
          id: String(m._id || m.mrNumber),
          category: "RECEIVABLE",
          sourceType: "Money Receipt",
          docNumber: String(m.mrNumber || ""),
          docDate: toIso(m.mrDate),
          branch: br,
          partyCode: String(m.customerCode || ""),
          partyName: String(m.customerName || ""),
          panNo: String(m.meta?.panNo || "-"),
          grossAmount: Number((net + tds).toFixed(2)),
          tdsAmount: Number(tds.toFixed(2)),
          netAmount: Number(net.toFixed(2)),
          remarks: String(m.remarks || "")
        });
      }
    }

    if (category === "ALL" || category === "PAYABLE") {
      const vQ: any = { tdsAmount: { $gt: 0 }, status: { $ne: "Cancelled" } };
      if (from || end) {
        vQ.voucherDate = {};
        if (from) vQ.voucherDate.$gte = from;
        if (end) vQ.voucherDate.$lte = end;
      }
      if (branch) vQ.branch = new RegExp(`^${branch}$`, "i");
      const vchs = await FinanceVoucher.find(vQ).sort({ voucherDate: -1 }).limit(500).lean();
      for (const v of vchs as any[]) {
        const tds = Number(v.tdsAmount || 0);
        const gross = Number(v.amount || v.taxableAmount || 0);
        const net = Number(v.netPayable ?? Math.max(0, gross - tds));
        rows.push({
          id: String(v._id || v.voucherNumber),
          category: "PAYABLE",
          sourceType: String(v.voucherType || v.voucherKind || "Voucher"),
          docNumber: String(v.voucherNumber || ""),
          docDate: toIso(v.voucherDate),
          branch: String(v.branch || "ALC1").toUpperCase(),
          partyCode: String(v.partyCode || ""),
          partyName: String(v.party || v.payTo || ""),
          panNo: String(v.panNo || "-"),
          grossAmount: Number(gross.toFixed(2)),
          tdsAmount: Number(tds.toFixed(2)),
          netAmount: Number(net.toFixed(2)),
          remarks: String(v.narration || "")
        });
      }
    }

    const filtered = q
      ? rows.filter((r) =>
          [r.docNumber, r.partyCode, r.partyName, r.panNo, r.sourceType]
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
      : rows;

    filtered.sort((a, b) => b.docDate.localeCompare(a.docDate));

    const receivableTotal = filtered
      .filter((r) => r.category === "RECEIVABLE")
      .reduce((s, r) => s + r.tdsAmount, 0);
    const payableTotal = filtered
      .filter((r) => r.category === "PAYABLE")
      .reduce((s, r) => s + r.tdsAmount, 0);

    return NextResponse.json({
      success: true,
      count: filtered.length,
      data: filtered,
      source: "db",
      summary: {
        receivableTotal: Number(receivableTotal.toFixed(2)),
        payableTotal: Number(payableTotal.toFixed(2)),
        netTds: Number((payableTotal - receivableTotal).toFixed(2))
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load TDS report" }, { status: 500 });
  }
}
