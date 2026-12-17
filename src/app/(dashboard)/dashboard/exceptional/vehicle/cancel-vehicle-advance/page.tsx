"use client";

import React from "react";
import { VehicleExceptionalFlow } from "@/components/exceptional/VehicleExceptionalFlow";

export default function CancelVehicleAdvancePage() {
  return (
    <VehicleExceptionalFlow
      action="cancel_vehicle_advance"
      title="Cancel Vehicle Advance Payment"
      subtitle="Reverse driver fuel or trip cash advance voucher"
      docLabel="Advance Document No"
      docPlaceholder="e.g. ADV-ALC1-..."
      submitLabel="Cancel Selected Advance"
    />
  );
}
