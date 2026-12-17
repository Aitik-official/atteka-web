"use client";

import React from "react";
import { VehicleExceptionalFlow } from "@/components/exceptional/VehicleExceptionalFlow";

export default function CancelTripSettlementPage() {
  return (
    <VehicleExceptionalFlow
      action="cancel_trip_settlement"
      title="Cancel Trip Settlement"
      subtitle="Cancel settlement and re-open closed tripsheet for adjustments"
      docLabel="Settlement / TripSheet No"
      docPlaceholder="e.g. TSET-2026-0001 or TS..."
      submitLabel="Cancel Selected Settlement"
    />
  );
}
