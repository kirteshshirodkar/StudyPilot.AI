
import { auth } from "@clerk/nextjs/server";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";

import DeadlinesClient from "@/components/deadlines/deadlines-client";

export default async function DeadlinesPage() {
  const { userId } = await auth();

  if (!userId) {
    return null;
  }

  const user = await ensureDatabaseUser(userId);

  const [deadlines, subjects] = await Promise.all([
    prisma.deadline.findMany({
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
      },
      orderBy: {
        dueAt: "asc",
      },
    }),

    prisma.subject.findMany({
      where: {
        userId: user.id,
      },
      select: {
        id: true,
        name: true,
        color: true,
        topics: {
          select: {
            id: true,
            title: true,
          },
          orderBy: {
            order: "asc",
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  return (
    <DeadlinesClient
      initialDeadlines={deadlines.map((deadline) => ({
        id: deadline.id,
        title: deadline.title,
        description: deadline.description,
        type: deadline.type,
        status: deadline.status,
        priority: deadline.priority,
        dueAt: deadline.dueAt.toISOString(),
        reminderAt: deadline.reminderAt?.toISOString() ?? null,
        createdAt: deadline.createdAt.toISOString(),
        subject: deadline.subject,
        topic: deadline.topic,
      }))}
      subjects={subjects}
    />
  );
}
