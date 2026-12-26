import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { createNotification } from "@/lib/notifications/notification.service";

// ==========================================
// VALIDATION
// ==========================================

const updateSessionSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),

    description: z.string().max(1000).nullable().optional(),

    subjectId: z.string().nullable().optional(),

    topicId: z.string().nullable().optional(),

    scheduledStartAt: z.string().datetime({ offset: true }).optional(),

    scheduledEndAt: z.string().datetime({ offset: true }).optional(),

    status: z
      .enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "SKIPPED", "CANCELLED"])
      .optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided.",
  });

// ==========================================
// PATCH - UPDATE PLANNED STUDY SESSION
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    // Authentication
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await ensureDatabaseUser(userId);

    const { sessionId } = await params;

    // ==========================================
    // FIND EXISTING SESSION
    // ==========================================

    const existingSession = await prisma.plannedStudySession.findFirst({
      where: {
        id: sessionId,
        userId: user.id,
      },
    });

    if (!existingSession) {
      return NextResponse.json(
        { error: "Planned study session not found." },
        { status: 404 },
      );
    }

    // ==========================================
    // PARSE REQUEST BODY
    // ==========================================

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const validation = updateSessionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid session data.",
          details: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    // ==========================================
    // VALIDATE SCHEDULED DATES
    // ==========================================

    const startAt = data.scheduledStartAt
      ? new Date(data.scheduledStartAt)
      : existingSession.scheduledStartAt;

    const endAt = data.scheduledEndAt
      ? new Date(data.scheduledEndAt)
      : existingSession.scheduledEndAt;

    if (endAt <= startAt) {
      return NextResponse.json(
        {
          error: "End time must be after start time.",
        },
        { status: 400 },
      );
    }

    // ==========================================
    // RESOLVE SUBJECT AND TOPIC
    // ==========================================

    let finalSubjectId =
      data.subjectId !== undefined ? data.subjectId : existingSession.subjectId;

    let finalTopicId =
      data.topicId !== undefined ? data.topicId : existingSession.topicId;

    // If the subject changes without a new topic,
    // clear the previously selected topic.
    if (
      data.subjectId !== undefined &&
      data.topicId === undefined &&
      data.subjectId !== existingSession.subjectId
    ) {
      finalTopicId = null;
    }

    // Validate subject ownership.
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

    // Validate topic ownership and relationship.
    if (finalTopicId) {
      const topic = await prisma.topic.findFirst({
        where: {
          id: finalTopicId,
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

      // Automatically associate the topic's subject.
      if (!finalSubjectId) {
        finalSubjectId = topic.subjectId;
      }
    }

    // ==========================================
    // CHECK OVERLAPPING SESSIONS
    // ==========================================

    const finalStatus = data.status ?? existingSession.status;

    if (finalStatus === "SCHEDULED" || finalStatus === "IN_PROGRESS") {
      const overlappingSession = await prisma.plannedStudySession.findFirst({
        where: {
          userId: user.id,

          id: {
            not: sessionId,
          },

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
    }

    // ==========================================
    // UPDATE COMPLETION TIMESTAMP
    // ==========================================

    let completedAt = existingSession.completedAt;

    if (data.status !== undefined) {
      completedAt =
        data.status === "COMPLETED"
          ? existingSession.status === "COMPLETED"
            ? (existingSession.completedAt ?? new Date())
            : new Date()
          : null;
    }

    // ==========================================
    // UPDATE SESSION
    // ==========================================

    const updatedSession = await prisma.plannedStudySession.update({
      where: {
        id: existingSession.id,
      },

      data: {
        title: data.title ?? existingSession.title,

        description:
          data.description !== undefined
            ? data.description?.trim() || null
            : existingSession.description,

        subjectId: finalSubjectId,
        topicId: finalTopicId,

        scheduledStartAt: startAt,
        scheduledEndAt: endAt,

        status: finalStatus,
        completedAt,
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
    });

    // ==========================================
    // CREATE PLANNER NOTIFICATIONS
    // ==========================================

    const notificationTasks: Promise<unknown>[] = [];

    // 1. SESSION COMPLETED
    if (data.status === "COMPLETED" && existingSession.status !== "COMPLETED") {
      notificationTasks.push(
        createNotification({
          userId: user.id,
          title: "Study session completed! 🎉",
          message: `Great job! You completed "${updatedSession.title}". Keep up the consistency!`,
          type: "SYSTEM",
          actionUrl: "/planner",
          dedupeKey: `planner-session-completed:${sessionId}:${updatedSession.completedAt?.toISOString()}`,
        }),
      );
    }

    // 2. SESSION CANCELLED
    if (data.status === "CANCELLED" && existingSession.status !== "CANCELLED") {
      notificationTasks.push(
        createNotification({
          userId: user.id,
          title: "Study session cancelled",
          message: `Your study session "${updatedSession.title}" has been cancelled.`,
          type: "SYSTEM",
          actionUrl: "/planner",
          dedupeKey: `planner-session-cancelled:${sessionId}:${existingSession.status}`,
        }),
      );
    }

    // 3. SESSION RESCHEDULED
    const scheduleChanged =
      startAt.getTime() !== existingSession.scheduledStartAt.getTime() ||
      endAt.getTime() !== existingSession.scheduledEndAt.getTime();

    if (scheduleChanged) {
      const newStartDate = startAt.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      });

      notificationTasks.push(
        createNotification({
          userId: user.id,
          title: "Study session rescheduled 📅",
          message: `"${updatedSession.title}" has been moved to ${newStartDate}. Check your updated study plan.`,
          type: "SYSTEM",
          actionUrl: "/planner",
          dedupeKey: `planner-session-rescheduled:${sessionId}:${startAt.toISOString()}:${endAt.toISOString()}`,
        }),
      );
    }

    // Execute notifications without affecting the session update.
    const notificationResults = await Promise.allSettled(notificationTasks);

    notificationResults.forEach((result) => {
      if (result.status === "rejected") {
        console.error("PLANNER_UPDATE_NOTIFICATION_ERROR:", result.reason);
      }
    });

    return NextResponse.json({
      success: true,
      message: "Planned study session updated successfully.",
      session: updatedSession,
    });
  } catch (error) {
    console.error("PATCH /api/planner/[sessionId] error:", error);

    return NextResponse.json(
      { error: "Failed to update planned study session." },
      { status: 500 },
    );
  }
}

// ==========================================
// DELETE - DELETE PLANNED STUDY SESSION
// ==========================================

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    // Authentication
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await ensureDatabaseUser(userId);

    const { sessionId } = await params;

    // ==========================================
    // DELETE SESSION
    // ==========================================

    const result = await prisma.plannedStudySession.deleteMany({
      where: {
        id: sessionId,
        userId: user.id,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Planned study session not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Planned study session deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE /api/planner/[sessionId] error:", error);

    return NextResponse.json(
      { error: "Failed to delete planned study session." },
      { status: 500 },
    );
  }
}
