import { connectToDatabase } from "@/lib/mongodb";
import { Customer } from "@/models/Customer";
import { CustomerBill } from "@/models/CustomerBill";
import { GstOperation } from "@/models/GstOperation";
import { gstService } from "@/services/gstService";

export type CustomerOption = {
  code: string;
  name: string;
  label: string;
  gstin: string;
};

export function parseIsoDate(s: string | null, fallback: string) {
  if (!s) return fallback;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? fallback : s.slice(0, 10);
}

export function addDaysIso(iso: string, n: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function formatDmy(dInput?: Date | string | null) {
  if (!dInput) return "";
  const d = dInput instanceof Date ? dInput : new Date(dInput);
  if (Number.isNaN(d.getTime())) return String(dInput);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function toIsoDay(dInput?: Date | string | null) {
  if (!dInput) return "";
  const d = dInput instanceof Date ? dInput : new Date(dInput);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** Load real customers from MongoDB. */
export async function listIrnCustomers(): Promise<CustomerOption[]> {
  await connectToDatabase();
  const docs = await Customer.find({ isActive: { $ne: false } })
    .select("customerCode name customerName gstin gstNumber")
    .sort({ name: 1 })
    .lean();

  return (docs as any[]).map((c) => {
    const code = String(c.customerCode || "").trim().toUpperCase();
    const name = String(c.name || c.customerName || "").trim();
    return {
      code,
      name,
      label: `${code} - ${name}`,
      gstin: String(c.gstin || c.gstNumber || "")
    };
  });
}

export function splitBillGst(bill: any) {
  const amount = Number(bill.totalFreight ?? 0);
  const tax = Number(bill.taxAmount ?? 0);
  let igst = Number(bill.igst ?? 0);
  let cgst = Number(bill.cgst ?? 0);
  let sgst = Number(bill.sgst ?? 0);

  if (igst === 0 && cgst === 0 && sgst === 0 && tax > 0) {
    cgst = Number((tax / 2).toFixed(2));
    sgst = Number((tax - cgst).toFixed(2));
  }
  const grossAmount = Number(bill.grandTotal ?? amount + igst + cgst + sgst);
  return { amount, igst, cgst, sgst, grossAmount };
}

export function mapIrnStatus(raw?: string | null): "Pending" | "Generated" | "Failed" {
  const s = String(raw || "").toUpperCase();
  if (s === "GENERATED") return "Generated";
  if (s === "FAILED") return "Failed";
  return "Pending";
}

/** Query real CustomerBill records (Invoices or Credit Notes) from MongoDB for IRN UI screens. */
export async function listBillsForIrn(opts: {
  isCreditNote: boolean;
  from: string;
  to: string;
  showAll: boolean;
  customer: string;
}) {
  await connectToDatabase();
  const query: any = {
    status: { $ne: "CANCELLED" },
    billType: opts.isCreditNote ? "Credit Note" : { $ne: "Credit Note" }
  };
  if (!opts.showAll) {
    const fromD = new Date(opts.from);
    const toD = new Date(opts.to);
    toD.setHours(23, 59, 59, 999);
    query.billDate = { $gte: fromD, $lte: toD };
  }
  if (opts.customer) {
    query.$or = [
      { customerCode: { $regex: opts.customer, $options: "i" } },
      { customerName: { $regex: opts.customer, $options: "i" } }
    ];
  }
  const docs = await CustomerBill.find(query).sort({ billDate: -1 }).limit(300).lean();
  return { docs, source: "db" as const };
}

/** Generate IRN via gstService and persist on CustomerBill + GstOperation. */
export async function generateAndSaveIrn(opts: {
  docNumber: string;
  isCreditNote: boolean;
}) {
  const num = opts.docNumber.trim().toUpperCase();
  if (!num) {
    throw Object.assign(new Error(opts.isCreditNote ? "creditNoteNo required" : "billInvoiceNo required"), {
      status: 400
    });
  }

  await connectToDatabase();
  const bill: any = await CustomerBill.findOne({
    billNumber: num,
    ...(opts.isCreditNote ? { billType: "Credit Note" } : {})
  });

  if (!bill) {
    throw Object.assign(
      new Error(opts.isCreditNote ? "Credit note not found" : "Bill not found"),
      { status: 404 }
    );
  }

  const { amount, igst, cgst, sgst, grossAmount } = splitBillGst(bill);
  const sellerGstin = process.env.GST_NIC_GSTIN || "27AABCA1234F1Z5";
  const buyerGstin = bill.customerGstin || "27AABCA0000A1Z5";

  const gstPayload = {
    Version: "1.1",
    TranDtls: { TaxSch: "GST", SupTyp: "B2B", RegRev: "N", IgstOnIntra: "N" },
    DocDtls: {
      Typ: opts.isCreditNote ? "CRN" : "INV",
      No: bill.billNumber,
      Dt: formatDmy(bill.billDate)
    },
    SellerDtls: {
      Gstin: sellerGstin,
      LglNm: "Ateka Logistics Private Limited",
      Loc: bill.billingBranch || "ALC1"
    },
    BuyerDtls: {
      Gstin: buyerGstin,
      LglNm: `${bill.customerCode} : ${bill.customerName}`,
      Pos: buyerGstin.slice(0, 2) || "27"
    },
    ItemList: [
      {
        SlNo: "1",
        PrdDesc: bill.billType || (opts.isCreditNote ? "FREIGHT INCOME ADJUSTMENT" : "FREIGHT INCOME (TBB)"),
        HsnCd: bill.sacCode || "996511",
        Qty: 1,
        Unit: "OTH",
        TotAmt: amount,
        AssAmt: amount,
        GstRt: Number(bill.gstPercent ?? 5),
        IgstAmt: igst,
        CgstAmt: cgst,
        SgstAmt: sgst,
        TotItemVal: grossAmount
      }
    ],
    ValDtls: {
      AssVal: amount,
      IgstVal: igst,
      CgstVal: cgst,
      SgstVal: sgst,
      TotInvVal: grossAmount
    }
  };

  const irnResult = await gstService.generateIRN({
    billNumber: bill.billNumber,
    billDate: toIsoDay(bill.billDate),
    sellerGstin,
    buyerGstin,
    totalAmount: grossAmount,
    taxAmount: igst + cgst + sgst
  });

  bill.irnDetails = {
    irn: irnResult.irn,
    ackNo: irnResult.ackNo,
    ackDate: new Date(irnResult.ackDate),
    status: "GENERATED",
    isSimulated: irnResult.isSimulated
  };
  await bill.save();

  await GstOperation.create({
    referenceDocNumber: bill.billNumber,
    gstin: buyerGstin,
    operationType: opts.isCreditNote ? "CREDIT_NOTE_IRN" : "E_INVOICE_IRN",
    irnNumber: irnResult.irn,
    ackNumber: irnResult.ackNo,
    status: "GENERATED",
    isSimulated: irnResult.isSimulated,
    responsePayload: { irnResult, gstPayload }
  });

  return {
    billNumber: bill.billNumber,
    irn: irnResult.irn,
    ackNo: irnResult.ackNo,
    ackDate: irnResult.ackDate,
    isSimulated: irnResult.isSimulated,
    message: irnResult.message,
    gstPayload
  };
}
