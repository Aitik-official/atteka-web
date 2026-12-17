import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { Consignment } from "@/models/Consignment";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const cleanId = (params.id || "").trim().toUpperCase();

  try {
    await connectToDatabase();

    // Safely query: check if params.id is a valid ObjectId before searching _id to prevent CastError
    const query = mongoose.Types.ObjectId.isValid(params.id)
      ? { $or: [{ _id: params.id }, { docketNo: cleanId }] }
      : { docketNo: cleanId };

    const doc = await Consignment.findOne(query);
    if (!doc) {
      return NextResponse.json({ error: "Consignment not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: doc });
  } catch (err: any) {
    console.error("Consignment fetch error:", err.message);
    return NextResponse.json({ error: err.message || "Failed to fetch consignment" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const cleanId = (params.id || "").trim().toUpperCase();

  try {
    const body = await req.json();
    await connectToDatabase();

    const query = mongoose.Types.ObjectId.isValid(params.id)
      ? { $or: [{ _id: params.id }, { docketNo: cleanId }] }
      : { docketNo: cleanId };

    const updatedDoc = await Consignment.findOneAndUpdate(
      query,
      { $set: { ...body, updatedAt: new Date() } },
      { new: true, runValidators: true }
    );

    if (!updatedDoc) {
      return NextResponse.json({ error: "Consignment not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updatedDoc });
  } catch (err: any) {
    console.error("Consignment update error:", err.message);
    return NextResponse.json({ error: err.message || "Failed to update consignment" }, { status: 500 });
  }
}
