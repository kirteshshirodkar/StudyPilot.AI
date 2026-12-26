import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { createNotification } from "@/lib/notifications/notification.service";

// ==========================================
// VALIDATION
// ==========================================

const updateDeadlineSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),

    description: z.string().trim().max(1000).nullable().optional(),

    type: z.enum(["EXAM", "ASSIGNMENT", "OTHER"]).optional(),

    priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),

    status: z.enum(["PENDING", "COMPLETED", "MISSED"]).optional(),

    subjectId: z.string().min(1).nullable().optional(),

    topicId: z.string().min(1).nullable().optional(),

    dueAt: z.string().datetime({ offset: true }).optional(),

    reminderAt: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided.",
  });

// ==========================================
// ROUTE CONTEXT
// ==========================================

type RouteContext = {
  params: Promise<{
    deadlineId: string;
  }>;
};

// ==========================================
// PATCH - UPDATE DEADLINE
// ==========================================

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { deadlineId } = await params;

    if (!deadlineId) {
      return NextResponse.json(
        { error: "Deadline ID is required." },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const validation = updateDeadlineSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Please check your deadline information.",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    const user = await ensureDatabaseUser(userId);

    // ======================================
    // FIND EXISTING DEADLINE
    // ======================================

    const existingDeadline = await prisma.deadline.findFirst({
      where: {
        id: deadlineId,
        userId: user.id,
      },
    });

    if (!existingDeadline) {
      return NextResponse.json(
        { error: "Deadline not found." },
        { status: 404 },
      );
    }

    // ======================================
    // VALIDATE EFFECTIVE SUBJECT
    // ======================================

    let subjectId =
      data.subjectId !== undefined
        ? data.subjectId
        : existingDeadline.subjectId;

    let topicId =
      data.topicId !== undefined ? data.topicId : existingDeadline.topicId;

    if (topicId && data.subjectId !== undefined) {
      // If the subject was explicitly changed,
      // the existing topic may no longer belong to it.
      const topic = await prisma.topic.findFirst({
        where: {
          id: topicId,
          subject: {
            userId: user.id,
          },
        },
        select: {
          id: true,
          subjectId: true,
        },
      });

      if (!topic) {
        return NextResponse.json(
          { error: "Topic not found." },
          { status: 404 },
        );
      }

      if (subjectId !== topic.subjectId) {
        if (data.topicId === undefined) {
          // A changed subject should not retain
          // an unrelated existing topic.
          topicId = null;
        } else {
          return NextResponse.json(
            {
              error: "The selected topic does not belong to this subject.",
            },
            { status: 400 },
          );
        }
      }
    }

    // A topic can be selected without explicitly
    // providing its subject. Derive the relationship.
    if (topicId && data.topicId !== undefined) {
      const topic = await prisma.topic.findFirst({
        where: {
          id: topicId,
          subject: {
            userId: user.id,
          },
        },
        select: {
          id: true,
          subjectId: true,
        },
      });

      if (!topic) {
        return NextResponse.json(
          { error: "Topic not found." },
          { status: 404 },
        );
      }

      if (subjectId && subjectId !== topic.subjectId) {
        return NextResponse.json(
          {
            error: "The selected topic does not belong to this subject.",
          },
          { status: 400 },
        );
      }

      subjectId = topic.subjectId;
    }

    // ======================================
    // VALIDATE SUBJECT OWNERSHIP
    // ======================================

    if (subjectId) {
      const subject = await prisma.subject.findFirst({
        where: {
          id: subjectId,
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

    // ======================================
    // VALIDATE EFFECTIVE DATES
    // ======================================

    const effectiveDueAt = data.dueAt
      ? new Date(data.dueAt)
      : existingDeadline.dueAt;

    const effectiveReminderAt =
      data.reminderAt !== undefined
        ? data.reminderAt
          ? new Date(data.reminderAt)
          : null
        : existingDeadline.reminderAt;

    if (effectiveReminderAt && effectiveReminderAt > effectiveDueAt) {
      return NextResponse.json(
        {
          error: "Reminder cannot be after the deadline.",
        },
        { status: 400 },
      );
    }

    // ======================================
    // UPDATE DEADLINE
    // ======================================

    const result = await prisma.deadline.updateMany({
      where: {
        id: deadlineId,
        userId: user.id,
      },

      data: {
        ...(data.title !== undefined && {
          title: data.title,
        }),

        ...(data.description !== undefined && {
          description: data.description,
        }),

        ...(data.type !== undefined && {
          type: data.type,
        }),

        ...(data.priority !== undefined && {
          priority: data.priority,
        }),

        ...(data.status !== undefined && {
          status: data.status,
        }),

        ...(data.dueAt !== undefined && {
          dueAt: effectiveDueAt,
        }),

        ...(data.reminderAt !== undefined && {
          reminderAt: effectiveReminderAt,
        }),

        subjectId,
        topicId,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Deadline not found." },
        { status: 404 },
      );
    }

    const deadline = await prisma.deadline.findFirst({
      where: {
        id: deadlineId,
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

    // ======================================
    // DEADLINE STATUS NOTIFICATIONS
    // ======================================

    try {
      if (
        data.status === "COMPLETED" &&
        existingDeadline.status !== "COMPLETED"
      ) {
        await createNotification({
          userId: user.id,
          title: "Deadline completed! 🎉",
          message: `Congratulations! You completed "${deadline?.title ?? existingDeadline.title}". Keep up the great work!`,
          type: "SYSTEM",
          actionUrl: "/deadlines",
          dedupeKey: `deadline-completed:${deadlineId}`,
        });
      }

      if (data.status === "PENDING" && existingDeadline.status !== "PENDING") {
        await createNotification({
          userId: user.id,
          title: "Deadline reopened",
          message: `"${deadline?.title ?? existingDeadline.title}" has been marked as pending again.`,
          type: "SYSTEM",
          actionUrl: "/deadlines",
          dedupeKey: `deadline-reopened:${deadlineId}:${Date.now()}`,
        });
      }
    } catch (notificationError) {
      console.error("DEADLINE_STATUS_NOTIFICATION_ERROR:", notificationError);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Deadline updated successfully.",
        deadline,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Update deadline failed:", error);

    return NextResponse.json(
      { error: "Unable to update deadline." },
      { status: 500 },
    );
  }
}

// ==========================================
// DELETE - DELETE DEADLINE
// ==========================================

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { deadlineId } = await params;

    if (!deadlineId) {
      return NextResponse.json(
        { error: "Deadline ID is required." },
        { status: 400 },
      );
    }

    const user = await ensureDatabaseUser(userId);

    const result = await prisma.deadline.deleteMany({
      where: {
        id: deadlineId,
        userId: user.id,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Deadline not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Deadline deleted successfully.",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Delete deadline failed:", error);

    return NextResponse.json(
      { error: "Unable to delete deadline." },
      { status: 500 },
    );
  }
}
