"use client";

import React, { useCallback, useEffect, useState } from "react";
import { WcvActionCard, WcvRibbonHeader } from "@/components/common/WcvActionCard";
import { Mail, X, RefreshCw, UserPlus, Building } from "lucide-react";

type LeadRow = {
  _id: string;
  leadCode: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  origin: string;
  destination: string;
  estimatedWeight?: string;
  inquiryDate?: string;
  status: string;
};

export default function LeadDetailsHubPage() {
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [syncing, setSyncing] = useState(false);

  const loadLeads = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/crm/leads");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setLeads(data.data);
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (activeModal) {
      void loadLeads();
    }
  }, [activeModal, loadLeads]);

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-10">
      <WcvRibbonHeader title="Lead Details" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <WcvActionCard
          title="Outlook"
          description="Sync booking inquiries & CRM leads"
          onClick={() => setActiveModal("Outlook CRM Leads Integration")}
          icon={Mail}
        />
      </div>

      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-800 text-sm">CRM Lead Inbox</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-3">
              Customer freight inquiries and quotation leads stored for <span className="font-mono font-semibold text-slate-800">inquiries@ateka.com</span>.
            </p>

            <div className="flex justify-between items-center mb-3">
              <span className="text-xs font-semibold text-slate-700">
                Customer Freight Enquiries ({leads.length})
              </span>
              <button
                onClick={() => void loadLeads()}
                disabled={syncing}
                className="text-xs px-2.5 py-1 bg-blue-50 text-blue-700 font-semibold rounded-lg hover:bg-blue-100 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="space-y-2 mb-4 max-h-72 overflow-y-auto">
              {leads.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  {syncing ? "Loading leads..." : "No CRM leads found in database."}
                </div>
              ) : (
                leads.map((ld) => (
                  <div key={ld._id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                    <div className="flex justify-between font-bold text-slate-800">
                      <span className="flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-blue-600" /> {ld.companyName}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {ld.leadCode} · {ld.status}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Contact: {ld.contactPerson} ({ld.phone})
                      </span>
                      <span className="font-mono text-emerald-700 font-semibold">
                        {ld.estimatedWeight || "-"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Route: {ld.origin} ➔ {ld.destination} {ld.inquiryDate ? `· ${ld.inquiryDate}` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={() => {
                  setActiveModal(null);
                  window.location.href = "/dashboard/masters/customers";
                }}
                className="text-blue-600 hover:underline font-semibold flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" /> Convert to Master Customer
              </button>
              <button
                onClick={() => setActiveModal(null)}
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
