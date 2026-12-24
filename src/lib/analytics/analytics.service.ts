import { prisma } from "@/lib/prisma";

// ==========================================
// TYPES
// ==========================================

function getStartOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatStudyTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  return {
    hours,
    minutes,
    totalMinutes: Math.floor(totalSeconds / 60),
  };
}

// ==========================================
// MAIN ANALYTICS SERVICE
// ==========================================

export async function getAnalyticsOverview(userId: string) {
  const now = new Date();

  const today = getStartOfDay(now);

  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  // Fetch all required analytics data in parallel.
  const [
    studySessions,
    pomodoroSessions,
    completedTopics,
    totalSubjects,
    completedPlannedSessions,
  ] = await Promise.all([
    // Actual recorded study sessions.
    prisma.studySession.findMany({
      where: {
        userId,
        endedAt: {
          not: null,
        },
        durationSeconds: {
          gt: 0,
        },
      },
      select: {
        durationSeconds: true,
        startedAt: true,
        endedAt: true,
        subjectId: true,
      },
      orderBy: {
        startedAt: "asc",
      },
    }),

    // Completed focus sessions.
    prisma.pomodoroSession.count({
      where: {
        userId,
        mode: "FOCUS",
        status: "COMPLETED",
        completed: true,
      },
    }),

    // Completed topics.
    prisma.topic.count({
      where: {
        subject: {
          userId,
        },
        status: "COMPLETED",
      },
    }),

    // Total subjects.
    prisma.subject.count({
      where: {
        userId,
      },
    }),

    // Completed planned sessions.
    prisma.plannedStudySession.count({
      where: {
        userId,
        status: "COMPLETED",
      },
    }),
  ]);

  // ==========================================
  // TOTAL STUDY STATISTICS
  // ==========================================

  const totalStudySeconds = studySessions.reduce(
    (total, session) => total + session.durationSeconds,
    0,
  );

  const totalStudyTime = formatStudyTime(totalStudySeconds);

  const totalStudySessions = studySessions.length;

  // ==========================================
  // DAILY STUDY TIME (LAST 7 DAYS)
  // ==========================================

  const dailyStudyMap = new Map<string, number>();

  for (let i = 0; i < 7; i++) {
    const date = new Date(sevenDaysAgo);
    date.setDate(date.getDate() + i);

    dailyStudyMap.set(getDateKey(date), 0);
  }

  for (const session of studySessions) {
    if (!session.endedAt) continue;

    // Use endedAt for daily attribution because the current
    // Pomodoro API reconstructs startedAt when saving.
    const dateKey = getDateKey(session.endedAt);

    if (dailyStudyMap.has(dateKey)) {
      dailyStudyMap.set(
        dateKey,
        dailyStudyMap.get(dateKey)! + session.durationSeconds,
      );
    }
  }

  const dailyStudyTime = Array.from(dailyStudyMap.entries()).map(
    ([date, seconds]) => ({
      date,
      ...formatStudyTime(seconds),
    }),
  );

  // ==========================================
  // STUDY STREAK
  // ==========================================

  const activeDates = new Set(
    studySessions
      .filter((session) => session.endedAt)
      .map((session) => getDateKey(session.endedAt!)),
  );

  let currentStreak = 0;

  const streakDate = new Date(today);

  // If the student hasn't studied today, allow yesterday
  // to be the start of their current streak.
  if (!activeDates.has(getDateKey(streakDate))) {
    streakDate.setDate(streakDate.getDate() - 1);
  }

  while (activeDates.has(getDateKey(streakDate))) {
    currentStreak++;
    streakDate.setDate(streakDate.getDate() - 1);
  }

  // Longest streak across recorded study activity.
  const sortedDates = Array.from(activeDates).sort();

  let longestStreak = 0;
  let runningStreak = 0;
  let previousDate: Date | null = null;

  for (const dateKey of sortedDates) {
    const currentDate = new Date(`${dateKey}T00:00:00`);

    if (previousDate) {
      const difference =
        (currentDate.getTime() - previousDate.getTime()) /
        (1000 * 60 * 60 * 24);

      runningStreak = difference === 1 ? runningStreak + 1 : 1;
    } else {
      runningStreak = 1;
    }

    longestStreak = Math.max(longestStreak, runningStreak);
    previousDate = currentDate;
  }

  // ==========================================
  // RESPONSE
  // ==========================================

  return {
    overview: {
      totalStudySeconds,
      totalStudyTime,
      totalStudySessions,
      pomodoroSessions,
      completedTopics,
      totalSubjects,
      completedPlannedSessions,
      currentStreak,
      longestStreak,
    },

    dailyStudyTime,
  };
}

