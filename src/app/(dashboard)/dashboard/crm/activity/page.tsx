"use client";

import React, { useCallback, useEffect, useState } from "react";
import { WcvActionCard, WcvRibbonHeader } from "@/components/common/WcvActionCard";
import { Calendar, X, Clock, Truck, RefreshCw } from "lucide-react";

type ActivityRow = {
  _id: string;
  activityCode: string;
  scheduledTime: string;
  title: string;
  activityType: string;
  description: string;
  status: string;
};

export default function ActivityHubPage() {
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/crm/activities");
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setActivities(data.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeModal) {
      void loadActivities();
    }
  }, [activeModal, loadActivities]);

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-10">
      <WcvRibbonHeader title="Activity" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <WcvActionCard
          title="OutLook Calendar"
          description="View synchronized daily operational schedules"
          onClick={() => setActiveModal("Outlook Calendar Schedule")}
          icon={Calendar}
        />
      </div>

      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-800 text-sm">Daily Activity Schedule</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-between items-center mb-3">
              <p className="text-xs text-slate-600">
                Scheduled logistics milestones, dispatch reminders, and customer follow-ups:
              </p>
              <button
                onClick={() => void loadActivities()}
                disabled={loading}
                className="text-xs px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded-md text-slate-600 inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="space-y-2.5 mb-4 max-h-72 overflow-y-auto">
              {activities.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  {loading ? "Loading activities..." : "No scheduled activities found in database."}
                </div>
              ) : (
                activities.map((act) => (
                  <div key={act._id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-bold text-slate-800">{act.title}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 bg-blue-100 text-blue-700 rounded-md font-semibold flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" /> {act.scheduledTime}
                      </span>
                    </div>
                    <p className="text-slate-600">{act.description}</p>
                    <div className="flex justify-between text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                      <span>{act.activityType}</span>
                      <span>{act.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={() => {
                  setActiveModal(null);
                  window.location.href = "/dashboard/operations/tripsheets";
                }}
                className="text-blue-600 hover:underline font-semibold flex items-center gap-1"
              >
                <Truck className="w-3.5 h-3.5" /> View Fleet Tripsheets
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
