import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICrmActivity extends Document {
  activityCode: string;
  scheduledTime: string;
  scheduledDate?: string;
  title: string;
  activityType: "Operations" | "Finance" | "Delivery" | "Sales" | "Follow-up";
  description: string;
  branch?: string;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED";
  createdAt: Date;
  updatedAt: Date;
}

const CrmActivitySchema = new Schema<ICrmActivity>(
  {
    activityCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    scheduledTime: { type: String, required: true },
    scheduledDate: { type: String, default: "" },
    title: { type: String, required: true, trim: true },
    activityType: {
      type: String,
      enum: ["Operations", "Finance", "Delivery", "Sales", "Follow-up"],
      default: "Operations"
    },
    description: { type: String, default: "" },
    branch: { type: String, default: "ALC1" },
    status: {
      type: String,
      enum: ["SCHEDULED", "COMPLETED", "CANCELLED"],
      default: "SCHEDULED"
    }
  },
  { timestamps: true }
);

export const CrmActivity: Model<ICrmActivity> =
  mongoose.models.CrmActivity || mongoose.model<ICrmActivity>("CrmActivity", CrmActivitySchema);
