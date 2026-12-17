import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Vendor } from "@/models/Vendor";

function nextVendorCode(list: { vendorCode?: string }[]) {
  const nums = list
    .map((v) => String(v.vendorCode || "").replace(/\D/g, ""))
    .filter(Boolean)
    .map((n) => Number(n));
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `V${String(next).padStart(5, "0")}`;
}

function normalize(body: any, vendorCode?: string) {
  return {
    vendorCode: String(body.vendorCode || vendorCode || "AUTO").trim().toUpperCase(),
    name: String(body.name || body.vendorName || "").trim().toUpperCase(),
    vendorType: String(body.vendorType || "MARKET").trim(),
    gstNo: String(body.gstNo || "").trim().toUpperCase(),
    pan: String(body.pan || body.panNo || "").trim().toUpperCase(),
    address: body.address || "",
    password: body.password || undefined,
    vendorRating: Number(body.vendorRating) || 1,
    smsAlert: body.smsAlert !== false,
    whatsappAlert: body.whatsappAlert !== false,
    emailAlert: body.emailAlert !== false,
    locationName: body.locationName || "",
    contactPerson: body.contactPerson || "",
    city: body.city || "",
    pincode: body.pincode || body.pinCode || "",
    phone: body.phone || body.mobile || body.contactNo || "",
    email: body.email || body.emailId || "",
    accountNo: body.accountNo || "",
    ifscCode: String(body.ifscCode || "").trim().toUpperCase(),
    bankName: String(body.bankName || "").trim().toUpperCase(),
    bankAccountName: String(body.bankAccountName || body.vendorNameBank || "").trim().toUpperCase(),
    bankBeneficiary: body.bankBeneficiary || body.beneficiary || "",
    autoPay: body.autoPay !== false,
    sec194c6Received: body.sec194c6Received !== false,
    tdsApplicable: body.tdsApplicable !== false,
    tdsRate: Number(body.tdsRate) || 0,
    cancelledChequeCopy: body.cancelledChequeCopy || "",
    panDeclarationCopy: body.panDeclarationCopy || "",
    msmeApplicable: body.msmeApplicable !== false,
    msmeNo: String(body.msmeNo || "").trim().toUpperCase(),
    msmeType: body.msmeType || "Micro",
    remark: body.remark || "",
    approvalStatus: body.approvalStatus || "PENDING",
    isActive: body.isActive !== false && body.active !== false
  };
}

/** Bulk approve / reject */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const codes: string[] = Array.isArray(body.vendorCodes)
      ? body.vendorCodes.map((c: any) => String(c).trim().toUpperCase()).filter(Boolean)
      : [];
    const status = String(body.approvalStatus || "").toUpperCase();
    if (codes.length === 0) {
      return NextResponse.json({ error: "Select at least one vendor" }, { status: 400 });
    }
    if (!["APPROVED", "REJECTED", "PENDING"].includes(status)) {
      return NextResponse.json({ error: "Invalid approval status" }, { status: 400 });
    }

    await connectToDatabase();
    await Vendor.updateMany({ vendorCode: { $in: codes } }, { $set: { approvalStatus: status } });
    return NextResponse.json({
      success: true,
      message: `${codes.length} vendor(s) marked ${status}`,
      count: codes.length
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update vendors" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const status = searchParams.get("status");

    const query: any = {};
    if (status) query.approvalStatus = status.toUpperCase();
    if (search) {
      query.$or = [
        { vendorCode: { $regex: search, $options: "i" } },
        { name: { $regex: search, $options: "i" } },
        { pan: { $regex: search, $options: "i" } },
        { gstNo: { $regex: search, $options: "i" } }
      ];
    }

    const vendors = await Vendor.find(query).sort({ name: 1 }).lean();
    return NextResponse.json({ success: true, count: vendors.length, data: vendors, source: "db" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load vendors" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!String(body.name || body.vendorName || "").trim()) {
      return NextResponse.json({ error: "Vendor Name is required" }, { status: 400 });
    }

    await connectToDatabase();
    const existing = await Vendor.find().select("vendorCode");
    const code =
      body.vendorCode && body.vendorCode !== "AUTO"
        ? String(body.vendorCode).toUpperCase()
        : nextVendorCode(existing);
    const payload = normalize(body, code);
    const created = await Vendor.create(payload);
    return NextResponse.json({ success: true, message: "Vendor saved", data: created }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Vendor Code already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Failed to save vendor" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { _id } = body;
    const payload = normalize(body, body.vendorCode);
    if (!payload.vendorCode && !_id) {
      return NextResponse.json({ error: "Vendor identifier is required" }, { status: 400 });
    }
    if (!payload.password) delete (payload as any).password;

    await connectToDatabase();
    const query = _id ? { _id } : { vendorCode: payload.vendorCode };
    const updated = await Vendor.findOneAndUpdate(query, { $set: payload }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Vendor updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update vendor" }, { status: 500 });
  }
}
