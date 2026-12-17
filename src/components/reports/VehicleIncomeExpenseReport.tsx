"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FileSpreadsheet, Printer, RefreshCw, Search, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toastBus";
import { printScoped } from "@/lib/printEngine";
import { exportToCsv } from "@/lib/exportCsv";

type Props = {
  mode: "trip" | "vehicle";
  title: string;
  subtitle: string;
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

export function VehicleIncomeExpenseReport({ mode, title, subtitle }: Props) {
  const router = useRouter();
  const defaults = useMemo(() => fyDefaults(), []);
  const [step, setStep] = useState<"filter" | "report">("filter");
  const [branch, setBranch] = useState("--Show All--");
  const [vehicleNo, setVehicleNo] = useState("");
  const [fromDate, setFromDate] = useState(defaults.from);
  const [toDate, setToDate] = useState(defaults.to);
  const [branches, setBranches] = useState<{ code: string; label: string }[]>([]);
  const [vehicles, setVehicles] = useState<string[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState({ totalIncome: 0, totalExpense: 0, netProfit: 0 });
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

    fetch("/api/vehicles")
      .then((r) => r.json())
      .then((v) => {
        if (!v.success) return;
        const list = Array.from(
          new Set(
            (v.data || [])
              .map((x: any) => String(x.vehicleNumber || x.vehicleNo || "").trim().toUpperCase())
              .filter(Boolean)
          )
        ) as string[];
        setVehicles(list);
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = findText.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.tripSheetNo, r.vehicleNo, r.driverName, r.route, r.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [rows, findText]);

  const zoomScale = Number(String(zoom).replace("%", "")) / 100 || 1;

  const exportCsv = (list: any[] = filtered) => {
    if (!list.length) {
      toast.warning("No rows to export");
      return;
    }
    if (mode === "vehicle") {
      exportToCsv(
        `Vehicle_Income_Expense_${fromDate}_to_${toDate}.csv`,
        ["Vehicle No", "Trips", "Income", "Fuel Expense", "Operating Expense", "Total Expense", "Net Profit", "Margin %"],
        list.map((r) => [
          r.vehicleNo,
          r.tripsCount,
          r.income,
          r.fuelExpense,
          r.operatingExpense,
          r.totalExpense,
          r.netProfit,
          r.marginPct
        ])
      );
    } else {
      exportToCsv(
        `Trip_Income_Expense_${fromDate}_to_${toDate}.csv`,
        ["TripSheet No", "Date", "Vehicle No", "Driver", "Route", "Status", "Income", "Fuel Expense", "Operating Expense", "Total Expense", "Net Profit", "Margin %"],
        list.map((r) => [
          r.tripSheetNo,
          r.tripDate,
          r.vehicleNo,
          r.driverName,
          r.route,
          r.status,
          r.income,
          r.fuelExpense,
          r.operatingExpense,
          r.totalExpense,
          r.netProfit,
          r.marginPct
        ])
      );
    }
    toast.success("Excel / CSV exported");
  };

  const loadReport = async (alsoExport = false) => {
    setLoading(true);
    try {
      const br = branch.includes(" - ") ? branch.split(" - ").pop()!.trim() : branch;
      const params = new URLSearchParams({
        mode,
        from: fromDate,
        to: toDate,
        branch: br === "--Show All--" ? "" : br,
        vehicleNo: vehicleNo === "--Show All--" ? "" : vehicleNo.trim()
      });
      const res = await fetch(`/api/reports/company-vehicles/income-expense?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load report");
        return;
      }
      const list = data.data || [];
      setRows(list);
      setSummary(data.summary || { totalIncome: 0, totalExpense: 0, netProfit: 0 });
      setFindText("");
      setStep("report");
      if (alsoExport) exportCsv(list);
    } catch {
      toast.error("Failed to load report");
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
              onClick={() => router.push("/dashboard/reports/company-vehicles")}
              className="w-8 h-8 rounded-full border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-50"
              title="Back to Company Vehicle Reports"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">{title}</h1>
              <p className="text-xs text-slate-500">Step 1: {subtitle}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="bg-[#0171d3] text-white text-sm font-semibold px-3 py-2">
              Select Branch &amp; Vehicle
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
                <label className="block font-semibold text-slate-700 mb-1">Vehicle No :</label>
                <select
                  value={vehicleNo || "--Show All--"}
                  onChange={(e) => setVehicleNo(e.target.value === "--Show All--" ? "" : e.target.value)}
                  className="w-full h-8 px-2 border border-slate-300 rounded-sm bg-white font-mono"
                >
                  <option value="--Show All--">--Show All--</option>
                  {vehicles.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-[#0171d3] text-white text-sm font-semibold px-3 py-2">
              Select Trip Date Range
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
                title="Show Report"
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
                <h1 className="text-base font-bold text-slate-900">{title}</h1>
                <p className="text-[11px] text-slate-500">
                  {branch} · {vehicleNo || "All Vehicles"} · {fromDate} to {toDate}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Freight Income</p>
              <p className="text-lg font-bold font-mono text-emerald-700 mt-1">₹ {fmt(summary.totalIncome)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Trip &amp; Fuel Expense</p>
              <p className="text-lg font-bold font-mono text-amber-700 mt-1">₹ {fmt(summary.totalExpense)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Net Margin / Profit (Loss)</p>
              <p
                className={`text-lg font-bold font-mono mt-1 ${
                  summary.netProfit >= 0 ? "text-blue-700" : "text-red-700"
                }`}
              >
                ₹ {fmt(summary.netProfit)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50 text-[11px] print:hidden">
              <span className="font-semibold text-slate-700">
                {filtered.length} {mode === "trip" ? "trip(s)" : "vehicle(s)"}
              </span>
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
                  onClick={() => printScoped({ title })}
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
                    {mode === "trip" ? (
                      <>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">TripSheet No</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Date</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Vehicle</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Driver</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Route</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Status</th>
                      </>
                    ) : (
                      <>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Vehicle No</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-left">Primary Driver</th>
                        <th className="border border-[#015fae] px-2.5 py-2 text-right">Trips</th>
                      </>
                    )}
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Income (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Fuel Exp (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Trip Exp (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Total Exp (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Net P&amp;L (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={mode === "trip" ? 12 : 9} className="p-6 text-center text-slate-500">
                        No records found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.id} className="odd:bg-white even:bg-slate-50">
                        {mode === "trip" ? (
                          <>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold text-blue-700">
                              {r.tripSheetNo}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.tripDate}</td>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-semibold">
                              {r.vehicleNo}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5">{r.driverName}</td>
                            <td className="border border-slate-200 px-2.5 py-1.5">{r.route}</td>
                            <td className="border border-slate-200 px-2.5 py-1.5">{r.status}</td>
                          </>
                        ) : (
                          <>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold text-blue-700">
                              {r.vehicleNo}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5">{r.driverName}</td>
                            <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                              {r.tripsCount}
                            </td>
                          </>
                        )}
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono text-emerald-700">
                          {fmt(r.income)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {fmt(r.fuelExpense)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {fmt(r.operatingExpense)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-semibold">
                          {fmt(r.totalExpense)}
                        </td>
                        <td
                          className={`border border-slate-200 px-2.5 py-1.5 text-right font-mono font-bold ${
                            r.netProfit >= 0 ? "text-blue-700" : "text-red-700"
                          }`}
                        >
                          {fmt(r.netProfit)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {r.marginPct}%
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
