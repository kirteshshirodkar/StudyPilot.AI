
import { prisma } from "@/lib/prisma";

export type NotificationType =
  | "DEADLINE_REMINDER"
  | "DEADLINE_OVERDUE"
  | "STUDY_SESSION_REMINDER"
  | "STUDY_GOAL"
  | "STREAK"
  | "SYSTEM";

interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  actionUrl?: string;
  dedupeKey?: string;
  scheduledFor?: Date;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

/**
 * Creates a notification for a user.
 *
 * Returns null when the dedupeKey already exists.
 * Throws other database errors so callers can handle them.
 */
export async function createNotification(
  input: CreateNotificationInput
) {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        message: input.message,
        type: input.type,
        actionUrl: input.actionUrl,
        dedupeKey: input.dedupeKey,
        scheduledFor: input.scheduledFor,
        deliveredAt: new Date(),
      },
    });

    return notification;
  } catch (error) {
    if (isUniqueConstraintError(error) && input.dedupeKey) {
      return null;
    }

    throw error;
  }
}

/**
 * Creates multiple notifications independently.
 * A failure for one user does not prevent attempts for others.
 */
export async function createNotifications(
  notifications: CreateNotificationInput[]
) {
  const results = await Promise.allSettled(
    notifications.map((notification) =>
      createNotification(notification)
    )
  );

  return {
    created: results.filter(
      (result) =>
        result.status === "fulfilled" && result.value !== null
    ).length,

    duplicates: results.filter(
      (result) =>
        result.status === "fulfilled" && result.value === null
    ).length,

    failed: results.filter(
      (result) => result.status === "rejected"
    ).length,
  };
}
