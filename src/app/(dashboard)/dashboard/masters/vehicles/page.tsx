"use client";

import { useRouter } from "next/navigation";
import { VehicleMasterPanel } from "@/components/admin/VehicleMasterPanel";

/** Vehicle Master — reachable from Fleet hub and Admin → Operations. */
export default function VehicleMasterPage() {
  const router = useRouter();

  return (
    <VehicleMasterPanel
      onBack={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
          return;
        }
        router.push("/dashboard/fleet");
      }}
    />
  );
}
