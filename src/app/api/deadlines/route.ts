import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { createNotification } from "@/lib/notifications/notification.service";

// ==========================================
// VALIDATION
// ==========================================

const deadlineSchema = z
  .object({
    title: z.string().trim().min(2).max(120),

    description: z.string().trim().max(1000).nullable().optional(),

    type: z.enum(["EXAM", "ASSIGNMENT", "OTHER"]).default("ASSIGNMENT"),

    priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),

    subjectId: z.string().min(1).nullable().optional(),

    topicId: z.string().min(1).nullable().optional(),

    dueAt: z.string().datetime({ offset: true }),

    reminderAt: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      !data.reminderAt || new Date(data.reminderAt) <= new Date(data.dueAt),
    {
      message: "Reminder cannot be after the deadline.",
      path: ["reminderAt"],
    },
  );

// ==========================================
// GET - FETCH ALL DEADLINES
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await ensureDatabaseUser(userId);

    const searchParams = request.nextUrl.searchParams;

    const status = searchParams.get("status");
    const type = searchParams.get("type");
    const subjectId = searchParams.get("subjectId");

    const validStatuses = ["PENDING", "COMPLETED", "MISSED"];

    const validTypes = ["EXAM", "ASSIGNMENT", "OTHER"];

    if (status && !validStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Invalid deadline status." },
        { status: 400 },
      );
    }

    if (type && !validTypes.includes(type)) {
      return NextResponse.json(
        { error: "Invalid deadline type." },
        { status: 400 },
      );
    }

    const deadlines = await prisma.deadline.findMany({
      where: {
        userId: user.id,

        ...(status && {
          status: status as "PENDING" | "COMPLETED" | "MISSED",
        }),

        ...(type && {
          type: type as "EXAM" | "ASSIGNMENT" | "OTHER",
        }),

        ...(subjectId && { subjectId }),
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
        dueAt: "asc",
      },
    });

    return NextResponse.json(
      {
        success: true,
        count: deadlines.length,
        deadlines,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Fetch deadlines failed:", error);

    return NextResponse.json(
      { error: "Unable to fetch deadlines." },
      { status: 500 },
    );
  }
}

// ==========================================
// POST - CREATE DEADLINE
// ==========================================

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    const validation = deadlineSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Please check your deadline information.",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const user = await ensureDatabaseUser(userId);

    const data = validation.data;

    let subjectId = data.subjectId ?? null;
    const topicId = data.topicId ?? null;

    // ======================================
    // VERIFY SUBJECT OWNERSHIP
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
    // VERIFY TOPIC OWNERSHIP
    // ======================================

    if (topicId) {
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

      // A topic must belong to the selected subject.
      if (subjectId && subjectId !== topic.subjectId) {
        return NextResponse.json(
          {
            error: "The selected topic does not belong to this subject.",
          },
          { status: 400 },
        );
      }

      // Automatically associate the topic's subject.
      subjectId = topic.subjectId;
    }

    // ======================================
    // CREATE DEADLINE
    // ======================================

    const deadline = await prisma.deadline.create({
      data: {
        userId: user.id,

        subjectId,
        topicId,

        title: data.title,
        description: data.description ?? null,

        type: data.type,
        priority: data.priority,

        dueAt: new Date(data.dueAt),

        reminderAt: data.reminderAt ? new Date(data.reminderAt) : null,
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
    // CREATE DEADLINE NOTIFICATION
    // ======================================

    try {
      const dueDate = deadline.dueAt.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      });

      await createNotification({
        userId: user.id,
        title: "New deadline added 📅",
        message: `"${deadline.title}" has been added successfully. Due date: ${dueDate}.`,
        type: "SYSTEM",
        actionUrl: "/deadlines",
        dedupeKey: `deadline-created:${deadline.id}`,
      });
    } catch (notificationError) {
      console.error("DEADLINE_NOTIFICATION_ERROR:", notificationError);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Deadline created successfully.",
        deadline,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Create deadline failed:", error);

    return NextResponse.json(
      { error: "Unable to create deadline." },
      { status: 500 },
    );
  }
}
