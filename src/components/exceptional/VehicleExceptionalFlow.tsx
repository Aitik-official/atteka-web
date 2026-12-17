"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "@/lib/toastBus";
import {
  WcvBackLink,
  WcvFieldRow,
  WcvFormCard,
  WcvTextInput,
  wcvInputCls,
  wcvPillBtn
} from "@/components/common/WcvFormPrimitives";

type DateMode = "range" | "today" | "last7" | "docNo";

export type VehicleExceptionalAction =
  | "change_payment_branch"
  | "cancel_vehicle_advance"
  | "cancel_trip_settlement";

type VehicleDocRow = {
  id: string;
  documentNo: string;
  tripsheetNo: string;
  date: string;
  vehicleNo: string;
  driverName: string;
  branch: string;
  payMode?: string;
  route?: string;
  freight?: number;
  tripExpense?: number;
  amount: number;
  status: string;
  remark: string;
};

type Props = {
  action: VehicleExceptionalAction;
  title: string;
  subtitle: string;
  docLabel: string;
  docPlaceholder: string;
  submitLabel: string;
};

function toInputDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function fmtInr(n: number) {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function VehicleExceptionalFlow({
  action,
  title,
  subtitle,
  docLabel,
  docPlaceholder,
  submitLabel
}: Props) {
  const [step, setStep] = useState<"filter" | "result">("filter");
  const [dateMode, setDateMode] = useState<DateMode>("range");
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 2);
    return toInputDate(d);
  });
  const [toDate, setToDate] = useState(() => toInputDate(new Date()));
  const [docNo, setDocNo] = useState("");
  const [vehicleNo, setVehicleNo] = useState("--Show All--");
  const [selectedBranch, setSelectedBranch] = useState("ALC1");
  const [reason, setReason] = useState("");

  const [branches, setBranches] = useState<{ code: string; label: string }[]>([]);
  const [vehicles, setVehicles] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<VehicleDocRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch("/api/branches")
      .then((r) => r.json())
      .then((b) => {
        if (!b.success) return;
        const list = (b.data || [])
          .map((x: any) => {
            const code = String(x.branchCode || x.code || "").trim().toUpperCase();
            const name = String(x.branchName || x.name || code).trim();
            return code ? { code, label: `${code} - ${name}` } : null;
          })
          .filter(Boolean) as { code: string; label: string }[];
        if (list.length) {
          setBranches(list);
          setSelectedBranch(list[0].code);
        }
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

  const showRecords = async () => {
    if (dateMode === "docNo" && !docNo.trim()) {
      toast.error(`Enter ${docLabel}`);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        action,
        dateMode,
        from: fromDate,
        to: toDate,
        docNo: docNo.trim().toUpperCase(),
        vehicleNo: vehicleNo === "--Show All--" ? "" : vehicleNo
      });
      const res = await fetch(`/api/exceptional/vehicle?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load records");
        return;
      }
      setRows((data.data || []) as VehicleDocRow[]);
      setSelected(new Set());
      setStep("result");
    } catch {
      toast.error("Failed to fetch records");
    } finally {
      setLoading(false);
    }
  };

  const toggleAll = (checked: boolean) => {
    if (!checked) {
      setSelected(new Set());
      return;
    }
    setSelected(new Set(rows.map((r) => r.documentNo)));
  };

  const toggleOne = (no: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(no);
      else next.delete(no);
      return next;
    });
  };

  const handleExecute = async () => {
    if (!selected.size) {
      toast.error("Select at least one record from the list");
      return;
    }
    if (action === "change_payment_branch" && !selectedBranch) {
      toast.error("Select New Responsible Branch");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/exceptional/vehicle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          documentNos: Array.from(selected),
          branch: selectedBranch,
          reason: reason.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Failed to execute action");
        return;
      }
      toast.success(data.message || "Updated successfully");
      setSelected(new Set());
      await showRecords();
    } catch {
      toast.error("Network error while saving override");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-10">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-bold text-slate-900">{title}</h1>
          <p className="text-xs text-slate-500">
            {step === "filter" ? `Step 1: Search & Filter — ${subtitle}` : "Step 2: Select Record(s) & Execute"}
          </p>
        </div>
        {step === "result" ? (
          <button
            type="button"
            onClick={() => setStep("filter")}
            className="h-8 px-3 rounded-full border border-[#7eb6e8] bg-[#e8f1fb] text-[#0171d3] text-xs font-semibold inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        ) : (
          <WcvBackLink href="/dashboard/exceptional/vehicle" />
        )}
      </div>

      {step === "filter" && (
        <WcvFormCard title={title}>
          <WcvFieldRow label="Filter Criteria">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-4 text-[12px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="dateMode"
                    checked={dateMode === "range"}
                    onChange={() => setDateMode("range")}
                  />
                  <span>Date Range</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="dateMode"
                    checked={dateMode === "today"}
                    onChange={() => setDateMode("today")}
                  />
                  <span>Today</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="dateMode"
                    checked={dateMode === "last7"}
                    onChange={() => setDateMode("last7")}
                  />
                  <span>Last 7 Days</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="dateMode"
                    checked={dateMode === "docNo"}
                    onChange={() => setDateMode("docNo")}
                  />
                  <span>{docLabel}</span>
                </label>
              </div>

              {dateMode === "range" && (
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="text-slate-600">From</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className={`${wcvInputCls} w-[150px]`}
                  />
                  <span className="text-slate-600 ml-1">To</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className={`${wcvInputCls} w-[150px]`}
                  />
                </div>
              )}

              {dateMode === "docNo" && (
                <WcvTextInput
                  value={docNo}
                  onChange={(v) => setDocNo(v.toUpperCase())}
                  placeholder={docPlaceholder}
                  className="max-w-xs font-mono uppercase"
                />
              )}
            </div>
          </WcvFieldRow>

          <WcvFieldRow label="Vehicle No">
            <select
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
              className={`${wcvInputCls} max-w-xs font-mono`}
            >
              <option value="--Show All--">--Show All--</option>
              {vehicles.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </WcvFieldRow>

          {action === "change_payment_branch" && (
            <WcvFieldRow label="Target Payment Branch" required>
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className={`${wcvInputCls} max-w-xs`}
              >
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.label}
                  </option>
                ))}
              </select>
            </WcvFieldRow>
          )}

          <div className="px-4 py-3 bg-slate-50/70 flex justify-center">
            <button
              type="button"
              onClick={() => void showRecords()}
              disabled={loading}
              className={wcvPillBtn}
            >
              {loading ? "Loading..." : "Show"}
            </button>
          </div>
        </WcvFormCard>
      )}

      {step === "result" && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-300 shadow-sm p-3 flex flex-wrap items-end gap-3 text-xs">
            {action === "change_payment_branch" && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Responsible Branch</label>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className={`${wcvInputCls} min-w-[200px]`}
                >
                  {branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex-1 min-w-[220px]">
              <label className="block font-semibold text-slate-700 mb-1">
                {action === "change_payment_branch" ? "Audit Remark (Optional)" : "Cancellation Audit Reason"}
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  action === "change_payment_branch"
                    ? "Reason for branch transfer"
                    : "Reason for reversing / cancelling"
                }
                className={`${wcvInputCls} w-full`}
              />
            </div>
            <button
              type="button"
              onClick={() => void handleExecute()}
              disabled={saving || selected.size === 0}
              className="h-9 px-4 rounded-sm bg-[#0171d3] text-white font-semibold hover:bg-[#015fae] disabled:opacity-50"
            >
              {saving ? "Processing..." : `${submitLabel} (${selected.size})`}
            </button>
          </div>

          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px] min-w-[820px]">
                <thead>
                  <tr className="bg-[#0171d3] text-white">
                    <th className="border border-[#015fae] px-2 py-2 text-center w-9">
                      <input
                        type="checkbox"
                        checked={rows.length > 0 && selected.size === rows.length}
                        onChange={(e) => toggleAll(e.target.checked)}
                      />
                    </th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Document No</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">TripSheet No</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Date</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Vehicle No</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Driver / Party</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">
                      {action === "cancel_trip_settlement" ? "Route" : "Current Branch"}
                    </th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-right">Amount (₹)</th>
                    <th className="border border-[#015fae] px-2.5 py-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-500">
                        No matching active records found for the selected criteria.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="odd:bg-white even:bg-slate-50">
                        <td className="border border-slate-200 px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={selected.has(r.documentNo)}
                            onChange={(e) => toggleOne(r.documentNo, e.target.checked)}
                          />
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold text-blue-700">
                          {r.documentNo}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.tripsheetNo || "—"}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.date}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-semibold">
                          {r.vehicleNo}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5">{r.driverName}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">
                          {action === "cancel_trip_settlement" ? r.route : r.branch}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-semibold">
                          {fmtInr(r.amount)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-semibold">{r.status}</td>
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
