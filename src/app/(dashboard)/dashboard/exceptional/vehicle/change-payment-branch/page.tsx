"use client";

import React from "react";
import { VehicleExceptionalFlow } from "@/components/exceptional/VehicleExceptionalFlow";

export default function ChangePaymentBranchPage() {
  return (
    <VehicleExceptionalFlow
      action="change_payment_branch"
      title="Change Payment Branch"
      subtitle="Reroute driver trip / advance payment liability to another branch"
      docLabel="Advance / TripSheet No"
      docPlaceholder="e.g. ADV-ALC1-... or TS..."
      submitLabel="Update Payment Branch"
    />
  );
}
