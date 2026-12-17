import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICrmLead extends Document {
  leadCode: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  email?: string;
  origin: string;
  destination: string;
  estimatedWeight?: string;
  inquiryDate?: string;
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "LOST";
  source?: string;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CrmLeadSchema = new Schema<ICrmLead>(
  {
    leadCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    origin: { type: String, default: "" },
    destination: { type: String, default: "" },
    estimatedWeight: { type: String, default: "" },
    inquiryDate: { type: String, default: "" },
    status: {
      type: String,
      enum: ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"],
      default: "NEW"
    },
    source: { type: String, default: "Inbox" },
    remarks: { type: String, default: "" }
  },
  { timestamps: true }
);

export const CrmLead: Model<ICrmLead> =
  mongoose.models.CrmLead || mongoose.model<ICrmLead>("CrmLead", CrmLeadSchema);
