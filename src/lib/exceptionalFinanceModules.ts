export type ExceptionalFinanceTarget = "PDC" | "BILL" | "MR" | "VOUCHER";

export type ExceptionalFinanceFieldType = "text" | "number" | "date" | "select" | "textarea";

export type ExceptionalFinanceModule = {
  slug: string;
  title: string;
  subtitle: string;
  target: ExceptionalFinanceTarget;
  docLabel: string;
  docPlaceholder: string;
  multiAllowed?: boolean;
  field: {
    name: string;
    label: string;
    type: ExceptionalFinanceFieldType;
    options?: string[];
    required?: boolean;
  };
  secondaryField?: {
    name: string;
    label: string;
    type: ExceptionalFinanceFieldType;
    options?: string[];
  };
  submitLabel: string;
};

export const EXCEPTIONAL_FINANCE_MODULES: ExceptionalFinanceModule[] = [
  {
    slug: "edit-pdc-balance-payable-branch",
    title: "Edit PDC Balance Payable Branch",
    subtitle: "Reassign vendor balance payment branch for a PDC / TripSheet",
    target: "PDC",
    docLabel: "PDC / TripSheet No",
    docPlaceholder: "e.g. DPDC-001 or TS260001",
    field: {
      name: "branch",
      label: "New Balance Payable Branch",
      type: "select",
      options: ["ALC1", "ALC2", "ALC3", "MUM", "PUN", "DEL", "BLR"],
      required: true
    },
    submitLabel: "Update Balance Branch"
  },
  {
    slug: "cancel-pdc-advance-entry",
    title: "Cancel PDC Advance Entry",
    subtitle: "Reset / reverse advance amount recorded on a PDC",
    target: "PDC",
    docLabel: "PDC / TripSheet No",
    docPlaceholder: "e.g. PPDC-001 or TS260001",
    field: {
      name: "reason",
      label: "Cancellation Reason",
      type: "text",
      required: true
    },
    submitLabel: "Cancel Advance Entry"
  },
  {
    slug: "cancel-multiple-pdc-advance-entry",
    title: "Cancel Multiple PDC Advance Entry",
    subtitle: "Filter and bulk reset advance entries on selected PDCs",
    target: "PDC",
    docLabel: "PDC Numbers",
    docPlaceholder: "e.g. DSALC12600573",
    multiAllowed: true,
    field: {
      name: "reason",
      label: "Bulk Cancellation Reason",
      type: "text",
      required: true
    },
    submitLabel: "Cancel Selected PDC Advances"
  },
  {
    slug: "edit-bill-collection-branch",
    title: "Edit Bill Collection Branch",
    subtitle: "Change customer bill collection branch",
    target: "BILL",
    docLabel: "Bill Number",
    docPlaceholder: "e.g. BLALC12600001",
    field: {
      name: "collectionBranch",
      label: "New Collection Branch",
      type: "select",
      options: ["ALC1", "ALC2", "ALC3", "MUM", "PUN", "DEL", "BLR"],
      required: true
    },
    submitLabel: "Update Collection Branch"
  },
  {
    slug: "edit-bill-amount",
    title: "Edit Bill Amount",
    subtitle: "Override freight and tax totals on an existing Customer Bill",
    target: "BILL",
    docLabel: "Bill Number",
    docPlaceholder: "e.g. BLALC12600001",
    field: {
      name: "totalFreight",
      label: "New Base Freight Amount (₹)",
      type: "number",
      required: true
    },
    secondaryField: {
      name: "taxAmount",
      label: "New GST / Tax Amount (₹)",
      type: "number"
    },
    submitLabel: "Update Bill Amount"
  },
  {
    slug: "edit-bill-date",
    title: "Edit Bill Date",
    subtitle: "Update billing date on an existing Customer Bill",
    target: "BILL",
    docLabel: "Bill Number",
    docPlaceholder: "e.g. BLALC12600001",
    field: {
      name: "billDate",
      label: "New Bill Date",
      type: "date",
      required: true
    },
    submitLabel: "Update Bill Date"
  },
  {
    slug: "edit-dedicated-bill-amount",
    title: "Edit Dedicated Bill Amount",
    subtitle: "Adjust contracted / dedicated customer bill freight and tax amount",
    target: "BILL",
    docLabel: "Bill Number",
    docPlaceholder: "e.g. BLALC12600001",
    field: {
      name: "totalFreight",
      label: "New Dedicated Freight Amount (₹)",
      type: "number",
      required: true
    },
    secondaryField: {
      name: "taxAmount",
      label: "New GST / Tax Amount (₹)",
      type: "number"
    },
    submitLabel: "Update Dedicated Bill"
  },
  {
    slug: "edit-mr-bank-account",
    title: "Edit MR Bank Account",
    subtitle: "Change payment mode / bank account & reference on a Money Receipt",
    target: "MR",
    docLabel: "Money Receipt (MR) No",
    docPlaceholder: "e.g. MR-ALC1-0001",
    field: {
      name: "paymentMode",
      label: "Payment Mode",
      type: "select",
      options: ["NEFT", "RTGS", "CHEQUE", "DD", "CASH", "ONLINE"],
      required: true
    },
    secondaryField: {
      name: "bankAccount",
      label: "Bank Account / Reference",
      type: "text"
    },
    submitLabel: "Update MR Bank Account"
  },
  {
    slug: "edit-voucher-date",
    title: "Edit Voucher Date",
    subtitle: "Override posting date on a Finance Voucher",
    target: "VOUCHER",
    docLabel: "Voucher Number",
    docPlaceholder: "e.g. DV-2026-0001",
    field: {
      name: "voucherDate",
      label: "New Voucher Date",
      type: "date",
      required: true
    },
    submitLabel: "Update Voucher Date"
  },
  {
    slug: "edit-account-head",
    title: "Edit Account Head",
    subtitle: "Reclassify account head / description on a Finance Voucher",
    target: "VOUCHER",
    docLabel: "Voucher Number",
    docPlaceholder: "e.g. DVALC126082000",
    field: {
      name: "accountHead",
      label: "New Account Head / Description",
      type: "select",
      options: [
        "EXP100 - Freight Expense",
        "EXP200 - Toll & Parking",
        "EXP300 - Office Expense",
        "TRIPEXP - Vehicle & Driver Trip Expense",
        "CASH - Cash on Hand",
        "HDFC - HDFC Bank Operating A/c",
        "INDUSIND - INDUSIND BANK ATEKA",
        "DCB - DCB BANK ATEKA",
        "PARTY02 - Sundry Debtors Control",
        "GSTIN - GST Input Tax Credit",
        "Purchase - Spares",
        "Purchase - Tyres",
        "Fuel Expense",
        "Repair & Maintenance"
      ],
      required: true
    },
    submitLabel: "Update Account Head"
  },
  {
    slug: "edit-narration",
    title: "Edit Narration",
    subtitle: "Update narration text on a Finance Voucher",
    target: "VOUCHER",
    docLabel: "Voucher Number",
    docPlaceholder: "e.g. DV-2026-0001",
    field: {
      name: "narration",
      label: "New Voucher Narration",
      type: "textarea",
      required: true
    },
    submitLabel: "Update Narration"
  },
  {
    slug: "edit-voucher-amount",
    title: "Edit Voucher Amount",
    subtitle: "Override amount and net payable on a Finance Voucher",
    target: "VOUCHER",
    docLabel: "Voucher Number",
    docPlaceholder: "e.g. DV-2026-0001",
    field: {
      name: "amount",
      label: "New Voucher Amount (₹)",
      type: "number",
      required: true
    },
    secondaryField: {
      name: "tdsAmount",
      label: "TDS Amount (₹)",
      type: "number"
    },
    submitLabel: "Update Voucher Amount"
  },
  {
    slug: "edit-pdc-non-financial-to-financial",
    title: "Edit PDC Non-Financial to Financial",
    subtitle: "Convert a non-financial PDC/TripSheet to financial and assign PDC amount",
    target: "PDC",
    docLabel: "PDC / TripSheet No",
    docPlaceholder: "e.g. DPDC-001 or TS260001",
    field: {
      name: "pdcAmount",
      label: "Financial Freight / PDC Amount (₹)",
      type: "number",
      required: true
    },
    secondaryField: {
      name: "reason",
      label: "Audit Remark",
      type: "text"
    },
    submitLabel: "Convert to Financial"
  }
];

export function getExceptionalFinanceModule(slug: string): ExceptionalFinanceModule | undefined {
  return EXCEPTIONAL_FINANCE_MODULES.find((m) => m.slug === slug);
}
