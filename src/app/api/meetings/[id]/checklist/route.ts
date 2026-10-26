// POST   /api/meetings/:id/checklist — Removed (checklist feature deleted)
// PATCH  /api/meetings/:id/checklist — Removed (checklist feature deleted)
// DELETE /api/meetings/:id/checklist — Removed (checklist feature deleted)

import { handler } from "@/server/http";
import { NextResponse } from "next/server";
import { z } from "zod";

// Stub schemas to satisfy imports (feature removed)
export const addChecklistItemSchema = z.object({ text: z.string() });
export const checklistToggleSchema = z.object({ itemId: z.string(), isDone: z.boolean() });

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, { params }: Params) => {
  return NextResponse.json({ error: "Checklist feature has been removed" }, { status: 410 });
});

export const PATCH = handler(async (_req: Request, { params }: Params) => {
  return NextResponse.json({ error: "Checklist feature has been removed" }, { status: 410 });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  return NextResponse.json({ error: "Checklist feature has been removed" }, { status: 410 });
});
