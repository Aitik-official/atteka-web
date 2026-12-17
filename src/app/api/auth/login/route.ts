import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";
import { signToken, verifyPassword, getAuthCookieName } from "@/lib/auth";
import { LoginSchema } from "@/lib/validations";
import { normalizeRole } from "@/lib/rbacPolicy";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { username, password } = parsed.data;
    const cleanUsername = username.trim().toUpperCase();

    const officeUser = (process.env.ATEKA_OFFICE_USER || "office").trim().toUpperCase();
    const officePass = process.env.ATEKA_OFFICE_PASSWORD || "atteka-office";

    let sessionUser: {
      userId: string;
      name: string;
      role: string;
      branchCode: string;
      operatingLocation?: string;
      financialYear: string;
    } | null = null;

    // 1) Office login from environment config
    if (cleanUsername === officeUser && password === officePass) {
      sessionUser = {
        userId: "OFFICE",
        name: "ATEKA TMS OFFICE",
        role: "ADMIN",
        branchCode: "MUM",
        operatingLocation: "HEAD OFFICE",
        financialYear: "2026-2027"
      };
    }

    // 2) MongoDB user authentication
    if (!sessionUser) {
      await connectToDatabase();
      const dbUser = await User.findOne({ userId: cleanUsername, isActive: { $ne: false } });
      if (dbUser && dbUser.passwordHash && verifyPassword(password, dbUser.passwordHash)) {
        sessionUser = {
          userId: dbUser.userId,
          name: dbUser.name,
          role: normalizeRole(dbUser.role),
          branchCode: dbUser.branchCode || "MUM",
          operatingLocation: dbUser.operatingLocation,
          financialYear: dbUser.financialYear || "2026-2027"
        };
      }
    }

    if (!sessionUser) {
      return NextResponse.json({ error: "Invalid Login ID or Password." }, { status: 401 });
    }

    const sessionPayload = {
      userId: String(sessionUser.userId).toUpperCase(),
      name: sessionUser.name,
      role: normalizeRole(sessionUser.role),
      branchCode: sessionUser.branchCode || "MUM",
      financialYear: sessionUser.financialYear || "2026-2027"
    };

    const token = signToken(sessionPayload);
    const response = NextResponse.json({
      success: true,
      user: sessionPayload,
      redirectUrl: "/dashboard"
    });

    response.cookies.set(getAuthCookieName(), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12
    });

    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
