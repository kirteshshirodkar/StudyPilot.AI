"use client";

import { useEffect, useState } from "react";
import type { ElementType, ReactNode } from "react";
import {
  Activity,
  BookOpen,
  CalendarDays,
  Clock3,
  Flame,
  Loader2,
  RefreshCw,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type StudyTime = {
  hours: number;
  minutes: number;
  totalMinutes: number;
};

type DailyStudy = StudyTime & {
  date: string;
};

type WeeklyStudy = StudyTime & {
  weekStart: string;
};

type TopicTrend = {
  date: string;
  completed: number;
};

type OverviewData = {
  overview: {
    totalStudyTime: StudyTime;
    totalStudySessions: number;
    pomodoroSessions: number;
    completedTopics: number;
    totalSubjects: number;
    currentStreak: number;
    longestStreak: number;
  };
};

type SubjectData = {
  summary: {
    totalSubjects: number;
    totalSubjectStudySeconds: number;
    totalTopics: number;
    completedTopics: number;
  };
  subjects: {
    subjectId: string;
    subjectName: string;
    color: string;
    targetHoursPerWeek: number;
    studyTime: {
      totalSeconds: number;
      hours: number;
      minutes: number;
      totalMinutes: number;
      sessions: number;
      percentage: number;
    };
    topics: {
      total: number;
      completed: number;
      inProgress: number;
      notStarted: number;
      completionPercentage: number;
      remaining: number;
    };
  }[];
};

type ProgressData = {
  dailyStudyTrend: DailyStudy[];
  weeklyStudyTrend: WeeklyStudy[];
  topicCompletionTrend: TopicTrend[];
  studyGoals: {
    daily: {
      targetHours: number;
      targetSeconds: number;
      studiedSeconds: number;
      progressPercentage: number;
      completed: boolean;
    };
    weekly: {
      targetHours: number;
      targetSeconds: number;
      studiedSeconds: number;
      progressPercentage: number;
      completed: boolean;
    };
  };
  productivity: {
    averageDailyStudySeconds: number;
    bestStudyDay: {
      date: string;
      totalSeconds: number;
      totalMinutes: number;
    };
    topicsCompletedLast7Days: number;
  };
};

type AnalyticsState = {
  overview: OverviewData["overview"];
  subjects: SubjectData["subjects"];
  subjectSummary: SubjectData["summary"];
  progress: ProgressData;
};

// ==========================================
// HELPERS
// ==========================================

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;

  return `${hours}h ${minutes}m`;
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getDayLabel(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
  });
}

function getWeekLabel(date: string) {
  return `Week of ${formatDate(date)}`;
}

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  iconStyle,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: ElementType;
  iconStyle: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>

        <div className={`rounded-xl p-2.5 ${iconStyle}`}>
          <Icon size={19} />
        </div>
      </div>

      <h3 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </h3>

      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6">
        <h2 className="font-semibold text-slate-900">{title}</h2>

        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>

      {children}
    </section>
  );
}

