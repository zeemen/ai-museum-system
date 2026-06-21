import { NextRequest, NextResponse } from "next/server";
import { db, ReviewFeedback } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { stage, score, comment, isApproved, issues } = body;

    if (!stage || score === undefined) {
      return NextResponse.json({ error: "Stage and score are required." }, { status: 400 });
    }

    const newFeedback: ReviewFeedback = {
      id: `fb_${Date.now()}`,
      projectId: id,
      stage,
      score,
      comment: comment || "",
      isApproved: !!isApproved,
      issues: issues || [],
      createdAt: new Date().toISOString()
    };

    db.saveFeedback(newFeedback);

    // If approved, lock the current output
    if (isApproved) {
      const output = db.getOutput(id, stage);
      if (output) {
        output.isLocked = true;
        db.saveOutput(output);
      }
    }

    return NextResponse.json(newFeedback);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
