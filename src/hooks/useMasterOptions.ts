"use client";

import { useEffect, useState } from "react";
import {
  MasterOptionsBundle,
  SERVICE_TYPE_OPTIONS,
  mapBranchOptions,
  mapCustomerOptions,
  mapFtlTypeOptions,
  mapLocationOptions,
  mapRouteOptions,
  mapVehicleOptions,
  mapVendorOptions
} from "@/lib/masterOptions";

const EMPTY: MasterOptionsBundle = {
  vendors: [],
  customers: [],
  branches: [],
  vehicles: [],
  ftlTypes: [],
  routes: [],
  locations: [],
  serviceTypes: SERVICE_TYPE_OPTIONS,
  source: "mongo"
};

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

/** Loads dropdown options strictly from MongoDB Masters APIs. */
export function useMasterOptions() {
  const [options, setOptions] = useState<MasterOptionsBundle>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const [vendorsRes, customersRes, branchesRes, vehiclesRes, ftlTypesRes, routesRes] =
          await Promise.all([
            fetchJson("/api/vendors"),
            fetchJson("/api/customers"),
            fetchJson("/api/branches"),
            fetchJson("/api/vehicles"),
            fetchJson("/api/ftl-types"),
            fetchJson("/api/routes")
          ]);

        if (cancelled) return;

        const vendorRows = vendorsRes?.data || [];
        const customerRows = customersRes?.data || [];
        const branchRows = branchesRes?.data || [];
        const vehicleRows = vehiclesRes?.data || [];
        const ftlRows = ftlTypesRes?.data || [];
        const routeRows = routesRes?.data || [];

        setOptions({
          vendors: mapVendorOptions(vendorRows),
          customers: mapCustomerOptions(customerRows),
          branches: mapBranchOptions(branchRows),
          vehicles: mapVehicleOptions(vehicleRows),
          ftlTypes: mapFtlTypeOptions(ftlRows),
          routes: mapRouteOptions(routeRows),
          locations: mapLocationOptions(branchRows, routeRows),
          serviceTypes: SERVICE_TYPE_OPTIONS,
          source: "mongo"
        });
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || "Failed to load masters");
          setOptions(EMPTY);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return { options, loading, error };
}
