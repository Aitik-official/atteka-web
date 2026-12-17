import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Consignment } from "@/models/Consignment";
import { DocketNumber } from "@/models/DocketNumber";

function numericSuffix(docketNo: string): number | null {
  const digits = String(docketNo || "").replace(/\D/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

function inNumberRange(docketNo: string, from: number, to: number, sequenceNo?: number) {
  if (typeof sequenceNo === "number" && sequenceNo >= from && sequenceNo <= to) return true;
  const full = numericSuffix(docketNo);
  if (full !== null && full >= from && full <= to) return true;
  const m = String(docketNo || "").match(/(\d+)$/);
  if (m) {
    const tail = m[1];
    for (const len of [4, 5, 6]) {
      if (tail.length >= len) {
        const sub = Number(tail.slice(-len));
        if (sub >= from && sub <= to) return true;
      }
    }
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const location = String(body.location || "").trim();
    const fromRaw = String(body.from ?? "").trim();
    const toRaw = String(body.to ?? "").trim();

    if (!location || /select/i.test(location)) {
      return NextResponse.json({ error: "Please select Location" }, { status: 400 });
    }

    const from = Number(fromRaw);
    const to = Number(toRaw);

    if (!Number.isFinite(from) || !Number.isFinite(to)) {
      return NextResponse.json({ error: "Enter valid CN From / To numbers" }, { status: 400 });
    }
    if (from <= 0 || to <= 0) {
      return NextResponse.json({ error: "CN From / To must be greater than 0" }, { status: 400 });
    }
    if (to < from) {
      return NextResponse.json({ error: "CN To must be greater than or equal to From" }, { status: 400 });
    }
    if (to - from + 1 > 200) {
      return NextResponse.json({ error: "Maximum 200 CN numbers per print job" }, { status: 400 });
    }

    const branchCode = location.includes("-")
      ? location.split("-").pop()?.trim().toUpperCase() || "ALC1"
      : "ALC1";

    await connectToDatabase();
    const [cns, stock] = await Promise.all([
      Consignment.find({
        bookingBranch: { $regex: `^${branchCode}$`, $options: "i" },
        status: { $ne: "CANCELLED" }
      })
        .select("docketNo")
        .sort({ docketNo: 1 })
        .lean(),
      DocketNumber.find({
        $or: [{ branchCode }, { branchCode: { $exists: false } }, { branchCode: "" }]
      })
        .select("docketNo sequenceNo")
        .sort({ sequenceNo: 1 })
        .lean()
    ]);

    const matched = new Set<string>();
    for (const c of cns as any[]) {
      if (inNumberRange(c.docketNo, from, to)) matched.add(String(c.docketNo));
    }
    for (const d of stock as any[]) {
      if (inNumberRange(d.docketNo, from, to, d.sequenceNo)) matched.add(String(d.docketNo));
    }

    const cnList = Array.from(matched).sort().slice(0, 200);
    if (cnList.length === 0) {
      return NextResponse.json(
        {
          error: `No booked CNs or allocated docket numbers found between ${from} and ${to} for branch ${branchCode}`
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      source: "db",
      message: `${cnList.length} CN number(s) ready for Dot-Matrix print`,
      meta: {
        location,
        branchCode,
        from,
        to,
        count: cnList.length,
        printedAt: new Date().toLocaleString("en-GB"),
        jobRef: `CNPR-${Date.now().toString().slice(-8)}`
      },
      data: cnList
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Print failed" }, { status: 500 });
  }
}