export async function getSubjectAnalytics(userId: string) {
  // Fetch subjects, study time and topic statistics in parallel.
  const [subjects, studyTimeBySubject, topicsBySubject] = await Promise.all([
    // All subjects belonging to the user.
    prisma.subject.findMany({
      where: {
        userId,
      },
      select: {
        id: true,
        name: true,
        color: true,
        targetHoursPerWeek: true,
      },
      orderBy: {
        name: "asc",
      },
    }),

    // Actual recorded study time grouped by subject.
    prisma.studySession.groupBy({
      by: ["subjectId"],
      where: {
        userId,
        subjectId: {
          not: null,
        },
        endedAt: {
          not: null,
        },
        durationSeconds: {
          gt: 0,
        },
      },
      _sum: {
        durationSeconds: true,
      },
      _count: {
        _all: true,
      },
    }),

    // Topic counts grouped by subject and status.
    prisma.topic.groupBy({
      by: ["subjectId", "status"],
      where: {
        subject: {
          userId,
        },
      },
      _count: {
        _all: true,
      },
    }),
  ]);

  // ==========================================
  // MAP STUDY TIME BY SUBJECT
  // ==========================================

  const studyTimeMap = new Map(
    studyTimeBySubject.map((item) => [
      item.subjectId,
      {
        totalSeconds: item._sum.durationSeconds ?? 0,
        sessions: item._count._all,
      },
    ]),
  );

  // ==========================================
  // MAP TOPIC PROGRESS BY SUBJECT
  // ==========================================

  const topicProgressMap = new Map<
    string,
    {
      total: number;
      completed: number;
      inProgress: number;
      notStarted: number;
    }
  >();

  for (const item of topicsBySubject) {
    const existing = topicProgressMap.get(item.subjectId) ?? {
      total: 0,
      completed: 0,
      inProgress: 0,
      notStarted: 0,
    };

    const count = item._count._all;

    existing.total += count;

    switch (item.status) {
      case "COMPLETED":
        existing.completed += count;
        break;

      case "IN_PROGRESS":
        existing.inProgress += count;
        break;

      case "NOT_STARTED":
        existing.notStarted += count;
        break;
    }

    topicProgressMap.set(item.subjectId, existing);
  }

  // ==========================================
  // CALCULATE TOTAL SUBJECT-ATTRIBUTED TIME
  // ==========================================

  const totalSubjectStudySeconds = studyTimeBySubject.reduce(
    (total, item) => total + (item._sum.durationSeconds ?? 0),
    0,
  );

  // ==========================================
  // BUILD SUBJECT ANALYTICS
  // ==========================================

  const subjectAnalytics = subjects.map((subject) => {
    const studyStats = studyTimeMap.get(subject.id);

    const topicStats = topicProgressMap.get(subject.id) ?? {
      total: 0,
      completed: 0,
      inProgress: 0,
      notStarted: 0,
    };

    const totalSeconds = studyStats?.totalSeconds ?? 0;

    const studyPercentage =
      totalSubjectStudySeconds > 0
        ? Number(((totalSeconds / totalSubjectStudySeconds) * 100).toFixed(1))
        : 0;

    const topicCompletionPercentage =
      topicStats.total > 0
        ? Number(((topicStats.completed / topicStats.total) * 100).toFixed(1))
        : 0;

    return {
      subjectId: subject.id,
      subjectName: subject.name,
      color: subject.color,

      targetHoursPerWeek: subject.targetHoursPerWeek,

      studyTime: {
        totalSeconds,
        ...formatStudyTime(totalSeconds),
        sessions: studyStats?.sessions ?? 0,
        percentage: studyPercentage,
      },

      topics: {
        total: topicStats.total,
        completed: topicStats.completed,
        inProgress: topicStats.inProgress,
        notStarted: topicStats.notStarted,
        completionPercentage: topicCompletionPercentage,
        remaining: topicStats.total - topicStats.completed,
      },
    };
  });

  // ==========================================
  // RESPONSE
  // ==========================================

  return {
    summary: {
      totalSubjects: subjects.length,

      totalSubjectStudySeconds,

      totalSubjectStudyTime: formatStudyTime(totalSubjectStudySeconds),

      totalTopics: subjectAnalytics.reduce(
        (total, subject) => total + subject.topics.total,
        0,
      ),

      completedTopics: subjectAnalytics.reduce(
        (total, subject) => total + subject.topics.completed,
        0,
      ),
    },

    subjects: subjectAnalytics,
  };
}

