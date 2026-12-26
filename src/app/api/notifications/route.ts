import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ensureDatabaseUser } from "@/lib/ensure-user";
import { prisma } from "@/lib/prisma";

const createNotificationSchema = z.object({
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(5000),
  type: z.enum([
    "DEADLINE_REMINDER",
    "DEADLINE_OVERDUE",
    "STUDY_SESSION_REMINDER",
    "STUDY_GOAL",
    "STREAK",
    "SYSTEM",
  ]),
  actionUrl: z
    .string()
    .max(500)
    .refine(
      (value) => value.startsWith("/") && !value.startsWith("//"),
      "Action URL must be a relative application path.",
    )
    .optional(),
  dedupeKey: z.string().trim().min(1).max(191).optional(),
});

// GET /api/notifications
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const user = await ensureDatabaseUser(userId);

    const searchParams = request.nextUrl.searchParams;

    const page = Math.max(1, Number(searchParams.get("page")) || 1);

    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit")) || 20),
    );

    const status = searchParams.get("status") || "all";
    const type = searchParams.get("type") || "all";
    const search = searchParams.get("search")?.trim() || "";

    const notificationTypes = [
      "DEADLINE_REMINDER",
      "DEADLINE_OVERDUE",
      "STUDY_SESSION_REMINDER",
      "STUDY_GOAL",
      "STREAK",
      "SYSTEM",
    ] as const;

    const validType = notificationTypes.find(
      (notificationType) => notificationType === type,
    );

    const where = {
      userId: user.id,

      ...(status === "unread" ? { isRead: false } : {}),
      ...(status === "read" ? { isRead: true } : {}),

      ...(validType ? { type: validType } : {}),

      ...(search
        ? {
            OR: [
              {
                title: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                message: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.notification.count({ where }),

      prisma.notification.count({
        where: {
          userId: user.id,
          isRead: false,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET notifications error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch notifications" },
      { status: 500 },
    );
  }
}

// POST /api/notifications
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const user = await ensureDatabaseUser(userId);

    const body = await request.json();
    const validation = createNotificationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid notification data",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const notification = await prisma.notification.create({
      data: {
        userId: user.id,
        ...validation.data,
        deliveredAt: new Date(),
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Notification created successfully",
        data: notification,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST notification error:", error);

    // Prisma unique constraint error (duplicate dedupeKey)
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { success: false, message: "Duplicate notification" },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create notification" },
      { status: 500 },
    );
  }
}
