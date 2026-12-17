import mongoose, { Schema, Document, Model } from "mongoose";

export interface IEmailConfig extends Document {
  configKey: string;
  hostName: string;
  portNo: string;
  updatedAt: Date;
}

const EmailConfigSchema = new Schema<IEmailConfig>(
  {
    configKey: { type: String, required: true, unique: true, default: "DEFAULT" },
    hostName: { type: String, default: "" },
    portNo: { type: String, default: "" }
  },
  { timestamps: true }
);

export const EmailConfig: Model<IEmailConfig> =
  mongoose.models.EmailConfig || mongoose.model<IEmailConfig>("EmailConfig", EmailConfigSchema);
