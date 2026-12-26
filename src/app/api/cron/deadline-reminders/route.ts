
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications/notification.service";

export async function GET(request: NextRequest) {
  try {
    // Protect this endpoint from public access.
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (
      !cronSecret ||
      authHeader !== `Bearer ${cronSecret}`
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const now = new Date();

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
    // CREATE UPCOMING REMINDERS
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

    const countCreated = (results: PromiseSettledResult<unknown>[]) =>
      results.filter(
        (result) =>
          result.status === "fulfilled" && result.value !== null
      ).length;

    const countFailed = (results: PromiseSettledResult<unknown>[]) =>
      results.filter((result) => result.status === "rejected").length;

    const remindersCreated = countCreated(reminderResults);
    const overdueCreated = countCreated(overdueResults);

    const failed =
      countFailed(reminderResults) +
      countFailed(overdueResults);

    return NextResponse.json({
      success: true,
      message: "Deadline reminder job completed.",
      data: {
        remindersChecked: reminderDeadlines.length,
        remindersCreated,
        overdueChecked: overdueDeadlines.length,
        overdueCreated,
        duplicatesSkipped:
          reminderDeadlines.length +
          overdueDeadlines.length -
          remindersCreated -
          overdueCreated -
          failed,
        failed,
        executedAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error("DEADLINE_REMINDER_CRON_ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process deadline reminders.",
      },
      { status: 500 }
    );
  }
}
