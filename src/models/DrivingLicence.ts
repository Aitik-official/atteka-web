import mongoose, { Schema, Document, Model } from "mongoose";

export interface IDrivingLicence extends Document {
  fullName: string;
  licence: string;
  licenceValidFrom?: string;
  licenceValidTo?: string;
  dateOfBirth?: string;
  address1?: string;
  address2?: string;
  address3?: string;
  profilePicture?: string;
  vehicleClasses?: string;
  rto?: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

const DrivingLicenceSchema = new Schema<IDrivingLicence>(
  {
    fullName: { type: String, required: true, uppercase: true, trim: true },
    licence: { type: String, required: true, unique: true, uppercase: true, trim: true },
    licenceValidFrom: { type: String, default: "" },
    licenceValidTo: { type: String, default: "" },
    dateOfBirth: { type: String, default: "" },
    address1: { type: String, default: "" },
    address2: { type: String, default: "" },
    address3: { type: String, default: "" },
    profilePicture: { type: String, default: "" },
    vehicleClasses: { type: String, default: "LMV" },
    rto: { type: String, default: "" },
    status: { type: String, default: "ACTIVE" }
  },
  { timestamps: true }
);

export const DrivingLicence: Model<IDrivingLicence> =
  mongoose.models.DrivingLicence ||
  mongoose.model<IDrivingLicence>("DrivingLicence", DrivingLicenceSchema);
