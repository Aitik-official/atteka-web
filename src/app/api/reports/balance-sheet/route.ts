import { NextRequest, NextResponse } from "next/server";
import { buildFinalAccountsFromLedger } from "@/lib/booksEngine";

type BsLine = {
  section: "SOURCE" | "APPLICATION";
  category: string;
  code: string;
  name: string;
  amount: number;
};

function parseDate(value?: string | null) {
  if (!value) return null;
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(value))) {
    const [dd, mm, yyyy] = String(value).split("/").map(Number);
    const d = new Date(yyyy, mm - 1, dd);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function extractBranch(raw: string) {
  const t = raw.replace(/^-+|-+$/g, "").trim();
  if (!t || /show all/i.test(t) || /^select$/i.test(t)) return "";
  return (t.includes(" - ") ? t.split(" - ").pop()! : t).trim().toUpperCase();
}

type Row = {
  groupName: string;
  subGroupName: string;
  amount: number | null;
  totalAmount: number | null;
  isSectionHeader?: boolean;
  isCategoryTotal?: boolean;
  isGrandTotal?: boolean;
  hrefCode?: string;
};

function buildSection(sectionLabel: string, lines: BsLine[], rows: Row[]): number {
  rows.push({
    groupName: sectionLabel,
    subGroupName: "",
    amount: null,
    totalAmount: null,
    isSectionHeader: true
  });

  const categories = [...new Set(lines.map((l) => l.category))];
  let sectionTotal = 0;

  for (const cat of categories) {
    const catLines = lines.filter((l) => l.category === cat);
    let catTotal = 0;
    for (const l of catLines) {
      catTotal += l.amount;
      sectionTotal += l.amount;
      rows.push({
        groupName: "",
        subGroupName: l.name,
        amount: Number(l.amount.toFixed(2)),
        totalAmount: null,
        hrefCode: l.code
      });
    }
    rows.push({
      groupName: `Total ${cat}`,
      subGroupName: "",
      amount: null,
      totalAmount: Number(catTotal.toFixed(2)),
      isCategoryTotal: true
    });
  }

  rows.push({
    groupName: "Total",
    subGroupName: "",
    amount: null,
    totalAmount: Number(sectionTotal.toFixed(2)),
    isGrandTotal: true
  });

  return sectionTotal;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  const branch = extractBranch(searchParams.get("branch") || "");

  // Balance Sheet is cumulative as of `to` (if `from` is omitted, reads all history up to `to`)
  const ledger = await buildFinalAccountsFromLedger({
    from: from?.toISOString() || null,
    to: to?.toISOString() || null,
    branch
  });

  const sourceLines: BsLine[] = ledger.liabilities.map((l) => ({
    section: "SOURCE",
    category: l.category,
    code: l.code,
    name: l.name,
    amount: l.amount
  }));

  if (Math.abs(ledger.netProfit) > 0.005) {
    sourceLines.push({
      section: "SOURCE",
      category: "RESERVES & SURPLUS",
      code: "NETPROFIT",
      name: ledger.netProfit >= 0 ? "CURRENT PERIOD PROFIT" : "CURRENT PERIOD LOSS",
      amount: ledger.netProfit
    });
  }

  const applicationLines: BsLine[] = ledger.assets.map((l) => ({
    section: "APPLICATION",
    category: l.category,
    code: l.code,
    name: l.name,
    amount: l.amount
  }));

  const rows: Row[] = [];
  const sourceTotal = buildSection("SOURCE OF FUNDS", sourceLines, rows);
  const applicationTotal = buildSection("APPLICATION OF FUNDS", applicationLines, rows);

  return NextResponse.json({
    success: true,
    count: rows.length,
    data: rows,
    source: ledger.source,
    totals: {
      sourceOfFunds: Number(sourceTotal.toFixed(2)),
      applicationOfFunds: Number(applicationTotal.toFixed(2))
    },
    filters: {
      from: from?.toISOString() || null,
      to: to?.toISOString() || null,
      branch: branch || "--Show All--"
    }
  });
}
