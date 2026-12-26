import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { createNotification } from "@/lib/notifications/notification.service";
// ==========================================
// VALIDATION
// ==========================================

const createSessionSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    description: z.string().max(1000).nullable().optional(),

    subjectId: z.string().nullable().optional(),
    topicId: z.string().nullable().optional(),

    scheduledStartAt: z.string().datetime({ offset: true }),
    scheduledEndAt: z.string().datetime({ offset: true }),
  })
  .refine(
    (data) => new Date(data.scheduledEndAt) > new Date(data.scheduledStartAt),
    {
      message: "End time must be after start time.",
      path: ["scheduledEndAt"],
    },
  );

// ==========================================
// GET - FETCH PLANNED STUDY SESSIONS
// ==========================================

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await ensureDatabaseUser(userId);

    const sessions = await prisma.plannedStudySession.findMany({
      where: {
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
        studySession: {
          select: {
            id: true,
            startedAt: true,
            endedAt: true,
            durationSeconds: true,
          },
        },
      },
      orderBy: {
        scheduledStartAt: "asc",
      },
    });

    return NextResponse.json({
      success: true,
      count: sessions.length,
      sessions,
    });
  } catch (error) {
    console.error("GET /api/planner error:", error);

    return NextResponse.json(
      { error: "Failed to fetch planned study sessions." },
      { status: 500 },
    );
  }
}

// ==========================================
// POST - CREATE PLANNED STUDY SESSION
// ==========================================

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await ensureDatabaseUser(userId);

    // Parse request body
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    // Validate request data
    const validation = createSessionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid session data.",
          details: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const {
      title,
      description,
      subjectId: requestedSubjectId,
      topicId,
      scheduledStartAt,
      scheduledEndAt,
    } = validation.data;

    const startAt = new Date(scheduledStartAt);
    const endAt = new Date(scheduledEndAt);

    // ==========================================
    // VALIDATE SUBJECT OWNERSHIP
    // ==========================================

    let finalSubjectId = requestedSubjectId || null;

    if (finalSubjectId) {
      const subject = await prisma.subject.findFirst({
        where: {
          id: finalSubjectId,
          userId: user.id,
        },
        select: {
          id: true,
        },
      });

      if (!subject) {
        return NextResponse.json(
          { error: "Subject not found." },
          { status: 404 },
        );
      }
    }

    // ==========================================
    // VALIDATE TOPIC OWNERSHIP
    // ==========================================

    if (topicId) {
      const topic = await prisma.topic.findFirst({
        where: {
          id: topicId,
        },
        include: {
          subject: {
            select: {
              id: true,
              userId: true,
            },
          },
        },
      });

      if (!topic || topic.subject.userId !== user.id) {
        return NextResponse.json(
          { error: "Topic not found." },
          { status: 404 },
        );
      }

      if (finalSubjectId && finalSubjectId !== topic.subjectId) {
        return NextResponse.json(
          {
            error:
              "The selected topic does not belong to the selected subject.",
          },
          { status: 400 },
        );
      }

      // Automatically associate the topic's subject
      if (!finalSubjectId) {
        finalSubjectId = topic.subjectId;
      }
    }

    // ==========================================
    // CHECK SCHEDULE OVERLAPPING
    // ==========================================

    const overlappingSession = await prisma.plannedStudySession.findFirst({
      where: {
        userId: user.id,

        status: {
          in: ["SCHEDULED", "IN_PROGRESS"],
        },

        scheduledStartAt: {
          lt: endAt,
        },

        scheduledEndAt: {
          gt: startAt,
        },
      },
      select: {
        id: true,
        title: true,
        scheduledStartAt: true,
        scheduledEndAt: true,
      },
    });

    if (overlappingSession) {
      return NextResponse.json(
        {
          error: "This session overlaps with another scheduled session.",
          conflictingSession: overlappingSession,
        },
        { status: 409 },
      );
    }

    // ==========================================
    // CREATE PLANNED SESSION
    // ==========================================

    const session = await prisma.plannedStudySession.create({
      data: {
        userId: user.id,
        title,
        description: description?.trim() || null,

        subjectId: finalSubjectId,
        topicId: topicId || null,

        scheduledStartAt: startAt,
        scheduledEndAt: endAt,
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

    try {
      const startDate = session.scheduledStartAt.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      });

      await createNotification({
        userId: user.id,
        title: "Study session scheduled 📚",
        message: `"${session.title}" has been scheduled for ${startDate}. Get ready to focus!`,
        type: "SYSTEM",
        actionUrl: "/planner",
        dedupeKey: `planner-session-created:${session.id}`,
      });
    } catch (notificationError) {
      console.error("PLANNER_CREATE_NOTIFICATION_ERROR:", notificationError);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Study session scheduled successfully.",
        session,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/planner error:", error);

    return NextResponse.json(
      { error: "Failed to create planned study session." },
      { status: 500 },
    );
  }
}
