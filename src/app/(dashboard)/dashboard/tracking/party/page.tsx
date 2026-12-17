"use client";

import React, { useState } from "react";
import { WcvActionCard, WcvRibbonHeader } from "@/components/common/WcvActionCard";
import {
  CreditCard,
  FileCheck,
  Users,
  ShieldCheck,
  X,
  Search,
  Truck
} from "lucide-react";

type VendorAudit = {
  pan: string;
  vendorName: string;
  code: string;
  type: string;
  activeVehicles: string[];
  completedTrips: number;
  pendingPayments: string;
  kycStatus: string;
};

export default function TrackCustomerVendorHubPage() {
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [panQuery, setPanQuery] = useState("");
  const [vendorData, setVendorData] = useState<VendorAudit | null>(null);
  const [notFoundMsg, setNotFoundMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSearchPan = async () => {
    const q = panQuery.trim().toUpperCase();
    if (!q) return;
    setLoading(true);
    setVendorData(null);
    setNotFoundMsg("");
    try {
      const [venRes, tsRes, vehRes] = await Promise.all([
        fetch(`/api/vendors?search=${encodeURIComponent(q)}`).then((r) => r.json()),
        fetch("/api/tripsheets").then((r) => r.json()).catch(() => null),
        fetch("/api/vehicles").then((r) => r.json()).catch(() => null)
      ]);

      const vendors: any[] = venRes?.data || [];
      const match =
        vendors.find((v) => String(v.pan || "").toUpperCase() === q) ||
        vendors.find((v) => String(v.vendorCode || "").toUpperCase() === q) ||
        vendors[0];

      if (!match) {
        setNotFoundMsg(`No registered vendor found matching "${q}".`);
        return;
      }

      const vCode = String(match.vendorCode || "").toUpperCase();
      const vName = String(match.name || "").toUpperCase();

      const trips: any[] = Array.isArray(tsRes?.data)
        ? tsRes.data.filter(
            (t: any) =>
              String(t.vendorCode || "").toUpperCase() === vCode ||
              String(t.vendorName || "").toUpperCase() === vName
          )
        : [];

      const vehList = new Set<string>();
      for (const t of trips) {
        if (t.vehicleNo) vehList.add(String(t.vehicleNo).toUpperCase());
      }
      if (Array.isArray(vehRes?.data)) {
        for (const vh of vehRes.data) {
          if (
            String(vh.vendorCode || "").toUpperCase() === vCode ||
            String(vh.ownerName || "").toUpperCase() === vName
          ) {
            if (vh.vehicleNo) vehList.add(String(vh.vehicleNo).toUpperCase());
          }
        }
      }

      const pendingTotal = trips
        .filter((t: any) => t.status !== "CANCELLED" && !t.vendorBillFinalized)
        .reduce((s: number, t: any) => s + Number(t.balanceAmt || 0), 0);

      setVendorData({
        pan: String(match.pan || q),
        vendorName: vName || "VENDOR",
        code: vCode,
        type: String(match.vendorType || "Vendor"),
        activeVehicles: Array.from(vehList),
        completedTrips: trips.length,
        pendingPayments: `₹ ${pendingTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`,
        kycStatus: String(match.approvalStatus || "APPROVED")
      });
    } catch {
      setNotFoundMsg("Failed to query vendor records.");
    } finally {
      setLoading(false);
    }
  };

  const closeModal = () => {
    setActiveModal(null);
    setVendorData(null);
    setNotFoundMsg("");
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-10">
      <WcvRibbonHeader title="Track Customer/Vendor" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <WcvActionCard
          title="Validate Vendor PAN"
          description="Check vendor income tax and TDS declaration status"
          onClick={() => {
            setActiveModal("Validate Vendor PAN");
            setPanQuery("");
          }}
          icon={CreditCard}
        />
        <WcvActionCard
          title="Track Vendor PAN"
          description="Look up vehicle owner history by PAN number"
          onClick={() => {
            setActiveModal("Track Vendor PAN");
            setPanQuery("");
          }}
          icon={FileCheck}
        />
        <WcvActionCard
          title="Track Customer details"
          description="View full customer profile and consignment logs"
          href="/dashboard/masters/customers"
          icon={Users}
        />
        <WcvActionCard
          title="Customer GST Registration Report"
          description="Customer GSTIN master register"
          href="/dashboard/masters/customer-gst"
          icon={ShieldCheck}
        />
      </div>

      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-800 text-sm">{activeModal}</h3>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-3">
              Enter 10-character PAN number, vendor code, or name to audit vendor registration and trip history:
            </p>

            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={panQuery}
                onChange={(e) => setPanQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSearchPan();
                }}
                placeholder="ABCDE1234F"
                className="flex-1 h-9 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono uppercase font-bold"
              />
              <button
                onClick={() => void handleSearchPan()}
                disabled={loading}
                className="px-3.5 h-9 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
              >
                <Search className="w-3.5 h-3.5" />
                {loading ? "Searching..." : "Track"}
              </button>
            </div>

            {notFoundMsg && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 mb-3">
                {notFoundMsg}
              </div>
            )}

            {vendorData && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2 mb-3">
                <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                  <span className="font-bold text-slate-800">{vendorData.vendorName}</span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-semibold rounded text-[10px]">
                    {vendorData.kycStatus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">PAN Card:</span>
                  <span className="font-mono font-bold text-blue-600">{vendorData.pan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Vendor Code:</span>
                  <span className="font-mono text-slate-700">{vendorData.code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Trips Recorded:</span>
                  <span className="font-semibold text-slate-800">{vendorData.completedTrips}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pending Payable:</span>
                  <span className="font-mono font-bold text-amber-700">{vendorData.pendingPayments}</span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-1">Attached Vehicles:</span>
                  {vendorData.activeVehicles.length ? (
                    <div className="flex gap-1.5 flex-wrap">
                      {vendorData.activeVehicles.map((v: string) => (
                        <span
                          key={v}
                          className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-700 font-semibold"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">No vehicles linked yet</span>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={() => {
                  closeModal();
                  window.location.href = "/dashboard/masters/vendors";
                }}
                className="text-blue-600 hover:underline font-semibold flex items-center gap-1"
              >
                <Truck className="w-3.5 h-3.5" /> Open Full Vendor Master
              </button>
              <button
                onClick={closeModal}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
