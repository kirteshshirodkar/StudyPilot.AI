
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import PlannerClient from "@/components/planner/planner-client";

export default async function PlannerPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const user = await ensureDatabaseUser(userId);

  const [initialSessions, subjects] = await Promise.all([
    prisma.plannedStudySession.findMany({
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
        studySession: {
          select: {
            id: true,
            startedAt: true,
            endedAt: true,
            durationSeconds: true,
          },
        },
      },
      orderBy: {
        scheduledStartAt: "asc",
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
    <PlannerClient
      initialSessions={initialSessions}
      subjects={subjects}
    />
  );
}
