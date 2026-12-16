import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { generateRevisionNotes } from "@/lib/ai/services/revision-notes";

// Validate incoming request data.
const generateRevisionNotesSchema = z.object({
  subjectId: z.string().trim().min(1),
  topicId: z.string().trim().min(1),
  difficulty: z
    .enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
    .default("INTERMEDIATE"),
});


// GET: Fetch all revision notes belonging to the authenticated user
export async function GET(request: NextRequest) {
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

    // 3. Read optional filters
    const { searchParams } = new URL(request.url);

    const subjectId = searchParams.get("subjectId");
    const topicId = searchParams.get("topicId");

    // 4. Fetch revision notes
    const revisionNotes = await prisma.revisionNote.findMany({
      where: {
        userId: user.id,
        ...(subjectId ? { subjectId } : {}),
        ...(topicId ? { topicId } : {}),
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
      orderBy: {
        updatedAt: "desc",
      },
    });

    // 5. Return results
    return NextResponse.json({
      success: true,
      count: revisionNotes.length,
      revisionNotes,
    });
  } catch (error) {
    console.error("GET REVISION NOTES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch revision notes",
      },
      { status: 500 },
    );
  }
}


export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate the user using Clerk.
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

    // 2. Get the corresponding database user.
    const user = await ensureDatabaseUser(userId);

    // 3. Parse and validate request body.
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

    const validation = generateRevisionNotesSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid revision notes request",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { subjectId, topicId, difficulty } = validation.data;

    // 4. Verify that the subject belongs to this user.
    const subject = await prisma.subject.findFirst({
      where: {
        id: subjectId,
        userId: user.id,
      },
      select: {
        id: true,
        name: true,
        description: true,
      },
    });

    if (!subject) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject not found",
        },
        { status: 404 },
      );
    }

    // 5. Verify that the topic belongs to this subject.
    const topic = await prisma.topic.findFirst({
      where: {
        id: topicId,
        subjectId: subject.id,
      },
      select: {
        id: true,
        title: true,
        description: true,
      },
    });

    if (!topic) {
      return NextResponse.json(
        {
          success: false,
          message: "Topic not found in this subject",
        },
        { status: 404 },
      );
    }

    // 6. Retrieve the student's academic level.
    const studentProfile = await prisma.studentProfile.findUnique({
      where: {
        userId: user.id,
      },
      select: {
        academicLevel: true,
      },
    });

    // 7. Generate revision notes using Gemini.
    let generatedNotes;

    try {
      generatedNotes = await generateRevisionNotes({
        subjectName: subject.name,
        subjectDescription: subject.description,
        topicTitle: topic.title,
        topicDescription: topic.description,
        academicLevel: studentProfile?.academicLevel,
        difficulty,
      });
    } catch (error) {
      console.error("GEMINI REVISION NOTES ERROR:", error);

      return NextResponse.json(
        {
          success: false,
          message: "Failed to generate revision notes. Please try again later.",
        },
        { status: 502 },
      );
    }

    // 8. Save the generated notes in PostgreSQL.
    const revisionNote = await prisma.revisionNote.create({
      data: {
        userId: user.id,
        subjectId: subject.id,
        topicId: topic.id,
        title: generatedNotes.title,
        content: generatedNotes.markdownContent,
        summary: generatedNotes.quickSummary,
        difficulty,
      },
    });

    // 9. Return the saved revision notes.
    return NextResponse.json(
      {
        success: true,
        message: "Revision notes generated successfully",
        revisionNote,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("GEMINI REVISION NOTES ERROR:", error);

    const providerError = error as {
      status?: number;
      statusCode?: number;
      headers?: Headers;
    };

    const status = providerError.statusCode ?? providerError.status;

    if (status === 503 || status === 429) {
      const retryAfter = providerError.headers?.get("retry-after") ?? "30";

      return NextResponse.json(
        {
          success: false,
          message:
            status === 503
              ? "AI service is temporarily experiencing high demand. Please try again."
              : "AI generation limit reached. Please try again later.",
          retryAfter: Number(retryAfter),
        },
        {
          status,
          headers: {
            "Retry-After": retryAfter,
          },
        },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate revision notes. Please try again later.",
      },
      { status: 502 },
    );
  }
}
