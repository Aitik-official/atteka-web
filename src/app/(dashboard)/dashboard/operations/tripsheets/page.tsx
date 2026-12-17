"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Truck, FileCheck, Plus, CheckCircle2, ArrowRight, X, FileText, ClipboardList } from "lucide-react";
import { ResponsiveTableWrapper } from "@/components/common/ResponsiveTableWrapper";
import { StatusBadge } from "@/components/common/StatusBadge";
import { WcvActionCard, WcvRibbonHeader } from "@/components/common/WcvActionCard";

type HubTripRow = {
  pdcNo: string;
  date: string;
  vehicleNo: string;
  driverName: string;
  origin: string;
  destination: string;
  packages: number;
  weight: number;
  status: string;
};

export default function TripSheetsPage() {
  const [activeTab, setActiveTab] = useState<"PICKUP" | "DELIVERY" | "MANIFEST">("PICKUP");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [pickupPDCs, setPickupPDCs] = useState<HubTripRow[]>([]);
  const [deliveryPDCs, setDeliveryPDCs] = useState<HubTripRow[]>([]);
  const [manifests, setManifests] = useState<HubTripRow[]>([]);
  const [docketOptions, setDocketOptions] = useState<string[]>([]);

  // Form states for Create PDC Modal
  const [formVehicleNo, setFormVehicleNo] = useState("");
  const [formDriverName, setFormDriverName] = useState("");
  const [formOrigin, setFormOrigin] = useState("MUMBAI CENTRAL");
  const [formDestination, setFormDestination] = useState("BHIWANDI HUB");
  const [formPackages, setFormPackages] = useState(1);
  const [formWeight, setFormWeight] = useState(0);
  const [formDocketNo, setFormDocketNo] = useState("");
  const [formCustomerName, setFormCustomerName] = useState("");

  const loadTrips = useCallback(async () => {
    setLoading(true);
    try {
      const [tsRes, cnRes] = await Promise.all([
        fetch("/api/tripsheets").then((r) => r.json()),
        fetch("/api/consignments").then((r) => r.json())
      ]);

      if (cnRes?.success && Array.isArray(cnRes.data)) {
        const cns = cnRes.data.map((c: any) => String(c.docketNo || "")).filter(Boolean);
        setDocketOptions(cns);
        if (cns[0]) setFormDocketNo((prev) => prev || cns[0]);
      }

      if (tsRes?.success && Array.isArray(tsRes.data)) {
        const pick: HubTripRow[] = [];
        const deliv: HubTripRow[] = [];
        const mnf: HubTripRow[] = [];

        for (const t of tsRes.data) {
          const dockets = Array.isArray(t.dockets) ? t.dockets : [];
          const pkgs = dockets.reduce((s: number, d: any) => s + Number(d.pkgsLoad || d.pkgsTotal || 0), 0) || dockets.length || 1;
          const wt = dockets.reduce((s: number, d: any) => s + Number(d.weightLoad || d.weightTotal || 0), 0);
          const row: HubTripRow = {
            pdcNo: String(t.tripSheetNo || t.manualPdcNo || ""),
            date: t.tripDate ? String(t.tripDate).slice(0, 10) : "",
            vehicleNo: String(t.vehicleNo || "-"),
            driverName: String(t.driverName || t.vendorName || "-"),
            origin: String(t.pickupLocation || t.location || "ALC1").toUpperCase(),
            destination: String(t.deliveryLocation || t.route || "-").toUpperCase(),
            packages: pkgs,
            weight: wt,
            status: String(t.status || "PREPARED")
          };

          const kind = String(t.sheetKind || "").toUpperCase();
          const no = row.pdcNo.toUpperCase();
          if (kind === "PICKUP_PDC" || no.startsWith("PPDC") || no.startsWith("PU")) {
            pick.push(row);
          } else if (kind === "DELIVERY_PDC" || no.startsWith("DPDC") || no.startsWith("DL")) {
            deliv.push(row);
          } else {
            mnf.push(row);
          }
        }

        setPickupPDCs(pick);
        setDeliveryPDCs(deliv);
        setManifests(mnf);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const handleCreatePDC = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const prefix = activeTab === "PICKUP" ? "PPDC" : activeTab === "DELIVERY" ? "DPDC" : "TS";
      const newNo = `${prefix}-ALC1-${Date.now().toString().slice(-6)}`;
      const sheetKind =
        activeTab === "PICKUP" ? "PICKUP_PDC" : activeTab === "DELIVERY" ? "DELIVERY_PDC" : "THC";
      const docketNo = formDocketNo.trim().toUpperCase();
      if (!docketNo) {
        setErrorMsg("Please select or enter a CN / Docket No.");
        return;
      }

      const res = await fetch("/api/tripsheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripSheetNo: newNo,
          sheetKind,
          customerName: formCustomerName.trim() || "ATEKA LOGISTICS",
          vehicleNo: formVehicleNo.trim().toUpperCase(),
          driverName: formDriverName.trim(),
          pickupLocation: formOrigin.trim().toUpperCase(),
          deliveryLocation: formDestination.trim().toUpperCase(),
          dockets: [
            {
              docketNo,
              pkgsLoad: Number(formPackages) || 1,
              pkgsTotal: Number(formPackages) || 1,
              weightLoad: Number(formWeight) || 0,
              weightTotal: Number(formWeight) || 0
            }
          ]
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Failed to create record");
        return;
      }

      setShowCreateModal(false);
      setSuccessMsg(`New ${activeTab} PDC ${newNo} created successfully!`);
      setTimeout(() => setSuccessMsg(""), 4000);
      await loadTrips();
    } catch {
      setErrorMsg("Network error while creating PDC");
    } finally {
      setSubmitting(false);
    }
  };

  const currentList =
    activeTab === "PICKUP" ? pickupPDCs : activeTab === "DELIVERY" ? deliveryPDCs : manifests;

  return (
    <div className="space-y-4 pb-10">
      <WcvRibbonHeader title="TripSheet Operations" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-2">
        <WcvActionCard
          title="Prepare Pickup PDC"
          description="Prepare Pickup PDC"
          href="/dashboard/operations/tripsheets/prepare-pickup-pdc"
          icon={Truck}
        />
        <WcvActionCard
          title="Prepare Delivery PDC"
          description="Prepare Delivery PDC"
          href="/dashboard/operations/tripsheets/prepare-delivery-pdc"
          icon={FileCheck}
        />
        <WcvActionCard
          title="Prepare Loading Slip"
          description="Prepare Loading Slip"
          href="/dashboard/operations/tripsheets/prepare"
          icon={ClipboardList}
        />
        <WcvActionCard
          title="Update Delivery PDC"
          description="Update Delivery PDC"
          href="/dashboard/operations/tripsheets/update-delivery-pdc"
          icon={FileText}
        />
      </div>

      {successMsg && (
        <div className="p-3.5 bg-green-50 border border-green-200 text-green-700 text-xs font-semibold rounded-xl flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab("PICKUP")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === "PICKUP"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            Pickup PDCs (C036)
          </button>
          <button
            onClick={() => setActiveTab("DELIVERY")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === "DELIVERY"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            Delivery PDCs (C037)
          </button>
          <button
            onClick={() => setActiveTab("MANIFEST")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
              activeTab === "MANIFEST"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            Loading Slip & Manifest (C709)
          </button>
        </div>

        <button
          onClick={() => {
            setErrorMsg("");
            setShowCreateModal(true);
          }}
          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create {activeTab} PDC</span>
        </button>
      </div>

      {/* Responsive Table Wrapper */}
      <ResponsiveTableWrapper
        title={
          activeTab === "PICKUP"
            ? "Active Pickup PDCs (Goods Inward Dispatch)"
            : activeTab === "DELIVERY"
            ? "Active Delivery PDCs (Door Delivery Outward Dispatch)"
            : "Hub Transhipment Manifest Slips"
        }
        totalCount={currentList.length}
        showSwipeHint={true}
      >
        <table className="w-full text-left text-xs whitespace-nowrap min-w-[720px]">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-3.5">PDC Number</th>
              <th className="py-3 px-3.5">Date</th>
              <th className="py-3 px-3.5">Vehicle No</th>
              <th className="py-3 px-3.5">Driver</th>
              <th className="py-3 px-3.5">Corridor Route</th>
              <th className="py-3 px-3.5">Load Details</th>
              <th className="py-3 px-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  Loading tripsheets from database...
                </td>
              </tr>
            ) : currentList.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No {activeTab.toLowerCase()} records found yet.
                </td>
              </tr>
            ) : (
              currentList.map((p) => (
                <tr key={p.pdcNo} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3.5 font-bold text-blue-700 font-mono">{p.pdcNo}</td>
                  <td className="py-2.5 px-3.5 text-slate-500">{p.date}</td>
                  <td className="py-2.5 px-3.5 font-mono font-bold text-slate-800">{p.vehicleNo}</td>
                  <td className="py-2.5 px-3.5 text-slate-700">{p.driverName}</td>
                  <td className="py-2.5 px-3.5 text-slate-600">
                    <span className="font-semibold">{p.origin}</span>{" "}
                    <ArrowRight className="w-3 h-3 inline mx-1 text-slate-400" />{" "}
                    <span className="font-semibold">{p.destination}</span>
                  </td>
                  <td className="py-2.5 px-3.5 text-slate-600">
                    {p.packages} pkgs ({p.weight} kg)
                  </td>
                  <td className="py-2.5 px-3.5">
                    <StatusBadge status={p.status} size="sm" />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ResponsiveTableWrapper>

      {/* Create PDC Modal Dialog */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-4 sm:p-6 border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Create New {activeTab} PDC
                </h2>
                <p className="text-xs text-slate-500">
                  Generate local dispatch sheet and assign corridor vehicle
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreatePDC} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">CN / Docket No</label>
                  <input
                    type="text"
                    list="hub-docket-opts"
                    value={formDocketNo}
                    onChange={(e) => setFormDocketNo(e.target.value.toUpperCase())}
                    placeholder="e.g. ALC1263743"
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg uppercase font-mono font-bold focus:ring-1 focus:ring-blue-500"
                    required
                  />
                  <datalist id="hub-docket-opts">
                    {docketOptions.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Customer / Party</label>
                  <input
                    type="text"
                    value={formCustomerName}
                    onChange={(e) => setFormCustomerName(e.target.value)}
                    placeholder="Billing Customer"
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    value={formVehicleNo}
                    onChange={(e) => setFormVehicleNo(e.target.value.toUpperCase())}
                    placeholder="MH04AB1234"
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg uppercase font-mono font-bold focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Driver Name</label>
                  <input
                    type="text"
                    value={formDriverName}
                    onChange={(e) => setFormDriverName(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Origin Hub / Branch</label>
                  <input
                    type="text"
                    value={formOrigin}
                    onChange={(e) => setFormOrigin(e.target.value.toUpperCase())}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg uppercase font-medium focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Destination Location</label>
                  <input
                    type="text"
                    value={formDestination}
                    onChange={(e) => setFormDestination(e.target.value.toUpperCase())}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg uppercase font-medium focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">No. of Packages</label>
                  <input
                    type="number"
                    value={formPackages}
                    onChange={(e) => setFormPackages(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg font-bold focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Total Weight (KG)</label>
                  <input
                    type="number"
                    value={formWeight}
                    onChange={(e) => setFormWeight(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg font-bold focus:ring-1 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Saving..." : `Generate ${activeTab} PDC`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