export async function getStudyProgressAnalytics(userId: string) {
  const now = new Date();

  // ==========================================
  // DATE HELPERS
  // ==========================================

  const startOfToday = getStartOfDay(now);

  const startOfLast7Days = new Date(startOfToday);
  startOfLast7Days.setDate(startOfLast7Days.getDate() - 6);

  // Monday is the first day of the week.
  const getStartOfWeek = (date: Date) => {
    const result = getStartOfDay(date);
    const day = result.getDay();
    const difference = day === 0 ? 6 : day - 1;

    result.setDate(result.getDate() - difference);
    return result;
  };

  const currentWeekStart = getStartOfWeek(now);

  // Include the current week and previous 7 weeks.
  const eightWeeksAgo = new Date(currentWeekStart);
  eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 49);

  // ==========================================
  // FETCH DATA
  // ==========================================

  const [studySessions, completedTopics, studentProfile] = await Promise.all([
    prisma.studySession.findMany({
      where: {
        userId,
        endedAt: {
          gte: eightWeeksAgo,
          lte: now,
        },
        durationSeconds: {
          gt: 0,
        },
      },
      select: {
        durationSeconds: true,
        endedAt: true,
      },
    }),

    prisma.topic.findMany({
      where: {
        subject: {
          userId,
        },
        status: "COMPLETED",
        completedAt: {
          gte: startOfLast7Days,
          lte: now,
        },
      },
      select: {
        completedAt: true,
      },
    }),

    prisma.studentProfile.findUnique({
      where: {
        userId,
      },
      select: {
        dailyStudyHours: true,
      },
    }),
  ]);

  // ==========================================
  // DAILY STUDY TRENDS - LAST 7 DAYS
  // ==========================================

  const dailyMap = new Map<string, number>();

  for (let i = 0; i < 7; i++) {
    const date = new Date(startOfLast7Days);
    date.setDate(date.getDate() + i);

    dailyMap.set(getDateKey(date), 0);
  }

  // ==========================================
  // WEEKLY STUDY TRENDS - LAST 8 WEEKS
  // ==========================================

  const weeklyMap = new Map<string, number>();

  for (let i = 0; i < 8; i++) {
    const weekStart = new Date(eightWeeksAgo);
    weekStart.setDate(weekStart.getDate() + i * 7);

    weeklyMap.set(getDateKey(weekStart), 0);
  }

  for (const session of studySessions) {
    if (!session.endedAt) continue;

    const duration = session.durationSeconds;

    // Daily aggregation.
    const dayKey = getDateKey(session.endedAt);

    if (dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, dailyMap.get(dayKey)! + duration);
    }

    // Weekly aggregation.
    const weekStart = getStartOfWeek(session.endedAt);
    const weekKey = getDateKey(weekStart);

    if (weeklyMap.has(weekKey)) {
      weeklyMap.set(weekKey, weeklyMap.get(weekKey)! + duration);
    }
  }

  const dailyStudyTrend = Array.from(dailyMap.entries()).map(
    ([date, seconds]) => ({
      date,
      ...formatStudyTime(seconds),
    }),
  );

  const weeklyStudyTrend = Array.from(weeklyMap.entries()).map(
    ([weekStart, seconds]) => ({
      weekStart,
      ...formatStudyTime(seconds),
    }),
  );

  // ==========================================
  // TOPIC COMPLETION TREND - LAST 7 DAYS
  // ==========================================

  const topicCompletionMap = new Map<string, number>();

  for (let i = 0; i < 7; i++) {
    const date = new Date(startOfLast7Days);
    date.setDate(date.getDate() + i);

    topicCompletionMap.set(getDateKey(date), 0);
  }

  for (const topic of completedTopics) {
    if (!topic.completedAt) continue;

    const dateKey = getDateKey(topic.completedAt);

    if (topicCompletionMap.has(dateKey)) {
      topicCompletionMap.set(dateKey, topicCompletionMap.get(dateKey)! + 1);
    }
  }

  const topicCompletionTrend = Array.from(topicCompletionMap.entries()).map(
    ([date, completed]) => ({
      date,
      completed,
    }),
  );

  // ==========================================
  // STUDY GOAL PROGRESS
  // ==========================================

  const dailyGoalHours = studentProfile?.dailyStudyHours ?? 0;
  const dailyGoalSeconds = dailyGoalHours * 3600;

  const weeklyGoalSeconds = dailyGoalSeconds * 7;

  const weeklyStudySeconds = studySessions
    .filter((session) => session.endedAt && session.endedAt >= currentWeekStart)
    .reduce((total, session) => total + session.durationSeconds, 0);

  const todayStudySeconds = studySessions
    .filter((session) => session.endedAt && session.endedAt >= startOfToday)
    .reduce((total, session) => total + session.durationSeconds, 0);

  const dailyGoalPercentage =
    dailyGoalSeconds > 0
      ? Math.min(
          100,
          Number(((todayStudySeconds / dailyGoalSeconds) * 100).toFixed(1)),
        )
      : 0;

  const weeklyGoalPercentage =
    weeklyGoalSeconds > 0
      ? Math.min(
          100,
          Number(((weeklyStudySeconds / weeklyGoalSeconds) * 100).toFixed(1)),
        )
      : 0;

  // ==========================================
  // PRODUCTIVITY SUMMARY
  // ==========================================

  const totalStudySeconds = studySessions.reduce(
    (total, session) => total + session.durationSeconds,
    0,
  );

  const totalDailyStudySeconds = dailyStudyTrend.reduce(
    (total, day) => total + day.totalMinutes * 60,
    0,
  );

  const bestStudyDay = dailyStudyTrend.reduce(
    (best, day) => (day.totalMinutes > best.totalMinutes ? day : best),
    dailyStudyTrend[0],
  );

  return {
    dailyStudyTrend,

    weeklyStudyTrend,

    topicCompletionTrend,

    studyGoals: {
      daily: {
        targetHours: dailyGoalHours,
        targetSeconds: dailyGoalSeconds,
        studiedSeconds: todayStudySeconds,
        progressPercentage: dailyGoalPercentage,
        completed:
          dailyGoalSeconds > 0 && todayStudySeconds >= dailyGoalSeconds,
      },

      weekly: {
        targetHours: dailyGoalHours * 7,
        targetSeconds: weeklyGoalSeconds,
        studiedSeconds: weeklyStudySeconds,
        progressPercentage: weeklyGoalPercentage,
        completed:
          weeklyGoalSeconds > 0 && weeklyStudySeconds >= weeklyGoalSeconds,
      },
    },

    productivity: {
      totalStudySeconds,
      totalStudyTime: formatStudyTime(totalStudySeconds),

      averageDailyStudySeconds: Math.round(totalDailyStudySeconds / 7),

      bestStudyDay: {
        date: bestStudyDay.date,
        totalSeconds: bestStudyDay.totalMinutes * 60,
        totalMinutes: bestStudyDay.totalMinutes,
      },

      topicsCompletedLast7Days: completedTopics.length,
    },
  };
}
