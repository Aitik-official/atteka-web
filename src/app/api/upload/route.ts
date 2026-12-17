import { NextRequest, NextResponse } from "next/server";
import { storageService } from "@/services/storageService";
import { connectToDatabase } from "@/lib/mongodb";
import { Consignment } from "@/models/Consignment";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const docketNo = formData.get("docketNo") as string;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const cleanDocket = docketNo ? String(docketNo).trim().toUpperCase() : "";
    if (!cleanDocket) {
      return NextResponse.json(
        { error: "Docket No is required — each POD must be linked to a specific docket" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Embed docket in filename so every upload is uniquely tied to that CN
    const original = file.name || "pod.bin";
    const ext = original.includes(".") ? original.slice(original.lastIndexOf(".")) : "";
    const base = original.slice(0, original.length - ext.length) || "pod";
    const uniqueName = `POD_${cleanDocket}_${Date.now()}_${base}${ext}`;

    const uploadResult = await storageService.uploadFile(buffer, uniqueName, file.type);

    const patch = {
      podUrl: uploadResult.fileUrl,
      podFileName: uploadResult.fileName || uniqueName,
      podUploadedAt: new Date().toISOString(),
      status: "DELIVERED"
    };

    await connectToDatabase();
    const updated = await Consignment.findOneAndUpdate(
      { docketNo: cleanDocket },
      { $set: patch },
      { new: true }
    );
    if (!updated) {
      return NextResponse.json(
        { error: `Consignment ${cleanDocket} not found in database` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `POD uploaded for docket ${cleanDocket}`,
      data: {
        ...uploadResult,
        docketNo: cleanDocket,
        fileUrl: uploadResult.fileUrl
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
