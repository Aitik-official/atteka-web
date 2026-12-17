"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FileSpreadsheet, Printer, RefreshCw, Search, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toastBus";
import { printScoped } from "@/lib/printEngine";
import { exportToCsv } from "@/lib/exportCsv";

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

function fyDefaults() {
  const y = new Date().getFullYear();
  const month = new Date().getMonth();
  const fyStart = month >= 3 ? y : y - 1;
  return { from: `${fyStart}-04-01`, to: `${fyStart + 1}-03-31` };
}

function fmt(n: number) {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function TdsReportPage() {
  const router = useRouter();
  const defaults = useMemo(() => fyDefaults(), []);
  const [step, setStep] = useState<"filter" | "report">("filter");
  const [branch, setBranch] = useState("--Show All--");
  const [category, setCategory] = useState<"ALL" | "RECEIVABLE" | "PAYABLE">("ALL");
  const [fromDate, setFromDate] = useState(defaults.from);
  const [toDate, setToDate] = useState(defaults.to);
  const [search, setSearch] = useState("");
  const [branches, setBranches] = useState<{ code: string; label: string }[]>([]);
  const [rows, setRows] = useState<TdsRow[]>([]);
  const [summary, setSummary] = useState({ receivableTotal: 0, payableTotal: 0, netTds: 0 });
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState("100%");
  const [findText, setFindText] = useState("");

  useEffect(() => {
    fetch("/api/branches")
      .then((r) => r.json())
      .then((b) => {
        if (!b.success) return;
        const list = (b.data || [])
          .map((x: any) => {
            const code = String(x.branchCode || x.code || "").trim().toUpperCase();
            const name = String(x.branchName || x.name || code).trim();
            return code ? { code, label: `${name} - ${code}` } : null;
          })
          .filter(Boolean) as { code: string; label: string }[];
        setBranches(list);
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = findText.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.category, r.sourceType, r.docNumber, r.branch, r.partyCode, r.partyName, r.panNo]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [rows, findText]);

  const zoomScale = Number(String(zoom).replace("%", "")) / 100 || 1;

  const exportCsv = (list: TdsRow[] = filtered) => {
    if (!list.length) {
      toast.warning("No TDS rows to export");
      return;
    }
    exportToCsv(
      `TDS_Report_${fromDate}_to_${toDate}.csv`,
      [
        "Category",
        "Source Type",
        "Document No",
        "Date",
        "Branch",
        "Party Code",
        "Party Name",
        "PAN",
        "Gross Amount",
        "TDS Amount",
        "Net Amount",
        "Remarks"
      ],
      list.map((r) => [
        r.category,
        r.sourceType,
        r.docNumber,
        r.docDate,
        r.branch,
        r.partyCode,
        r.partyName,
        r.panNo,
        r.grossAmount,
        r.tdsAmount,
        r.netAmount,
        r.remarks
      ])
    );
    toast.success("Excel / CSV exported");
  };

  const loadReport = async (alsoExport = false) => {
    setLoading(true);
    try {
      const br = branch.includes(" - ") ? branch.split(" - ").pop()!.trim() : branch;
      const params = new URLSearchParams({
        from: fromDate,
        to: toDate,
        branch: br === "--Show All--" ? "" : br,
        category,
        q: search.trim()
      });
      const res = await fetch(`/api/reports/tds?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load TDS Report");
        return;
      }
      const list = (data.data || []) as TdsRow[];
      setRows(list);
      setSummary(data.summary || { receivableTotal: 0, payableTotal: 0, netTds: 0 });
      setFindText("");
      setStep("report");
      if (alsoExport) exportCsv(list);
    } catch {
      toast.error("Failed to load TDS Report");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {step === "filter" && (
        <div className="space-y-4 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard/reports/accounts")}
              className="w-8 h-8 rounded-full border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-50"
              title="Back to Accounts Reports"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">TDS Deduction &amp; Receivable Report</h1>
              <p className="text-xs text-slate-500">
                Step 1: Choose Branch, TDS Category, and Date Range
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="bg-[#0171d3] text-white text-sm font-semibold px-3 py-2">
              Select Branch &amp; TDS Category
            </div>
            <div className="px-4 py-3 border-b border-slate-200 text-[12px] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Branch :</label>
                <select
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="w-full h-8 px-2 border border-slate-300 rounded-sm bg-white"
                >
                  <option value="--Show All--">--Show All--</option>
                  {branches.map((b) => (
                    <option key={b.code} value={b.label}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">TDS Category :</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full h-8 px-2 border border-slate-300 rounded-sm bg-white"
                >
                  <option value="ALL">All (Receivable &amp; Payable)</option>
                  <option value="RECEIVABLE">Customer TDS Receivable (MR)</option>
                  <option value="PAYABLE">Vendor TDS Payable (Vouchers)</option>
                </select>
              </div>
            </div>

            <div className="bg-[#0171d3] text-white text-sm font-semibold px-3 py-2">
              Select Transaction Date Range &amp; Search
            </div>
            <div className="px-4 py-3 border-b border-slate-200 text-[12px] flex flex-wrap items-center gap-3">
              <span className="text-slate-700 font-semibold w-[90px]">Date Range</span>
              <span className="text-slate-600">From</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 px-2 border border-slate-300 rounded-sm text-sm w-[150px]"
              />
              <span className="text-slate-600 ml-2">To</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 px-2 border border-slate-300 rounded-sm text-sm w-[150px]"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Doc / Party / PAN (optional)"
                className="h-8 px-2.5 border border-slate-300 rounded-sm flex-1 min-w-[180px]"
              />
            </div>

            <div className="flex items-center justify-center gap-3 py-4 bg-slate-50/40">
              <button
                type="button"
                title="Export Excel / CSV"
                disabled={loading}
                onClick={() => void loadReport(true)}
                className="h-9 px-4 rounded-sm border border-[#7eb6e8] bg-white text-[#0171d3] font-semibold text-xs hover:bg-[#e8f1fb] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <FileSpreadsheet className="w-4 h-4" /> Excel / CSV
              </button>
              <button
                type="button"
                title="Show TDS Report Table"
                disabled={loading}
                onClick={() => void loadReport(false)}
                className="h-9 px-5 rounded-sm bg-[#0171d3] text-white font-semibold text-xs shadow-sm hover:bg-[#015fae] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Table2 className="w-4 h-4" /> {loading ? "Loading..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === "report" && (
        <div data-print-root className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep("filter")}
                className="h-8 w-8 border border-slate-300 rounded bg-white inline-flex items-center justify-center hover:bg-slate-50"
                title="Back to Filter"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-base font-bold text-slate-900">TDS Deduction &amp; Receivable Register</h1>
                <p className="text-[11px] text-slate-500">
                  {branch} · {category} · {fromDate} to {toDate}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Customer TDS Receivable (MR)</p>
              <p className="text-lg font-bold font-mono text-emerald-700 mt-1">₹ {fmt(summary.receivableTotal)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Vendor TDS Payable (Vouchers)</p>
              <p className="text-lg font-bold font-mono text-amber-700 mt-1">₹ {fmt(summary.payableTotal)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Net Payable / (Receivable)</p>
              <p className="text-lg font-bold font-mono text-slate-900 mt-1">₹ {fmt(summary.netTds)}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50 text-[11px] print:hidden">
              <span className="font-semibold text-slate-700">{filtered.length} TDS record(s)</span>
              <select
                value={zoom}
                onChange={(e) => setZoom(e.target.value)}
                className="h-7 px-1 border border-slate-300 rounded bg-white"
              >
                {["75%", "100%", "125%", "150%"].map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1 ml-auto">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1.5" />
                  <input
                    value={findText}
                    onChange={(e) => setFindText(e.target.value)}
                    placeholder="Find in sheet"
                    className="h-7 pl-7 pr-2 border border-slate-300 rounded w-[150px]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadReport(false)}
                  className="h-7 w-7 border border-slate-300 rounded bg-white inline-flex items-center justify-center"
                  title="Refresh"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => printScoped({ title: "TDS Deduction & Receivable Report" })}
                  className="h-7 w-7 border border-slate-300 rounded bg-white inline-flex items-center justify-center"
                  title="Print"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-600" />
                </button>
                <button
                  type="button"
                  onClick={() => exportCsv()}
                  className="h-7 w-7 border border-slate-300 rounded bg-white inline-flex items-center justify-center"
                  title="Excel / CSV"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto" style={{ zoom: zoomScale } as React.CSSProperties}>
              <table className="w-full border-collapse text-[11px] min-w-[920px]">
                <thead>
                  <tr className="bg-[#0171d3] text-white">
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Category</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Source</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Doc No</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Date</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Branch</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Party</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">PAN</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Gross (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">TDS (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Net (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-slate-500">
                        No TDS transactions found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.id} className="odd:bg-white even:bg-slate-50">
                        <td className="border border-slate-200 px-2.5 py-1.5 font-semibold">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] ${
                              r.category === "RECEIVABLE"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {r.category}
                          </span>
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.sourceType}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold text-blue-700">
                          {r.docNumber}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.docDate}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.branch}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">
                          {r.partyCode ? `${r.partyCode} : ${r.partyName}` : r.partyName}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.panNo}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {fmt(r.grossAmount)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-bold text-slate-900">
                          {fmt(r.tdsAmount)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {fmt(r.netAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
