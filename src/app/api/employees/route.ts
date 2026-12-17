import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Employee } from "@/models/Employee";

function normalizePayload(body: any) {
  const accessRaw = body.accessLocationCodes ?? body.locationAccess ?? [];
  const accessLocationCodes = Array.isArray(accessRaw)
    ? accessRaw.map((c: string) => String(c).trim().toUpperCase()).filter(Boolean)
    : String(accessRaw || "")
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);

  return {
    employeeCode: String(body.employeeCode || "").trim().toUpperCase(),
    employeePref: body.employeePref || "",
    employeeName: String(body.employeeName || "").trim().toUpperCase(),
    password: body.password || undefined,
    gender: body.gender || "",
    dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : undefined,
    empStatus: body.empStatus || "ACTIVE",
    qualification: body.qualification || "",
    designation: String(body.designation || "").trim().toUpperCase(),
    isActive: body.isActive !== false && body.employeeActive !== false,
    languageKnown: body.languageKnown || "English",
    managerId: String(body.managerId || "").trim().toUpperCase(),
    managerName: body.managerName || "",
    currentLocationCode: String(body.currentLocationCode || "").trim().toUpperCase(),
    accessLocationCodes,
    dateStartingCurrentLocation: body.dateStartingCurrentLocation
      ? new Date(body.dateStartingCurrentLocation)
      : undefined,
    dateOfJoining: body.dateOfJoining ? new Date(body.dateOfJoining) : undefined,
    dateOfLeaving: body.dateOfLeaving ? new Date(body.dateOfLeaving) : undefined,
    residentialAddress: body.residentialAddress || "",
    email: String(body.email || body.emailId || body.personalEmailId || "").trim().toUpperCase(),
    residentPhoneNo: body.residentPhoneNo || "",
    mobileNo: body.mobileNo || "",
    additionalMobileNo: body.additionalMobileNo || "",
    companyEmailId: String(body.companyEmailId || "").trim().toUpperCase(),
    emailPassword: body.emailPassword || undefined,
    defaultPage: body.defaultPage || "Accounts"
  };
}

export async function GET() {
  try {
    await connectToDatabase();
    const list = await Employee.find().sort({ employeeCode: 1 }).lean();
    return NextResponse.json({ success: true, data: list, source: "db" });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load employees" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const payload = normalizePayload(body);
    if (!payload.employeeCode || !payload.employeeName) {
      return NextResponse.json({ error: "Employee Code and Employee Name are required" }, { status: 400 });
    }

    await connectToDatabase();
    if (payload.managerId && !payload.managerName) {
      const mgr = await Employee.findOne({ employeeCode: payload.managerId });
      if (mgr) payload.managerName = mgr.employeeName;
    }

    const created = await Employee.create(payload);
    return NextResponse.json({ success: true, message: "Employee saved", data: created }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Employee Code already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Failed to save employee" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { _id } = body;
    const payload = normalizePayload(body);
    if (!payload.employeeCode && !_id) {
      return NextResponse.json({ error: "Employee identifier is required" }, { status: 400 });
    }

    await connectToDatabase();
    if (payload.managerId && !payload.managerName) {
      const mgr = await Employee.findOne({ employeeCode: payload.managerId });
      if (mgr) payload.managerName = mgr.employeeName;
    }

    if (!payload.password) delete (payload as any).password;

    const query = _id ? { _id } : { employeeCode: payload.employeeCode };
    const updated = await Employee.findOneAndUpdate(query, { $set: payload }, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "Employee updated", data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update employee" }, { status: 500 });
  }
}
