"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { getExceptionalFinanceModule } from "@/lib/exceptionalFinanceModules";
import {
  WcvBackLink,
  WcvFieldLabel,
  WcvFieldRow,
  WcvFormCard,
  WcvSubmitButton,
  WcvTextInput,
  wcvInputCls,
  wcvPillBtn
} from "@/components/common/WcvFormPrimitives";
import { toast } from "@/lib/toastBus";

type LookupDoc = {
  docNo: string;
  summary: string;
  date: string;
  branch: string;
  amount: number;
  extra?: Record<string, any>;
  current: Record<string, any>;
};

type PdcRow = {
  id: string;
  documentNo: string;
  manualPdcNo: string;
  vehicleNo: string;
  vendorCode: string;
  vendorName: string;
  pdcAmount: number;
  advanceAmount: number;
  balanceAmount: number;
  pdcDate: string;
  advancePayableBranch: string;
};

type DateMode = "range" | "today" | "last7" | "pdcNo";

function toInputDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function fmtInr(n: number) {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function ExceptionalFinanceModulePage() {
  const params = useParams();
  const slug = params?.slug ? String(params.slug) : "";
  const mod = getExceptionalFinanceModule(slug);

  const [step, setStep] = useState<"search" | "edit">("search");
  const [docNo, setDocNo] = useState("");
  const [loaded, setLoaded] = useState<LookupDoc | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hints, setHints] = useState<{ docNo: string; label: string }[]>([]);
  const [branches, setBranches] = useState<string[]>([]);

  // Multi-PDC filter state (for cancel-multiple-pdc-advance-entry)
  const [dateMode, setDateMode] = useState<DateMode>("range");
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 2);
    return toInputDate(d);
  });
  const [toDate, setToDate] = useState(() => toInputDate(new Date()));
  const [vendorCode, setVendorCode] = useState("");
  const [pdcRows, setPdcRows] = useState<PdcRow[]>([]);
  const [selectedPdcs, setSelectedPdcs] = useState<Set<string>>(new Set());

  useEffect(() => {
    setStep("search");
    setDocNo("");
    setLoaded(null);
    setValues({});
    setPdcRows([]);
    setSelectedPdcs(new Set());
  }, [slug]);

  useEffect(() => {
    if (!mod) return;
    fetch(`/api/exceptional/finance?slug=${encodeURIComponent(mod.slug)}&recent=1`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.hints)) setHints(d.hints);
      })
      .catch(() => {});

    fetch("/api/branches")
      .then((r) => r.json())
      .then((b) => {
        if (!b.success) return;
        const codes = Array.from(
          new Set(
            (b.data || [])
              .map((x: any) => String(x.branchCode || x.code || "").trim().toUpperCase())
              .filter(Boolean)
          )
        ) as string[];
        setBranches(codes);
      })
      .catch(() => {});
  }, [mod]);

  if (!mod) {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 bg-white rounded-xl border border-slate-200 text-center space-y-3">
        <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full inline-flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-base font-bold text-slate-900">Module not found</h1>
        <p className="text-xs text-slate-500">No exceptional finance module for &ldquo;{slug}&rdquo;.</p>
        <Link
          href="/dashboard/exceptional/finance"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0171d3]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Finance Exceptional
        </Link>
      </div>
    );
  }

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (mod.multiAllowed) {
      if (dateMode === "pdcNo" && !docNo.trim()) {
        toast.error("Enter PDC No");
        return;
      }
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          slug: mod.slug,
          list: "1",
          dateMode,
          from: fromDate,
          to: toDate,
          pdcNo: docNo.trim().toUpperCase(),
          vendorCode: vendorCode.trim().toUpperCase()
        });
        const res = await fetch(`/api/exceptional/finance?${qs.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Failed to load PDCs");
          return;
        }
        setPdcRows((data.data || []) as PdcRow[]);
        setSelectedPdcs(new Set());
        setValues({});
        setStep("edit");
      } catch {
        toast.error("Failed to fetch PDC rows");
      } finally {
        setLoading(false);
      }
      return;
    }

    const clean = docNo.trim().toUpperCase();
    if (!clean) {
      toast.error(`Enter ${mod.docLabel}`);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/exceptional/finance?slug=${encodeURIComponent(mod.slug)}&docNo=${encodeURIComponent(clean)}`
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Document not found");
        return;
      }
      const d = data.data as LookupDoc;
      setLoaded(d);
      setValues({ ...(d.current || {}) });
      setStep("edit");
    } catch {
      toast.error("Failed to fetch document");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mod.multiAllowed && !selectedPdcs.size) {
      toast.error("Select at least one PDC from the list");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/exceptional/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: mod.slug,
          docNo: (loaded?.docNo || docNo).trim().toUpperCase(),
          documentNos: mod.multiAllowed ? Array.from(selectedPdcs) : undefined,
          values
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Update failed");
        return;
      }
      toast.success(data.message || "Updated successfully");
      if (mod.multiAllowed) {
        await handleLookup();
      } else {
        // Refresh loaded snapshot to reflect updated values
        const refreshRes = await fetch(
          `/api/exceptional/finance?slug=${encodeURIComponent(mod.slug)}&docNo=${encodeURIComponent(
            (loaded?.docNo || docNo).trim().toUpperCase()
          )}`
        );
        const refreshData = await refreshRes.json().catch(() => null);
        if (refreshRes.ok && refreshData?.data) {
          setLoaded(refreshData.data);
          setValues({ ...(refreshData.data.current || {}) });
        }
      }
    } catch {
      toast.error("Network error while saving override");
    } finally {
      setSaving(false);
    }
  };

  const toggleAllPdcs = (checked: boolean) => {
    if (!checked) {
      setSelectedPdcs(new Set());
      return;
    }
    setSelectedPdcs(new Set(pdcRows.map((r) => r.documentNo)));
  };

  const toggleOnePdc = (no: string, checked: boolean) => {
    setSelectedPdcs((prev) => {
      const next = new Set(prev);
      if (checked) next.add(no);
      else next.delete(no);
      return next;
    });
  };

  const renderField = (f: NonNullable<typeof mod.field>) => {
    const val = values[f.name] ?? "";
    const onChange = (v: any) => setValues((p) => ({ ...p, [f.name]: v }));

    const selectOptions =
      (f.name === "branch" || f.name === "collectionBranch") && branches.length
        ? branches
        : f.options;

    if (f.type === "select" && selectOptions) {
      return (
        <select
          value={val}
          onChange={(e) => onChange(e.target.value)}
          className={`${wcvInputCls} w-full`}
          required={f.required}
        >
          <option value="">--Select--</option>
          {selectOptions.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === "textarea") {
      return (
        <textarea
          rows={3}
          value={val}
          onChange={(e) => onChange(e.target.value)}
          className="w-full p-2.5 border border-[#7eb6e8] rounded-md text-[13px] focus:outline-none focus:border-[#0171d3]"
          required={f.required}
        />
      );
    }
    return (
      <input
        type={f.type}
        step={f.type === "number" ? "0.01" : undefined}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        className={`${wcvInputCls} w-full`}
        required={f.required}
      />
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 pb-10">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-bold text-slate-900">{mod.title}</h1>
          <p className="text-xs text-slate-500">
            {step === "search"
              ? `Step 1: ${mod.multiAllowed ? "Filter PDC Documents" : `Lookup ${mod.docLabel}`}`
              : `Step 2: ${mod.multiAllowed ? "Select PDCs & Cancel Advance" : "Review Document & Apply Override"}`}
          </p>
        </div>
        {step === "edit" ? (
          <button
            type="button"
            onClick={() => setStep("search")}
            className="h-8 px-3 rounded-full border border-[#7eb6e8] bg-[#e8f1fb] text-[#0171d3] text-xs font-semibold inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        ) : (
          <WcvBackLink href="/dashboard/exceptional/finance" />
        )}
      </div>

      {/* STEP 1 */}
      {step === "search" && !mod.multiAllowed && (
        <form
          onSubmit={handleLookup}
          className="bg-white border border-slate-300 shadow-sm max-w-lg mx-auto overflow-hidden"
        >
          <div className="bg-[#0171d3] text-white text-sm font-semibold px-3 py-2 text-center">
            {mod.title}
          </div>
          <div className="px-4 py-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-semibold text-slate-700 whitespace-nowrap">
                {mod.docLabel}
              </span>
              <input
                value={docNo}
                onChange={(e) => setDocNo(e.target.value.toUpperCase())}
                list="recent-doc-hints"
                className="flex-1 min-w-[200px] h-9 px-2.5 border border-slate-300 rounded-sm text-[12px] font-mono uppercase focus:outline-none focus:border-[#0171d3]"
                placeholder={mod.docPlaceholder}
                autoFocus
              />
              <datalist id="recent-doc-hints">
                {hints.map((h) => (
                  <option key={h.docNo} value={h.docNo}>
                    {h.label}
                  </option>
                ))}
              </datalist>
            </div>

            {hints.length > 0 && (
              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                <span>Available in DB:</span>
                {hints.slice(0, 4).map((h) => (
                  <button
                    key={h.docNo}
                    type="button"
                    onClick={() => setDocNo(h.docNo)}
                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-blue-700 font-mono border border-slate-200"
                  >
                    {h.docNo}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-center pt-1">
              <button
                type="submit"
                disabled={loading}
                className="min-w-[120px] h-9 px-4 rounded-sm bg-[#0171d3] text-white text-sm font-semibold hover:bg-[#015fae] disabled:opacity-60"
              >
                {loading ? "Loading..." : "Submit"}
              </button>
            </div>
          </div>
        </form>
      )}

      {step === "search" && mod.multiAllowed && (
        <WcvFormCard title={mod.title}>
          <WcvFieldRow label="Select Date Criteria">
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
                    checked={dateMode === "pdcNo"}
                    onChange={() => setDateMode("pdcNo")}
                  />
                  <span>PDC No</span>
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

              {dateMode === "pdcNo" && (
                <WcvTextInput
                  value={docNo}
                  onChange={(v) => setDocNo(v.toUpperCase())}
                  placeholder={mod.docPlaceholder}
                  className="max-w-xs font-mono uppercase"
                />
              )}
            </div>
          </WcvFieldRow>

          <WcvFieldRow label="Vendor Code (Optional)">
            <WcvTextInput
              value={vendorCode}
              onChange={(v) => setVendorCode(v.toUpperCase())}
              placeholder="e.g. V00009"
              className="max-w-xs font-mono uppercase"
            />
          </WcvFieldRow>

          <div className="px-4 py-3 bg-slate-50/70 flex justify-center">
            <button
              type="button"
              onClick={() => void handleLookup()}
              disabled={loading}
              className={wcvPillBtn}
            >
              {loading ? "Loading..." : "Show"}
            </button>
          </div>
        </WcvFormCard>
      )}

      {/* STEP 2 — SINGLE DOC */}
      {step === "edit" && !mod.multiAllowed && loaded && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-[#0171d3] text-white">
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Document No</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Party / Details</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Date</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Branch</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-right">Current Amount (₹)</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Current Details</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white">
                    <td className="border border-slate-200 px-2.5 py-2 font-mono font-bold text-[#0171d3]">
                      {loaded.docNo}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2">{loaded.summary}</td>
                    <td className="border border-slate-200 px-2.5 py-2 font-mono whitespace-nowrap">
                      {loaded.date || "—"}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 font-mono">{loaded.branch}</td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono font-semibold">
                      {fmtInr(loaded.amount)}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-slate-600">
                      {mod.target === "PDC" && loaded.extra
                        ? `Adv: ₹${fmtInr(loaded.extra.advanceAmt)} | Bal: ₹${fmtInr(loaded.extra.balanceAmt)} | Adv Br: ${loaded.extra.advancePayableBranch} | Bal Br: ${loaded.extra.balancePayableBranch}`
                        : mod.target === "BILL" && loaded.extra
                          ? `Bill Br: ${loaded.extra.billingBranch} | Coll Br: ${loaded.extra.collectionBranch} | Freight: ₹${fmtInr(loaded.extra.freight)} | Tax: ₹${fmtInr(loaded.extra.tax)}`
                          : mod.target === "MR" && loaded.extra
                            ? `Mode: ${loaded.extra.paymentMode} | Ref: ${loaded.extra.bankAccount || "—"}`
                            : loaded.extra
                              ? `Kind: ${loaded.extra.voucherKind} | Head: ${loaded.extra.accountHead || "—"} | TDS: ₹${fmtInr(loaded.extra.tdsAmount)}`
                              : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <WcvFormCard title={`Update — ${mod.title}`} className="w-full">
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <WcvFieldLabel required={mod.field.required}>{mod.field.label}</WcvFieldLabel>
                  {renderField(mod.field)}
                </div>
                {mod.secondaryField && (
                  <div className="space-y-1">
                    <WcvFieldLabel>{mod.secondaryField.label}</WcvFieldLabel>
                    {renderField(mod.secondaryField)}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep("search")}
                  className="h-9 px-4 rounded-sm border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Change Document
                </button>
                <WcvSubmitButton type="submit" loading={saving}>
                  {mod.submitLabel}
                </WcvSubmitButton>
              </div>
            </form>
          </WcvFormCard>
        </div>
      )}

      {/* STEP 2 — MULTI PDC BULK CANCEL */}
      {step === "edit" && mod.multiAllowed && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="bg-white border border-slate-300 shadow-sm p-3 flex flex-wrap items-end gap-3 text-xs">
            <div className="flex-1 min-w-[240px]">
              <WcvFieldLabel required>{mod.field.label}</WcvFieldLabel>
              <input
                type="text"
                required
                value={values.reason || ""}
                onChange={(e) => setValues((p) => ({ ...p, reason: e.target.value }))}
                placeholder="Enter reason for cancelling selected PDC advances"
                className={`${wcvInputCls} w-full mt-1`}
              />
            </div>
            <WcvSubmitButton type="submit" loading={saving} disabled={selectedPdcs.size === 0}>
              {mod.submitLabel} ({selectedPdcs.size})
            </WcvSubmitButton>
          </div>

          <div className="bg-white border border-slate-300 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px] min-w-[820px]">
                <thead>
                  <tr className="bg-[#0171d3] text-white">
                    <th className="border border-[#0a5fad] px-2 py-2 text-center w-9">
                      <input
                        type="checkbox"
                        checked={pdcRows.length > 0 && selectedPdcs.size === pdcRows.length}
                        onChange={(e) => toggleAllPdcs(e.target.checked)}
                      />
                    </th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">PDC No</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Manual PDC</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Date</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Vehicle</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-left">Vendor</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-right">PDC Amt (₹)</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-right">Advance (₹)</th>
                    <th className="border border-[#0a5fad] px-2.5 py-2 text-right">Balance (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {pdcRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-500">
                        No matching PDC rows found for this criteria.
                      </td>
                    </tr>
                  ) : (
                    pdcRows.map((r) => (
                      <tr key={r.id} className="odd:bg-white even:bg-slate-50">
                        <td className="border border-slate-200 px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={selectedPdcs.has(r.documentNo)}
                            onChange={(e) => toggleOnePdc(r.documentNo, e.target.checked)}
                          />
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold text-[#0171d3]">
                          {r.documentNo}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.manualPdcNo || "—"}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.pdcDate}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono">{r.vehicleNo}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5">
                          {r.vendorCode ? `${r.vendorCode} : ${r.vendorName}` : r.vendorName}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {fmtInr(r.pdcAmount)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-semibold text-amber-700">
                          {fmtInr(r.advanceAmount)}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {fmtInr(r.balanceAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
