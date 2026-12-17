"use client";

import React from "react";
import { WcvActionCard, WcvRibbonHeader } from "@/components/common/WcvActionCard";
import {
  Edit3,
  Calendar,
  XCircle,
  FileText,
  DollarSign,
  Users,
  Building,
  CreditCard,
  FileSpreadsheet,
  FileMinus
} from "lucide-react";

type CardDef = {
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
};

const CARDS: CardDef[] = [
  {
    title: "Edit PDC Advance Payable Branch",
    description: "Assign Advance Payment Branch",
    icon: Building,
    href: "/dashboard/exceptional/finance/edit-pdc-advance-payable-branch"
  },
  {
    title: "Edit PDC Balance Payable Branch",
    description: "Reassign vendor balance payment branch",
    icon: Building,
    href: "/dashboard/exceptional/finance/edit-pdc-balance-payable-branch"
  },
  {
    title: "Edit PDC Vendor/Date/Vehicle",
    description: "Exceptional Operation module",
    icon: Edit3,
    href: "/dashboard/exceptional/operation/edit-pdc-vendor-date-vehicle"
  },
  {
    title: "Cancel PDC Advance Entry",
    description: "Reset advance amount on a PDC",
    icon: XCircle,
    href: "/dashboard/exceptional/finance/cancel-pdc-advance-entry"
  },
  {
    title: "Cancel Multiple PDC Advance Entry",
    description: "Bulk cancel advance entries on PDCs",
    icon: XCircle,
    href: "/dashboard/exceptional/finance/cancel-multiple-pdc-advance-entry"
  },
  {
    title: "Edit Bill Collection Branch",
    description: "Update collection branch on a bill",
    icon: Building,
    href: "/dashboard/exceptional/finance/edit-bill-collection-branch"
  },
  {
    title: "Edit Bill Remark and Bill Address",
    description: "Change remark, bill address & GST for print",
    icon: Edit3,
    href: "/dashboard/exceptional/finance/edit-bill-remark-and-bill-address"
  },
  {
    title: "Edit Bill Amount",
    description: "Override freight and tax totals on a bill",
    icon: DollarSign,
    href: "/dashboard/exceptional/finance/edit-bill-amount"
  },
  {
    title: "Edit Billing Party",
    description: "Exceptional Operation module",
    icon: Users,
    href: "/dashboard/exceptional/operation/edit-billing-party"
  },
  {
    title: "Edit Bill Date",
    description: "Update billing date on a bill",
    icon: Calendar,
    href: "/dashboard/exceptional/finance/edit-bill-date"
  },
  {
    title: "Cancel Bill",
    description: "View / print / cancel bills",
    icon: XCircle,
    href: "/dashboard/finance/customer-billing/view-print-bills"
  },
  {
    title: "Cancel MR",
    description: "View / print / cancel MR",
    icon: XCircle,
    href: "/dashboard/finance/mr-entry/view-print-mr"
  },
  {
    title: "Edit MR Bank Account",
    description: "Update payment mode or bank reference on MR",
    icon: CreditCard,
    href: "/dashboard/exceptional/finance/edit-mr-bank-account"
  },
  {
    title: "Edit Manual document Number",
    description: "Exceptional Operation module",
    icon: FileText,
    href: "/dashboard/exceptional/operation/edit-manual-document-number"
  },
  {
    title: "Edit Voucher Date",
    description: "Override posting date on a voucher",
    icon: Calendar,
    href: "/dashboard/exceptional/finance/edit-voucher-date"
  },
  {
    title: "Edit Cheque No & Date",
    description: "Cheque management hub",
    icon: CreditCard,
    href: "/dashboard/finance/cheque-management"
  },
  {
    title: "Cancel Cheque",
    description: "Cheque management hub",
    icon: XCircle,
    href: "/dashboard/finance/cheque-management"
  },
  {
    title: "Cancel Voucher",
    description: "View / cancel vouchers",
    icon: XCircle,
    href: "/dashboard/finance/vouchers/view-cancel-vouchers"
  },
  {
    title: "Edit Account Head",
    description: "Reclassify account head on a voucher",
    icon: Edit3,
    href: "/dashboard/exceptional/finance/edit-account-head"
  },
  {
    title: "Edit Docket",
    description: "Dockets list",
    icon: FileSpreadsheet,
    href: "/dashboard/operations/dockets"
  },
  {
    title: "Edit Narration",
    description: "Update narration text on a voucher",
    icon: Edit3,
    href: "/dashboard/exceptional/finance/edit-narration"
  },
  {
    title: "Edit Voucher Amount",
    description: "Override amount & TDS on a voucher",
    icon: DollarSign,
    href: "/dashboard/exceptional/finance/edit-voucher-amount"
  },
  {
    title: "Edit PDC Non-Financial to Financial",
    description: "Convert non-financial PDC to financial",
    icon: Edit3,
    href: "/dashboard/exceptional/finance/edit-pdc-non-financial-to-financial"
  },
  {
    title: "Update Vendor PAN NUMBER",
    description: "Vendor master",
    icon: CreditCard,
    href: "/dashboard/masters/vendors"
  },
  {
    title: "Cancel Vendor Invoice",
    description: "Cancel vendor invoice",
    icon: XCircle,
    href: "/dashboard/finance/vouchers/cancel-vendor-invoice"
  },
  {
    title: "Cancel Vendor Payment",
    description: "Cancel vendor payment",
    icon: XCircle,
    href: "/dashboard/finance/vouchers/cancel-vendor-payment"
  },
  {
    title: "Edit Other Bill Amount",
    description: "Other bill entry",
    icon: DollarSign,
    href: "/dashboard/finance/customer-billing/other-bill"
  },
  {
    title: "Update Vendor TDS Aplicable",
    description: "Vendor master",
    icon: FileMinus,
    href: "/dashboard/masters/vendors"
  },
  {
    title: "Edit Dedicated Bill Amount",
    description: "Override dedicated customer bill amount",
    icon: DollarSign,
    href: "/dashboard/exceptional/finance/edit-dedicated-bill-amount"
  }
];

export default function ExceptionalFinanceHubPage() {
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      <WcvRibbonHeader title="Finance" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CARDS.map((card) => (
          <WcvActionCard
            key={card.title}
            title={card.title}
            description={card.description || card.title}
            icon={card.icon}
            href={card.href}
          />
        ))}
      </div>
    </div>
  );
}
