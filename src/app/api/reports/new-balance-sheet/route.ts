import { NextRequest, NextResponse } from "next/server";
import { buildFinalAccountsFromLedger, type FinalAccountItem } from "@/lib/booksEngine";

type Line = {
  section: "EQUITY" | "ASSETS";
  heading?: string;
  particulars: string;
  noteNo?: string;
  current: number;
  previous: number;
  isHeading?: boolean;
  isTotal?: boolean;
};

function extractBranch(raw: string) {
  const t = raw.replace(/^-+|-+$/g, "").trim();
  if (!t || /show all/i.test(t) || /^select$/i.test(t)) return "";
  return (t.includes(" - ") ? t.split(" - ").pop()! : t).trim().toUpperCase();
}

function parseDate(value?: string | null) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function roundBy(value: number, roundFigure: string) {
  const v = Number(value) || 0;
  if (/thousand/i.test(roundFigure)) return Number((v / 1000).toFixed(2));
  if (/lakh/i.test(roundFigure)) return Number((v / 100000).toFixed(2));
  if (/crore/i.test(roundFigure)) return Number((v / 10000000).toFixed(2));
  return Number(v.toFixed(2));
}

function mergeTwoPeriods(
  currItems: FinalAccountItem[],
  prevItems: FinalAccountItem[],
  roundFigure: string
) {
  const map = new Map<string, { category: string; name: string; current: number; previous: number }>();

  for (const c of currItems) {
    const key = `${c.code}||${c.name}`;
    map.set(key, { category: c.category, name: c.name, current: c.amount, previous: 0 });
  }
  for (const p of prevItems) {
    const key = `${p.code}||${p.name}`;
    const existing = map.get(key) || { category: p.category, name: p.name, current: 0, previous: 0 };
    existing.previous = p.amount;
    map.set(key, existing);
  }

  return Array.from(map.values()).map((r) => ({
    ...r,
    current: roundBy(r.current, roundFigure),
    previous: roundBy(r.previous, roundFigure)
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"));
  const branch = extractBranch(searchParams.get("branch") || "");
  const roundFigure = (searchParams.get("roundFigure") || "Rs. in Unit (0)").trim();

  const currentTo = to || new Date();
  const prevTo = new Date(currentTo);
  prevTo.setFullYear(prevTo.getFullYear() - 1);

  const prevFrom = from ? new Date(from) : null;
  if (prevFrom) prevFrom.setFullYear(prevFrom.getFullYear() - 1);

  const [currLedger, prevLedger] = await Promise.all([
    buildFinalAccountsFromLedger({
      from: from?.toISOString() || null,
      to: currentTo.toISOString(),
      branch
    }),
    buildFinalAccountsFromLedger({
      from: prevFrom?.toISOString() || null,
      to: prevTo.toISOString(),
      branch
    })
  ]);

  const lines: Line[] = [];
  let noteCounter = 1;

  // EQUITY AND LIABILITIES
  lines.push({ section: "EQUITY", particulars: "EQUITY AND LIABILITIES", current: 0, previous: 0, isHeading: true });

  if (Math.abs(currLedger.netProfit) > 0.005 || Math.abs(prevLedger.netProfit) > 0.005) {
    lines.push({
      section: "EQUITY",
      heading: "Shareholders' Funds",
      particulars: "Shareholders' Funds",
      current: 0,
      previous: 0,
      isHeading: true
    });
    lines.push({
      section: "EQUITY",
      particulars: "RESERVES AND SURPLUS (PROFIT / LOSS)",
      noteNo: String(noteCounter++),
      current: roundBy(currLedger.netProfit, roundFigure),
      previous: roundBy(prevLedger.netProfit, roundFigure)
    });
  }

  const eqItems = mergeTwoPeriods(currLedger.liabilities, prevLedger.liabilities, roundFigure);
  const eqCategories = [...new Set(eqItems.map((i) => i.category))];
  for (const cat of eqCategories) {
    lines.push({ section: "EQUITY", heading: cat, particulars: cat, current: 0, previous: 0, isHeading: true });
    for (const item of eqItems.filter((i) => i.category === cat)) {
      lines.push({
        section: "EQUITY",
        particulars: item.name,
        noteNo: String(noteCounter++),
        current: item.current,
        previous: item.previous
      });
    }
  }

  const eqCurrentTotal = Number(
    lines
      .filter((l) => l.section === "EQUITY" && !l.isHeading && !l.isTotal)
      .reduce((s, l) => s + l.current, 0)
      .toFixed(2)
  );
  const eqPrevTotal = Number(
    lines
      .filter((l) => l.section === "EQUITY" && !l.isHeading && !l.isTotal)
      .reduce((s, l) => s + l.previous, 0)
      .toFixed(2)
  );

  lines.push({
    section: "EQUITY",
    particulars: "Total",
    current: eqCurrentTotal,
    previous: eqPrevTotal,
    isTotal: true
  });

  // ASSETS
  lines.push({ section: "ASSETS", particulars: "ASSETS", current: 0, previous: 0, isHeading: true });

  const assetItems = mergeTwoPeriods(currLedger.assets, prevLedger.assets, roundFigure);
  const assetCategories = [...new Set(assetItems.map((i) => i.category))];
  for (const cat of assetCategories) {
    lines.push({ section: "ASSETS", heading: cat, particulars: cat, current: 0, previous: 0, isHeading: true });
    for (const item of assetItems.filter((i) => i.category === cat)) {
      lines.push({
        section: "ASSETS",
        particulars: item.name,
        noteNo: String(noteCounter++),
        current: item.current,
        previous: item.previous
      });
    }
  }

  const assetCurrentTotal = Number(
    lines
      .filter((l) => l.section === "ASSETS" && !l.isHeading && !l.isTotal)
      .reduce((s, l) => s + l.current, 0)
      .toFixed(2)
  );
  const assetPrevTotal = Number(
    lines
      .filter((l) => l.section === "ASSETS" && !l.isHeading && !l.isTotal)
      .reduce((s, l) => s + l.previous, 0)
      .toFixed(2)
  );

  lines.push({
    section: "ASSETS",
    particulars: "Total",
    current: assetCurrentTotal,
    previous: assetPrevTotal,
    isTotal: true
  });

  const asAtCurrent = currentTo.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
  const asAtPrevious = prevTo.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  return NextResponse.json({
    success: true,
    source: currLedger.source,
    companyName: "Ateka Logistics",
    cinNo: "",
    branchLabel: branch || "All",
    roundFigure,
    asAtCurrent,
    asAtPrevious,
    currencyLabel: /thousand/i.test(roundFigure)
      ? "Rupees in Thousands"
      : /lakh/i.test(roundFigure)
        ? "Rupees in Lakhs"
        : /crore/i.test(roundFigure)
          ? "Rupees in Crores"
          : "Rupees",
    data: lines,
    from: from?.toISOString() || null,
    to: to?.toISOString() || null
  });
}
