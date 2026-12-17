export type MasterOption = {
  value: string;
  label: string;
  code?: string;
  name?: string;
  meta?: Record<string, string>;
};

export type MasterOptionsBundle = {
  vendors: MasterOption[];
  customers: MasterOption[];
  branches: MasterOption[];
  vehicles: MasterOption[];
  ftlTypes: MasterOption[];
  routes: MasterOption[];
  locations: MasterOption[];
  serviceTypes: MasterOption[];
  source: "mongo";
};

export const SERVICE_TYPE_OPTIONS: MasterOption[] = [
  { value: "FTL", label: "FTL", code: "FTL", name: "FTL" },
  { value: "LTL", label: "LTL", code: "LTL", name: "LTL" },
  { value: "PART LOAD", label: "PART LOAD", code: "PART LOAD", name: "PART LOAD" }
];

export const DOC_TYPE_OPTIONS: MasterOption[] = [
  { value: "THC", label: "THC" },
  { value: "PDC", label: "PDC" },
  { value: "Manifest", label: "Manifest" },
  { value: "Bill", label: "Bill" }
];

function uniqByValue(list: MasterOption[]) {
  const seen = new Set<string>();
  return list.filter((o) => {
    const key = o.value.toUpperCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function mapVendorOptions(rows: any[]): MasterOption[] {
  return uniqByValue(
    (rows || []).map((v) => {
      const code = String(v.vendorCode || v.code || "").trim().toUpperCase();
      const name = String(v.name || v.vendorName || "").trim();
      const label = code && name ? `${code}: ${name}` : code || name;
      return {
        value: label,
        label,
        code,
        name,
        meta: { gstin: String(v.gstNo || v.gstin || "") }
      };
    })
  );
}

export function mapCustomerOptions(rows: any[]): MasterOption[] {
  return uniqByValue(
    (rows || []).map((c) => {
      const code = String(c.customerCode || c.code || c.partyCode || "").trim().toUpperCase();
      const name = String(c.name || c.customerName || c.partyName || "").trim();
      const label = code && name ? `${code} : ${name}` : code || name;
      return {
        value: code || label,
        label,
        code,
        name,
        meta: { gstin: String(c.gstin || c.gstNo || "") }
      };
    })
  );
}

export function mapBranchOptions(rows: any[]): MasterOption[] {
  return uniqByValue(
    (rows || []).map((b) => {
      const code = String(b.branchCode || b.code || "").trim().toUpperCase();
      const name = String(b.branchName || b.name || "").trim();
      const label = code && name ? `${code} : ${name}` : code || name;
      return {
        value: code || label,
        label,
        code,
        name,
        meta: { city: String(b.city || "").toUpperCase() }
      };
    })
  );
}

export function mapVehicleOptions(rows: any[]): MasterOption[] {
  return uniqByValue(
    (rows || []).map((v) => {
      const no = String(v.vehicleNumber || v.vehicleNo || "").trim().toUpperCase();
      const type = String(v.vehicleType || "").trim();
      const label = type ? `${no} (${type})` : no;
      return { value: no, label, code: no, name: no, meta: { type } };
    })
  );
}

export function mapFtlTypeOptions(rows: any[]): MasterOption[] {
  return uniqByValue(
    (rows || []).map((f) => {
      const name = String(f.ftlType || f.vehicleType || f.name || "").trim().toUpperCase();
      return { value: name, label: name, code: name, name };
    })
  );
}

export function mapRouteOptions(rows: any[]): MasterOption[] {
  return uniqByValue(
    (rows || []).map((r) => {
      const origin = String(r.origin || "").trim().toUpperCase();
      const destination = String(r.destination || "").trim().toUpperCase();
      const code = String(r.code || "").trim().toUpperCase();
      const corridor =
        origin && destination
          ? `${origin}-${destination.split("+")[0]}`
          : destination || origin || code;
      const label = code ? `${code}: ${corridor}` : corridor;
      return {
        value: corridor,
        label,
        code,
        name: corridor,
        meta: { origin, destination }
      };
    })
  );
}

/** Keep current persisted value selectable even if masters list changed. */
export function withCurrentOption(options: MasterOption[], current: string): MasterOption[] {
  if (!current) return options;
  if (options.some((o) => o.value === current || o.label === current || o.code === current)) {
    return options;
  }
  return [{ value: current, label: current, code: current, name: current }, ...options];
}

export function mapLocationOptions(branches: any[], routes: any[]): MasterOption[] {
  const fromBranches = (branches || [])
    .map((b) => String(b.city || b.branchName || "").trim().toUpperCase())
    .filter(Boolean);
  const fromRoutes = (routes || []).flatMap((r) => {
    const origin = String(r.origin || "").trim().toUpperCase();
    const destParts = String(r.destination || "")
      .split("+")
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean);
    return [origin, ...destParts];
  });
  const extras = [
    "BHIWANDI",
    "HYDERABAD",
    "CHENNAI",
    "PUNE",
    "NAGPUR",
    "BENGALURU",
    "SURAT",
    "NASHIK",
    "MUMBAI",
    "NHAVASHEVA"
  ];
  return uniqByValue(
    [...fromBranches, ...fromRoutes, ...extras].map((loc) => ({
      value: loc,
      label: loc,
      code: loc,
      name: loc
    }))
  );
}
