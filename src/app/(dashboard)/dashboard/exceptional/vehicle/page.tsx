"use client";

import React from "react";
import { WcvActionCard, WcvRibbonHeader } from "@/components/common/WcvActionCard";
import { Building, XCircle, FileX } from "lucide-react";

export default function CompanyVehicleExceptionalHubPage() {
  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-10">
      <WcvRibbonHeader title="Company Vehicle Exceptional" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <WcvActionCard
          title="Change Payment Branch"
          description="Reroute driver trip/advance payment liability to another branch"
          href="/dashboard/exceptional/vehicle/change-payment-branch"
          icon={Building}
        />
        <WcvActionCard
          title="Cancel Vehicle Advance Payment"
          description="Reverse driver fuel / trip cash advance voucher"
          href="/dashboard/exceptional/vehicle/cancel-vehicle-advance"
          icon={XCircle}
        />
        <WcvActionCard
          title="Cancel Trip Settlement"
          description="Re-open closed tripsheet for cost adjustments"
          href="/dashboard/exceptional/vehicle/cancel-trip-settlement"
          icon={XCircle}
        />
        <WcvActionCard
          title="Cancel GRN"
          description="Cancel Goods Receipt Note for vehicle spares/tyres"
          unavailable
          unavailableReason="Workshop GRN inventory module not configured yet"
          icon={FileX}
        />
        <WcvActionCard
          title="Cancel GIN"
          description="Cancel Goods Issue Note for workshop items"
          unavailable
          unavailableReason="Workshop GIN inventory module not configured yet"
          icon={FileX}
        />
      </div>
    </div>
  );
}
