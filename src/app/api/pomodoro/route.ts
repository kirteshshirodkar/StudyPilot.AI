import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { createNotification } from "@/lib/notifications/notification.service";

const completeSchema = z.object({
  mode: z.literal("FOCUS"),
  plannedDurationSeconds: z.number().int().positive().max(7200),
  subjectId: z.string().cuid().nullable().optional(),
  topicId: z.string().cuid().nullable().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const dbUser = await ensureDatabaseUser(userId);
    const body = await request.json();

    const validation = completeSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid completed focus session details.",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { plannedDurationSeconds, subjectId, topicId } = validation.data;

    if (topicId && !subjectId) {
      return NextResponse.json(
        {
          success: false,
          message: "A subject is required when selecting a topic.",
        },
        { status: 400 },
      );
    }

    if (subjectId) {
      const subject = await prisma.subject.findFirst({
        where: {
          id: subjectId,
          userId: dbUser.id,
        },
        select: { id: true },
      });

      if (!subject) {
        return NextResponse.json(
          { success: false, message: "Subject not found." },
          { status: 404 },
        );
      }
    }

    if (topicId) {
      const topic = await prisma.topic.findFirst({
        where: {
          id: topicId,
          subjectId: subjectId!,
          subject: {
            userId: dbUser.id,
          },
        },
        select: { id: true },
      });

      if (!topic) {
        return NextResponse.json(
          { success: false, message: "Topic not found for this subject." },
          { status: 404 },
        );
      }
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const studySession = await tx.studySession.create({
        data: {
          userId: dbUser.id,
          subjectId: subjectId ?? null,
          topicId: topicId ?? null,
          startedAt: new Date(now.getTime() - plannedDurationSeconds * 1000),
          endedAt: now,
          durationSeconds: plannedDurationSeconds,
        },
      });

      const pomodoroSession = await tx.pomodoroSession.create({
        data: {
          userId: dbUser.id,
          subjectId: subjectId ?? null,
          topicId: topicId ?? null,
          studySessionId: studySession.id,
          mode: "FOCUS",
          status: "COMPLETED",
          plannedDurationSeconds,
          elapsedSeconds: plannedDurationSeconds,
          completed: true,
          startedAt: studySession.startedAt,
          endedAt: now,
        },
      });

      return { studySession, pomodoroSession };
    });

    // Create a notification after the focus session is saved.
    try {
      const durationMinutes = Math.round(plannedDurationSeconds / 60);

      await createNotification({
        userId: dbUser.id,
        title: "Focus session completed! 🎉",
        message: `Great work! You completed a ${durationMinutes}-minute focus session. Keep building your study streak!`,
        type: "SYSTEM",
        actionUrl: "/focus",
        dedupeKey: `pomodoro-focus:${result.pomodoroSession.id}:completed`,
      });
    } catch (notificationError) {
      // Do not fail the completed Pomodoro session if notification creation fails.
      console.error("POMODORO_NOTIFICATION_ERROR:", notificationError);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Focus session completed and saved.",
        session: result.pomodoroSession,
        studySession: result.studySession,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POMODORO_COMPLETE_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to save completed focus session.",
      },
      { status: 500 },
    );
  }
}
