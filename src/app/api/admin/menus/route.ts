import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorMessage } from "@/lib/errors";

interface OptionMenuBody {
  id?: string;
  type?: string;
  label?: string;
  description?: string;
  sortOrder?: number | string;
}

export async function GET(req: NextRequest) {
  try {
    return NextResponse.json(db.getOptionMenus());
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as OptionMenuBody;
    const { id, type, label, description, sortOrder } = body;

    if (!type || !label) {
      return NextResponse.json({ error: "Type and label are required." }, { status: 400 });
    }

    const saved = db.saveOptionMenu({
      id: id || `opt_${Date.now()}`,
      type,
      label,
      description: description || "",
      sortOrder: Number(sortOrder) || 1
    });

    return NextResponse.json(saved);
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Id is required." }, { status: 400 });
    }

    const success = db.deleteOptionMenu(id);
    return NextResponse.json({ success });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
