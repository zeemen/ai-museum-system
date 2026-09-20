import { NextRequest, NextResponse } from "next/server";
import { db, ReviewFeedback } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";

interface FeedbackBody {
  stage?: string;
  score?: number;
  comment?: string;
  isApproved?: boolean;
  issues?: string[];
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProject(id);
    if (auth.denied) return auth.denied;
    const body = (await req.json()) as FeedbackBody;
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
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
