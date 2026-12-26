
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications/notification.service";

export async function GET(request: NextRequest) {
  try {
    // Protect this endpoint from public access.
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const now = new Date();

    // Daily cron: look ahead 26 hours for study sessions.
    const reminderWindowEnd = new Date(
      now.getTime() + 26 * 60 * 60 * 1000
    );

    // ======================================
    // FIND UPCOMING DEADLINE REMINDERS
    // ======================================

    const reminderDeadlines = await prisma.deadline.findMany({
      where: {
        status: "PENDING",
        reminderAt: {
          not: null,
          lte: now,
        },
        dueAt: {
          gte: now,
        },
      },
      select: {
        id: true,
        userId: true,
        title: true,
        type: true,
        dueAt: true,
        reminderAt: true,
      },
    });

    // ======================================
    // FIND OVERDUE DEADLINES
    // ======================================

    const overdueDeadlines = await prisma.deadline.findMany({
      where: {
        status: "PENDING",
        dueAt: {
          lt: now,
        },
      },
      select: {
        id: true,
        userId: true,
        title: true,
        type: true,
        dueAt: true,
      },
    });

    // ======================================
    // FIND UPCOMING STUDY SESSIONS
    // ======================================

    const upcomingSessions =
      await prisma.plannedStudySession.findMany({
        where: {
          status: "SCHEDULED",
          scheduledStartAt: {
            gte: now,
            lte: reminderWindowEnd,
          },
        },
        select: {
          id: true,
          userId: true,
          title: true,
          scheduledStartAt: true,
        },
      });

    // ======================================
    // CREATE DEADLINE REMINDERS
    // ======================================

    const reminderResults = await Promise.allSettled(
      reminderDeadlines.map((deadline) =>
        createNotification({
          userId: deadline.userId,
          title: "Upcoming deadline reminder 📅",
          message: `Your ${deadline.type.toLowerCase()} "${deadline.title}" is approaching. Make sure you're prepared!`,
          type: "DEADLINE_REMINDER",
          actionUrl: "/deadlines",
          dedupeKey: `deadline-reminder:${deadline.id}:${deadline.reminderAt!.toISOString()}`,
        })
      )
    );

    // ======================================
    // CREATE OVERDUE NOTIFICATIONS
    // ======================================

    const overdueResults = await Promise.allSettled(
      overdueDeadlines.map((deadline) =>
        createNotification({
          userId: deadline.userId,
          title: "Deadline overdue ⚠️",
          message: `Your ${deadline.type.toLowerCase()} "${deadline.title}" has passed its due date. Please review its status.`,
          type: "DEADLINE_OVERDUE",
          actionUrl: "/deadlines",
          dedupeKey: `deadline-overdue:${deadline.id}`,
        })
      )
    );

    // ======================================
    // CREATE STUDY SESSION REMINDERS
    // ======================================

    const studySessionResults = await Promise.allSettled(
      upcomingSessions.map((session) => {
        const sessionStart = session.scheduledStartAt.toLocaleString(
          "en-IN",
          {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          }
        );

        return createNotification({
          userId: session.userId,
          title: "Upcoming study session 📚",
          message: `Your study session "${session.title}" starts at ${sessionStart}. Get ready to focus!`,
          type: "STUDY_SESSION_REMINDER",
          actionUrl: "/planner",
          dedupeKey: `study-session-reminder:${session.id}:${session.scheduledStartAt.toISOString()}`,
        });
      })
    );

    // ======================================
    // CALCULATE RESULTS
    // ======================================

    const countCreated = (results: PromiseSettledResult<unknown>[]) =>
      results.filter(
        (result) =>
          result.status === "fulfilled" && result.value !== null
      ).length;

    const countFailed = (results: PromiseSettledResult<unknown>[]) =>
      results.filter((result) => result.status === "rejected").length;

    const remindersCreated = countCreated(reminderResults);
    const overdueCreated = countCreated(overdueResults);
    const studySessionRemindersCreated = countCreated(
      studySessionResults
    );

    const failed =
      countFailed(reminderResults) +
      countFailed(overdueResults) +
      countFailed(studySessionResults);

    const totalChecked =
      reminderDeadlines.length +
      overdueDeadlines.length +
      upcomingSessions.length;

    const totalCreated =
      remindersCreated +
      overdueCreated +
      studySessionRemindersCreated;

    return NextResponse.json({
      success: true,
      message: "Notification cron job completed.",
      data: {
        deadlineReminders: {
          checked: reminderDeadlines.length,
          created: remindersCreated,
        },
        overdueDeadlines: {
          checked: overdueDeadlines.length,
          created: overdueCreated,
        },
        studySessionReminders: {
          checked: upcomingSessions.length,
          created: studySessionRemindersCreated,
        },
        duplicatesSkipped: totalChecked - totalCreated - failed,
        failed,
        executedAt: now.toISOString(),
        studySessionLookaheadHours: 26,
      },
    });
  } catch (error) {
    console.error("NOTIFICATION_CRON_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process scheduled notifications.",
      },
      { status: 500 }
    );
  }
}
