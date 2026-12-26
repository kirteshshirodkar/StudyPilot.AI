
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { ensureDatabaseUser } from "@/lib/ensure-user";
import { prisma } from "@/lib/prisma";

// PATCH /api/notifications/read-all
export async function PATCH() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await ensureDatabaseUser(userId);

    const result = await prisma.notification.updateMany({
      where: {
        userId: user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "All notifications marked as read",
      updatedCount: result.count,
    });
  } catch (error) {
    console.error("PATCH read-all notifications error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to mark notifications as read" },
      { status: 500 }
    );
  }
}