function BarChart({
  data,
  labelKey,
  valueKey,
  color = "bg-indigo-500",
}: {
  data: Record<string, string | number>[];
  labelKey: string;
  valueKey: string;
  color?: string;
}) {
  const maxValue = Math.max(...data.map((item) => Number(item[valueKey])), 1);

  return (
    <div className="flex h-52 items-end gap-2 sm:gap-4">
      {data.map((item, index) => {
        const value = Number(item[valueKey]);
        const height = (value / maxValue) * 100;

        return (
          <div
            key={`${String(item[labelKey])}-${index}`}
            className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
          >
            <span className="text-[10px] font-medium text-slate-500 sm:text-xs">
              {value > 0 ? value : ""}
            </span>

            <div className="flex h-36 w-full items-end justify-center">
              <div
                title={`${value} ${valueKey}`}
                className={`w-full max-w-10 rounded-t-lg transition-all duration-500 ${color} ${
                  value === 0 ? "opacity-20" : ""
                }`}
                style={{
                  height: `${Math.max(height, value > 0 ? 4 : 2)}%`,
                }}
              />
            </div>

            <span className="truncate text-[10px] text-slate-500 sm:text-xs">
              {String(item[labelKey])}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function GoalCard({
  title,
  studiedSeconds,
  targetSeconds,
  targetHours,
  percentage,
  completed,
  icon: Icon,
}: {
  title: string;
  studiedSeconds: number;
  targetSeconds: number;
  targetHours: number;
  percentage: number;
  completed: boolean;
  icon: ElementType;
}) {
  const safePercentage = Math.min(100, Math.max(0, percentage));

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
            <Icon size={19} />
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500">
              Target: {targetHours} hours
            </p>
          </div>
        </div>

        {completed && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            Achieved
          </span>
        )}
      </div>

      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-2xl font-bold text-slate-900">
            {formatDuration(studiedSeconds)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            of {formatDuration(targetSeconds)}
          </p>
        </div>

        <span className="text-lg font-semibold text-indigo-600">
          {percentage}%
        </span>
      </div>

      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-indigo-500 transition-all duration-700"
          style={{ width: `${safePercentage}%` }}
        />
      </div>
    </div>
  );
}

// ==========================================
// MAIN ANALYTICS PAGE
// ==========================================

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsState | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchAnalytics() {
    try {
      setLoading(true);
      setError("");

      const [overviewRes, subjectsRes, progressRes] = await Promise.all([
        fetch("/api/analytics/overview", {
          cache: "no-store",
        }),
        fetch("/api/analytics/subjects", {
          cache: "no-store",
        }),
        fetch("/api/analytics/progress", {
          cache: "no-store",
        }),
      ]);

      if (!overviewRes.ok || !subjectsRes.ok || !progressRes.ok) {
        throw new Error("Unable to load analytics data.");
      }

      const [overviewJson, subjectsJson, progressJson] = await Promise.all([
        overviewRes.json(),
        subjectsRes.json(),
        progressRes.json(),
      ]);

      if (
        !overviewJson.success ||
        !subjectsJson.success ||
        !progressJson.success
      ) {
        throw new Error("Invalid analytics response.");
      }

      setAnalytics({
        overview: overviewJson.data.overview,
        subjects: subjectsJson.data.subjects,
        subjectSummary: subjectsJson.data.summary,
        progress: progressJson.data,
      });
    } catch (err) {
      console.error("Analytics dashboard error:", err);

      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAnalytics();
  }, []);

  // ==========================================
  // LOADING STATE
  // ==========================================

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-indigo-600" size={32} />
          <p className="text-sm text-slate-500">
            Preparing your study analytics...
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // ERROR STATE
  // ==========================================

  if (error || !analytics) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
        <Activity size={36} className="text-slate-400" />

        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          Unable to load analytics
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          {error || "Please try again."}
        </p>

        <button
          onClick={fetchAnalytics}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  const { overview, subjects, progress } = analytics;

  const dailyChartData = progress.dailyStudyTrend.map((day) => ({
    label: getDayLabel(day.date),
    minutes: day.totalMinutes,
  }));

  const weeklyChartData = progress.weeklyStudyTrend.map((week) => ({
    label: formatDate(week.weekStart),
    minutes: week.totalMinutes,
  }));

  const topicChartData = progress.topicCompletionTrend.map((day) => ({
    label: getDayLabel(day.date),
    completed: day.completed,
  }));

  const activityDays = progress.dailyStudyTrend;

  // ==========================================
  // DASHBOARD UI
  // ==========================================

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 pb-10">
      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
            <TrendingUp size={16} />
            Your learning insights
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Study Analytics
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Track your study habits, progress and consistency.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {/* OVERVIEW CARDS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total study time"
          value={`${overview.totalStudyTime.hours}h ${overview.totalStudyTime.minutes}m`}
          description="All recorded study sessions"
          icon={Clock3}
          iconStyle="bg-indigo-50 text-indigo-600"
        />

        <StatCard
          title="Study sessions"
          value={overview.totalStudySessions}
          description="Recorded study sessions"
          icon={Zap}
          iconStyle="bg-amber-50 text-amber-600"
        />

        <StatCard
          title="Topics completed"
          value={overview.completedTopics}
          description="Across all your subjects"
          icon={BookOpen}
          iconStyle="bg-emerald-50 text-emerald-600"
        />

        <StatCard
          title="Active subjects"
          value={overview.totalSubjects}
          description="Subjects in your study plan"
          icon={Target}
          iconStyle="bg-sky-50 text-sky-600"
        />
      </div>

      {/* STUDY GOALS */}

      <div>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Study goals</h2>
          <p className="mt-1 text-sm text-slate-500">
            See how close you are to your study targets.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <GoalCard
            title="Daily study goal"
            studiedSeconds={progress.studyGoals.daily.studiedSeconds}
            targetSeconds={progress.studyGoals.daily.targetSeconds}
            targetHours={progress.studyGoals.daily.targetHours}
            percentage={progress.studyGoals.daily.progressPercentage}
            completed={progress.studyGoals.daily.completed}
            icon={Target}
          />

          <GoalCard
            title="Weekly study goal"
            studiedSeconds={progress.studyGoals.weekly.studiedSeconds}
            targetSeconds={progress.studyGoals.weekly.targetSeconds}
            targetHours={progress.studyGoals.weekly.targetHours}
            percentage={progress.studyGoals.weekly.progressPercentage}
            completed={progress.studyGoals.weekly.completed}
            icon={CalendarDays}
          />
        </div>
      </div>

      {/* DAILY AND WEEKLY STUDY TRENDS */}

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard
          title="Daily study activity"
          description="Your study time over the last 7 days, in minutes."
        >
          {dailyChartData.length > 0 ? (
            <BarChart
              data={dailyChartData}
              labelKey="label"
              valueKey="minutes"
            />
          ) : (
            <p className="py-12 text-center text-sm text-slate-400">
              No daily study data available yet.
            </p>
          )}
        </SectionCard>

        <SectionCard
          title="Weekly study activity"
          description="Your study time over the last 8 weeks, in minutes."
        >
          {weeklyChartData.length > 0 ? (
            <BarChart
              data={weeklyChartData}
              labelKey="label"
              valueKey="minutes"
              color="bg-sky-500"
            />
          ) : (
            <p className="py-12 text-center text-sm text-slate-400">
              No weekly study data available yet.
            </p>
          )}
        </SectionCard>
      </div>

      {/* SUBJECT DISTRIBUTION */}

      <SectionCard
        title="Subject-wise study distribution"
        description="Understand how you are distributing your study time."
      >
        {subjects.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Add subjects to see your study distribution.
          </p>
        ) : (
          <div className="space-y-6">
            {subjects.map((subject) => (
              <div key={subject.subjectId}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{
                        backgroundColor: subject.color || "#6366f1",
                      }}
                    />

                    <span className="text-sm font-semibold text-slate-800">
                      {subject.subjectName}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-sm font-semibold text-slate-800">
                      {formatDuration(subject.studyTime.totalSeconds)}
                    </span>

                    <span className="ml-2 text-xs text-slate-400">
                      {subject.studyTime.percentage}%
                    </span>
                  </div>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${subject.studyTime.percentage}%`,
                      backgroundColor: subject.color || "#6366f1",
                    }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>{subject.studyTime.sessions} study sessions</span>

                  <span>
                    {subject.topics.completed}/{subject.topics.total} topics
                    completed
                    {" · "}
                    {subject.topics.completionPercentage}%
                  </span>
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                    style={{
                      width: `${subject.topics.completionPercentage}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* TOPIC COMPLETION TREND */}

      <SectionCard
        title="Topic completion trend"
        description="Number of topics you completed each day over the last 7 days."
      >
        <BarChart
          data={topicChartData}
          labelKey="label"
          valueKey="completed"
          color="bg-emerald-500"
        />

        <div className="mt-5 flex items-center gap-2 text-sm text-slate-500">
          <BookOpen size={16} className="text-emerald-600" />
          <span>
            {progress.productivity.topicsCompletedLast7Days} topics completed in
            the last 7 days.
          </span>
        </div>
      </SectionCard>

      {/* STREAK AND CONSISTENCY */}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-orange-100 bg-gradient-to-br from-orange-50 to-amber-50 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-orange-700">
                Current study streak
              </p>

              <div className="mt-3 flex items-center gap-2">
                <Flame size={32} className="text-orange-500" />

                <span className="text-4xl font-bold text-orange-950">
                  {overview.currentStreak}
                </span>

                <span className="mt-2 text-sm text-orange-700">
                  {overview.currentStreak === 1 ? "day" : "days"}
                </span>
              </div>

              <p className="mt-2 text-sm text-orange-700/80">
                Keep showing up every day!
              </p>
            </div>

            <div className="rounded-2xl bg-white/70 p-4 text-orange-500">
              <Trophy size={28} />
            </div>
          </div>

          <div className="mt-6 border-t border-orange-200/70 pt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-orange-700/70">
              Longest streak
            </p>

            <p className="mt-1 text-xl font-bold text-orange-950">
              {overview.longestStreak} days
            </p>
          </div>
        </div>

        <SectionCard
          title="Your last 7 days"
          description="A day is active when at least one study session was recorded."
        >
          <div className="grid grid-cols-7 gap-2">
            {activityDays.map((day) => {
              const active = day.totalMinutes > 0;

              return (
                <div
                  key={day.date}
                  className="flex flex-col items-center gap-2"
                >
                  <div
                    title={`${formatDate(day.date)}: ${formatDuration(day.totalMinutes * 60)}`}
                    className={`flex aspect-square w-full max-w-12 items-center justify-center rounded-xl ${
                      active
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {active ? (
                      <Zap size={17} />
                    ) : (
                      <span className="text-xs">–</span>
                    )}
                  </div>

                  <span className="text-[10px] text-slate-500 sm:text-xs">
                    {getDayLabel(day.date)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                Average daily study time
              </span>

              <span className="text-sm font-semibold text-slate-800">
                {formatDuration(progress.productivity.averageDailyStudySeconds)}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Best study day</span>

              <span className="text-sm font-semibold text-slate-800">
                {progress.productivity.bestStudyDay.date
                  ? formatDate(progress.productivity.bestStudyDay.date)
                  : "No data"}
              </span>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
