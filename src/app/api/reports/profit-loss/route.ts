import { NextRequest, NextResponse } from "next/server";
import { buildFinalAccountsFromLedger } from "@/lib/booksEngine";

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
  isCategoryHeader?: boolean;
  isSubTotal?: boolean;
  isSectionTotal?: boolean;
  isProfit?: boolean;
  hrefCode?: string;
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  const branch = extractBranch(searchParams.get("branch") || "");

  const ledger = await buildFinalAccountsFromLedger({
    from: from?.toISOString() || null,
    to: to?.toISOString() || null,
    branch
  });

  const rows: Row[] = [];
  const incomeLines = ledger.income;
  const expenseLines = ledger.expense;

  // INCOME section
  rows.push({
    groupName: "INCOME",
    subGroupName: "",
    amount: null,
    totalAmount: null,
    isCategoryHeader: true
  });

  let incomeTotal = 0;
  for (const l of incomeLines) {
    incomeTotal += l.amount;
    rows.push({
      groupName: "",
      subGroupName: `${l.name}~${l.code}`,
      amount: Number(l.amount.toFixed(2)),
      totalAmount: null,
      hrefCode: l.code
    });
  }
  rows.push({
    groupName: "",
    subGroupName: "Total INCOME",
    amount: null,
    totalAmount: Number(incomeTotal.toFixed(2)),
    isSubTotal: true
  });
  rows.push({
    groupName: "",
    subGroupName: "Total",
    amount: null,
    totalAmount: Number(incomeTotal.toFixed(2)),
    isSectionTotal: true
  });

  // EXPENSE section
  rows.push({
    groupName: "EXPENSE",
    subGroupName: "",
    amount: null,
    totalAmount: null,
    isCategoryHeader: true
  });

  const expenseCategories = [...new Set(expenseLines.map((l) => l.category))];
  let expenseGrand = 0;

  for (const cat of expenseCategories) {
    const catLines = expenseLines.filter((l) => l.category === cat);
    let catTotal = 0;
    rows.push({
      groupName: "",
      subGroupName: cat,
      amount: null,
      totalAmount: null,
      isCategoryHeader: true
    });
    for (const l of catLines) {
      catTotal += l.amount;
      expenseGrand += l.amount;
      rows.push({
        groupName: "",
        subGroupName: `${l.name}~${l.code}`,
        amount: Number(l.amount.toFixed(2)),
        totalAmount: null,
        hrefCode: l.code
      });
    }
    rows.push({
      groupName: "",
      subGroupName: `Total ${cat}`,
      amount: null,
      totalAmount: Number(catTotal.toFixed(2)),
      isSubTotal: true
    });
  }

  rows.push({
    groupName: "",
    subGroupName: "Total",
    amount: null,
    totalAmount: Number(expenseGrand.toFixed(2)),
    isSectionTotal: true
  });

  const profit = Number((incomeTotal - expenseGrand).toFixed(2));
  rows.push({
    groupName: "PROFIT/(LOSS) BEFORE TAXATION",
    subGroupName: "",
    amount: null,
    totalAmount: profit,
    isProfit: true
  });

  return NextResponse.json({
    success: true,
    count: rows.length,
    data: rows,
    source: ledger.source,
    totals: {
      income: Number(incomeTotal.toFixed(2)),
      expense: Number(expenseGrand.toFixed(2)),
      profitBeforeTax: profit
    },
    filters: {
      from: from?.toISOString() || null,
      to: to?.toISOString() || null,
      branch: branch || "--Show All--"
    }
  });
}
