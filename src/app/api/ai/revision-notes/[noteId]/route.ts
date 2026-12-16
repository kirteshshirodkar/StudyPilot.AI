
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";

// ==========================================
// VALIDATION SCHEMA
// ==========================================

const updateRevisionNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1).optional(),
    summary: z.string().trim().max(10000).nullable().optional(),
    difficulty: z
      .enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

type RouteContext = {
  params: Promise<{
    noteId: string;
  }>;
};

// ==========================================
// GET: FETCH INDIVIDUAL REVISION NOTE
// ==========================================

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    // 1. Authenticate user
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 },
      );
    }

    // 2. Get database user
    const user = await ensureDatabaseUser(userId);

    // 3. Get note ID
    const { noteId } = await params;

    // 4. Fetch note with ownership validation
    const revisionNote = await prisma.revisionNote.findFirst({
      where: {
        id: noteId,
        userId: user.id,
      },
      include: {
        subject: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        topic: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    if (!revisionNote) {
      return NextResponse.json(
        {
          success: false,
          message: "Revision note not found",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      revisionNote,
    });
  } catch (error) {
    console.error("GET REVISION NOTE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch revision note",
      },
      { status: 500 },
    );
  }
}

// ==========================================
// PATCH: UPDATE REVISION NOTE
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    // 1. Authenticate user
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 },
      );
    }

    // 2. Get database user
    const user = await ensureDatabaseUser(userId);

    // 3. Get note ID
    const { noteId } = await params;

    // 4. Parse request body
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request body",
        },
        { status: 400 },
      );
    }

    // 5. Validate request body
    const validation = updateRevisionNoteSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid revision note data",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    // 6. Check note ownership
    const existingNote = await prisma.revisionNote.findFirst({
      where: {
        id: noteId,
        userId: user.id,
      },
      select: {
        id: true,
      },
    });

    if (!existingNote) {
      return NextResponse.json(
        {
          success: false,
          message: "Revision note not found",
        },
        { status: 404 },
      );
    }

    // 7. Update revision note
    const updatedNote = await prisma.revisionNote.update({
      where: {
        id: existingNote.id,
      },
      data: validation.data,
      include: {
        subject: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        topic: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Revision note updated successfully",
      revisionNote: updatedNote,
    });
  } catch (error) {
    console.error("UPDATE REVISION NOTE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update revision note",
      },
      { status: 500 },
    );
  }
}

// ==========================================
// DELETE: DELETE REVISION NOTE
// ==========================================

export async function DELETE(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    // 1. Authenticate user
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 },
      );
    }

    // 2. Get database user
    const user = await ensureDatabaseUser(userId);

    // 3. Get note ID
    const { noteId } = await params;

    // 4. Check note ownership
    const existingNote = await prisma.revisionNote.findFirst({
      where: {
        id: noteId,
        userId: user.id,
      },
      select: {
        id: true,
      },
    });

    if (!existingNote) {
      return NextResponse.json(
        {
          success: false,
          message: "Revision note not found",
        },
        { status: 404 },
      );
    }

    // 5. Delete revision note
    await prisma.revisionNote.delete({
      where: {
        id: existingNote.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Revision note deleted successfully",
    });
  } catch (error) {
    console.error("DELETE REVISION NOTE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete revision note",
      },
      { status: 500 },
    );
  }
}
