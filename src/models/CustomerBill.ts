import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICustomerBill extends Document {
  billNumber: string;
  billDate: Date;
  customerCode: string;
  customerName: string;
  customerGstin?: string;
  partyAddress?: string;
  destinationAddress?: string;
  city?: string;
  pinCode?: string;
  sacCode?: string;
  gstPercent?: number;
  collectionBranch?: string;
  billingBranch?: string;
  gstBranch?: string;
  remark?: string;
  dateFrom?: string;
  dateTo?: string;
  billType?: string;
  billFormat?: string;
  topsheetNo?: string;
  mrsNo?: string;
  mrsDate?: Date;
  consignments: string[];
  lineItems?: any[];
  customChargeColumns?: any[];
  podAttachments?: { docketNo: string; podUrl: string; podFileName?: string }[];
  preparedBy?: string;
  totalFreight: number;
  taxAmount: number;
  igst?: number;
  cgst?: number;
  sgst?: number;
  grandTotal: number;
  /** Road Carrier / freight bill advances (shown on ARC print format) */
  advanceAmount?: number;
  balanceAmount?: number;
  irnDetails?: {
    irn: string;
    ackNo: string;
    ackDate: Date;
    status: string;
    isSimulated: boolean;
  };
  status: "GENERATED" | "SUBMITTED" | "PAID" | "CANCELLED";
  createdAt: Date;
  updatedAt: Date;
}

const CustomerBillSchema = new Schema<ICustomerBill>(
  {
    billNumber: { type: String, required: true, unique: true },
    billDate: { type: Date, default: Date.now },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerGstin: { type: String },
    partyAddress: { type: String },
    destinationAddress: { type: String },
    city: { type: String },
    pinCode: { type: String },
    sacCode: { type: String, default: "996511" },
    gstPercent: { type: Number, default: 5 },
    collectionBranch: { type: String },
    billingBranch: { type: String },
    gstBranch: { type: String },
    remark: { type: String },
    dateFrom: { type: String },
    dateTo: { type: String },
    billType: { type: String, default: "Freight Bill" },
    billFormat: { type: String, default: "Ateka Logistics Customer Bill Format" },
    topsheetNo: { type: String },
    mrsNo: { type: String },
    mrsDate: { type: Date },
    consignments: [{ type: String }],
    lineItems: [{ type: Schema.Types.Mixed }],
    customChargeColumns: [{ type: Schema.Types.Mixed }],
    podAttachments: [{ type: Schema.Types.Mixed }],
    preparedBy: { type: String },
    totalFreight: { type: Number, required: true },
    taxAmount: { type: Number, required: true },
    igst: { type: Number, default: 0 },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    advanceAmount: { type: Number, default: 0 },
    balanceAmount: { type: Number, default: 0 },
    irnDetails: {
      irn: { type: String },
      ackNo: { type: String },
      ackDate: { type: Date },
      status: { type: String },
      isSimulated: { type: Boolean, default: true }
    },
    status: { type: String, enum: ["GENERATED", "SUBMITTED", "PAID", "CANCELLED"], default: "GENERATED" }
  },
  { timestamps: true }
);

export const CustomerBill: Model<ICustomerBill> =
  mongoose.models.CustomerBill || mongoose.model<ICustomerBill>("CustomerBill", CustomerBillSchema);

