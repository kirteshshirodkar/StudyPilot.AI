"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  Sparkles,
  X,
  BookOpen,
  Loader2,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type SessionStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "SKIPPED"
  | "CANCELLED";

type Subject = {
  id: string;
  name: string;
  color: string;
  topics: {
    id: string;
    title: string;
  }[];
};

type PlannedSession = {
  id: string;
  title: string;
  description: string | null;
  scheduledStartAt: string | Date;
  scheduledEndAt: string | Date;
  status: SessionStatus;
  completedAt: string | Date | null;

  subject: {
    id: string;
    name: string;
    color: string;
  } | null;

  topic: {
    id: string;
    title: string;
  } | null;

  studySession: {
    id: string;
    startedAt: string | Date;
    endedAt: string | Date | null;
    durationSeconds: number;
  } | null;
};

type PlannerClientProps = {
  initialSessions: PlannedSession[];
  subjects: Subject[];
};

// ==========================================
// CONSTANTS
// ==========================================

const START_HOUR = 7;
const END_HOUR = 24;

const HOUR_HEIGHT = 72;
const MINUTE_HEIGHT = HOUR_HEIGHT / 60;

const TOTAL_HOURS = END_HOUR - START_HOUR;

const DAY_HEIGHT = TOTAL_HOURS * HOUR_HEIGHT;

// ==========================================
// DATE HELPERS
// ==========================================

function getMonday(date: Date) {
  const result = new Date(date);

  result.setHours(0, 0, 0, 0);

  const day = result.getDay();

  const difference = day === 0 ? -6 : 1 - day;

  result.setDate(result.getDate() + difference);

  return result;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);

  result.setDate(result.getDate() + days);

  return result;
}

function isSameDay(date1: Date, date2: Date) {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatWeekRange(start: Date, end: Date) {
  const startText = start.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

  const endText = end.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return `${startText} – ${endText}`;
}

function getSessionPosition(session: PlannedSession) {
  const start = new Date(session.scheduledStartAt);
  const end = new Date(session.scheduledEndAt);

  const startMinutes = start.getHours() * 60 + start.getMinutes();

  const endMinutes = end.getHours() * 60 + end.getMinutes();

  const top = (startMinutes - START_HOUR * 60) * MINUTE_HEIGHT;

  const duration = endMinutes - startMinutes;

  const height = Math.max(duration * MINUTE_HEIGHT, 32);

  return {
    top,
    height,
  };
}

function toDateTimeLocal(value: string | Date) {
  const date = new Date(value);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function PlannerClient({
  initialSessions,
  subjects,
}: PlannerClientProps) {
  const [sessions, setSessions] = useState<PlannedSession[]>(initialSessions);

  const [currentWeek, setCurrentWeek] = useState(() => getMonday(new Date()));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [selectedSession, setSelectedSession] = useState<PlannedSession | null>(
    null,
  );

  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subjectId: "",
    topicId: "",
    scheduledStartAt: "",
    scheduledEndAt: "",
  });

  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // ==========================================
  // WEEK CALCULATION
  // ==========================================

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => addDays(currentWeek, index));
  }, [currentWeek]);

  const weekEnd = weekDays[6];

  const today = new Date();

  const availableTopics = useMemo(() => {
    const selectedSubject = subjects.find(
      (subject) => subject.id === formData.subjectId,
    );

    return selectedSubject?.topics ?? [];
  }, [subjects, formData.subjectId]);

  // ==========================================
  // WEEK NAVIGATION
  // ==========================================

  function goToPreviousWeek() {
    setCurrentWeek((current) => addDays(current, -7));
  }

  function goToNextWeek() {
    setCurrentWeek((current) => addDays(current, 7));
  }

  function goToToday() {
    setCurrentWeek(getMonday(new Date()));
  }

  // ==========================================
  // FILTER SESSIONS FOR A DAY
  // ==========================================

  function getSessionsForDay(day: Date) {
    return sessions.filter((session) => {
      const sessionDate = new Date(session.scheduledStartAt);

      return isSameDay(sessionDate, day);
    });
  }

  // ==========================================
  // SESSION STYLE
  // ==========================================

  function getSessionStyle(session: PlannedSession) {
    const subjectColor = session.subject?.color ?? "#A78BFA";

    const statusStyles: Record<
      SessionStatus,
      {
        backgroundColor: string;
        borderLeftColor: string;
        color: string;
        className: string;
        label: string;
      }
    > = {
      SCHEDULED: {
        backgroundColor: `${subjectColor}20`,
        borderLeftColor: subjectColor,
        color: "#29243b",
        className: "hover:brightness-[0.97]",
        label: "Scheduled",
      },

      IN_PROGRESS: {
        backgroundColor: "#FFFBEB",
        borderLeftColor: "#F59E0B",
        color: "#92400E",
        className: "ring-1 ring-amber-200 hover:brightness-[0.97]",
        label: "In Progress",
      },

      COMPLETED: {
        backgroundColor: "#ECFDF5",
        borderLeftColor: "#10B981",
        color: "#065F46",
        className: "opacity-90",
        label: "Completed",
      },

      SKIPPED: {
        backgroundColor: "#FFF1F2",
        borderLeftColor: "#F43F5E",
        color: "#9F1239",
        className: "opacity-75",
        label: "Skipped",
      },

      CANCELLED: {
        backgroundColor: "#F3F4F6",
        borderLeftColor: "#9CA3AF",
        color: "#6B7280",
        className: "opacity-50 line-through",
        label: "Cancelled",
      },
    };

    return statusStyles[session.status];
  }

  // ==========================================
  // TIME LABELS
  // ==========================================

  const timeLabels = Array.from(
    { length: TOTAL_HOURS + 1 },
    (_, index) => START_HOUR + index,
  );

  // ==========================================
  // modal handlers
  // ==========================================

  function openCreateModal() {
    setSelectedSession(null);
    setIsEditing(true);
    setFormError("");

    setFormData({
      title: "",
      description: "",
      subjectId: "",
      topicId: "",
      scheduledStartAt: "",
      scheduledEndAt: "",
    });

    setIsModalOpen(true);
  }

  function openSessionDetails(session: PlannedSession) {
    setSelectedSession(session);
    setIsEditing(false);
    setFormError("");

    setFormData({
      title: session.title,
      description: session.description ?? "",
      subjectId: session.subject?.id ?? "",
      topicId: session.topic?.id ?? "",
      scheduledStartAt: toDateTimeLocal(session.scheduledStartAt),
      scheduledEndAt: toDateTimeLocal(session.scheduledEndAt),
    });

    setIsModalOpen(true);
  }

  function startEditingSession() {
    setIsEditing(true);
    setFormError("");
  }

  function closeModal() {
    if (isSubmitting) return;

    setIsModalOpen(false);
    setSelectedSession(null);
    setIsEditing(false);
    setFormError("");
  }

  function updateFormField(field: keyof typeof formData, value: string) {
    setFormData((current) => ({
      ...current,
      [field]: value,
      ...(field === "subjectId" ? { topicId: "" } : {}),
    }));
  }

  async function handleSubmitSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    if (!formData.title.trim()) {
      setFormError("Please enter a session title.");
      return;
    }

    if (!formData.scheduledStartAt || !formData.scheduledEndAt) {
      setFormError("Please select both start and end times.");
      return;
    }

    const startDate = new Date(formData.scheduledStartAt);
    const endDate = new Date(formData.scheduledEndAt);

    if (endDate <= startDate) {
      setFormError("End time must be after start time.");
      return;
    }

    setIsSubmitting(true);

    try {
      const isUpdate = Boolean(selectedSession);

      const response = await fetch(
        isUpdate ? `/api/planner/${selectedSession!.id}` : "/api/planner",
        {
          method: isUpdate ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: formData.title.trim(),
            description: formData.description.trim() || null,
            subjectId: formData.subjectId || null,
            topicId: formData.topicId || null,
            scheduledStartAt: startDate.toISOString(),
            scheduledEndAt: endDate.toISOString(),
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        setFormError(
          result.message ||
            `Unable to ${isUpdate ? "update" : "create"} study session.`,
        );
        return;
      }

      if (isUpdate) {
        setSessions((current) =>
          current
            .map((session) =>
              session.id === result.session.id ? result.session : session,
            )
            .sort(
              (a, b) =>
                new Date(a.scheduledStartAt).getTime() -
                new Date(b.scheduledStartAt).getTime(),
            ),
        );
      } else {
        setSessions((current) =>
          [...current, result.session].sort(
            (a, b) =>
              new Date(a.scheduledStartAt).getTime() -
              new Date(b.scheduledStartAt).getTime(),
          ),
        );
      }

      setIsModalOpen(false);
      setSelectedSession(null);
      setIsEditing(false);
      setFormError("");
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }
  async function handleDeleteSession() {
    if (!selectedSession || isDeleting) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${selectedSession.title}"?`,
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);
      setFormError("");

      const response = await fetch(`/api/planner/${selectedSession.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to delete session.");
      }

      setSessions((previousSessions) =>
        previousSessions.filter((session) => session.id !== selectedSession.id),
      );

      closeModal();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Something went wrong while deleting the session.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleStatusChange(status: SessionStatus) {
    if (!selectedSession || isUpdatingStatus) return;

    try {
      setIsUpdatingStatus(true);
      setFormError("");

      const response = await fetch(`/api/planner/${selectedSession.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to update session status.");
      }

      setSessions((previousSessions) =>
        previousSessions.map((session) =>
          session.id === selectedSession.id ? result.session : session,
        ),
      );

      setSelectedSession(result.session);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Something went wrong while updating the status.",
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  }
  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="min-h-screen space-y-7 pb-10">
      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
              <CalendarDays size={19} />
            </div>

            <span className="text-sm font-semibold tracking-wide text-purple-600">
              YOUR SCHEDULE
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#29243b] sm:text-4xl">
            Study Planner
          </h1>

          <p className="mt-2 text-sm text-[#9993aa]">
            Organize your study time and stay on track.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center gap-2 rounded-2xl border border-purple-100/80 bg-white/75 px-4 py-3 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl sm:flex">
            <Sparkles size={17} className="text-purple-500" />

            <span className="text-sm font-medium text-[#665b7c]">
              Make every study hour count
            </span>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200 transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            <Plus size={18} />
            Add Session
          </button>
        </div>
      </div>

      {/* CALENDAR CONTAINER */}

      <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/75 shadow-[0_12px_40px_rgba(112,82,170,0.07)] backdrop-blur-2xl">
        {/* CALENDAR TOOLBAR */}

        <div className="flex flex-col justify-between gap-4 border-b border-purple-100/70 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-[#29243b]">
              {formatWeekRange(currentWeek, weekEnd)}
            </h2>

            <p className="mt-1 text-xs text-[#9993aa]">Weekly study schedule</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={goToToday}
              className="rounded-xl border border-purple-100 bg-purple-50/70 px-4 py-2 text-sm font-semibold text-purple-600 transition hover:bg-purple-100"
            >
              Today
            </button>

            <button
              onClick={goToPreviousWeek}
              aria-label="Previous week"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-100 bg-white text-[#665b7c] transition hover:bg-purple-50"
            >
              <ChevronLeft size={19} />
            </button>

            <button
              onClick={goToNextWeek}
              aria-label="Next week"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-100 bg-white text-[#665b7c] transition hover:bg-purple-50"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>

        {/* WEEKLY CALENDAR */}

        <div className="overflow-x-auto">
          <div className="min-w-[950px]">
            {/* DAY HEADERS */}

            <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))] border-b border-purple-100/70 bg-purple-50/25">
              <div className="border-r border-purple-100/70" />

              {weekDays.map((day) => {
                const isToday = isSameDay(day, today);

                return (
                  <div
                    key={day.toISOString()}
                    className={`border-r border-purple-100/70 px-2 py-4 text-center last:border-r-0 ${
                      isToday ? "bg-purple-50/70" : ""
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#9993aa]">
                      {day.toLocaleDateString("en-IN", {
                        weekday: "short",
                      })}
                    </p>

                    <div
                      className={`mx-auto mt-2 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                        isToday
                          ? "bg-gradient-to-br from-purple-500 to-violet-500 text-white shadow-lg shadow-purple-200"
                          : "text-[#514664]"
                      }`}
                    >
                      {day.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* TIME GRID */}

            <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))]">
              {/* TIME LABELS */}

              <div className="relative border-r border-purple-100/70 bg-white/50">
                {timeLabels.slice(0, -1).map((hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_HEIGHT }}
                    className="relative border-b border-purple-100/50"
                  >
                    <span className="absolute -top-2.5 right-2 text-[11px] font-medium text-[#9993aa]">
                      {new Date(2020, 0, 1, hour).toLocaleTimeString("en-IN", {
                        hour: "numeric",
                        hour12: true,
                      })}
                    </span>
                  </div>
                ))}
              </div>

              {/* DAY COLUMNS */}

              {weekDays.map((day) => {
                const daySessions = getSessionsForDay(day);

                const isToday = isSameDay(day, today);

                return (
                  <div
                    key={day.toISOString()}
                    className={`relative border-r border-purple-100/70 last:border-r-0 ${
                      isToday ? "bg-purple-50/20" : "bg-white/30"
                    }`}
                    style={{
                      height: DAY_HEIGHT,
                      backgroundImage:
                        "repeating-linear-gradient(to bottom, transparent 0px, transparent 71px, rgba(196,181,253,0.22) 71px, rgba(196,181,253,0.22) 72px)",
                    }}
                  >
                    {/* HALF-HOUR GUIDES */}

                    <div className="pointer-events-none absolute inset-0">
                      {timeLabels.slice(0, -1).map((hour) => (
                        <div
                          key={hour}
                          className="absolute w-full border-t border-dashed border-purple-100/40"
                          style={{
                            top:
                              (hour - START_HOUR) * HOUR_HEIGHT +
                              HOUR_HEIGHT / 2,
                          }}
                        />
                      ))}
                    </div>

                    {/* STUDY SESSION CARDS */}

                    {daySessions.map((session) => {
                      const position = getSessionPosition(session);

                      const style = getSessionStyle(session);

                      const isOutsideGrid =
                        position.top < 0 ||
                        position.top + position.height > DAY_HEIGHT;

                      if (isOutsideGrid) {
                        return null;
                      }

                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={() => openSessionDetails(session)}
                          title={`${session.title} · ${formatTime(
                            new Date(session.scheduledStartAt),
                          )} - ${formatTime(new Date(session.scheduledEndAt))}`}
                          style={{
                            top: position.top,
                            height: position.height,
                            backgroundColor: style.backgroundColor,
                            borderLeftColor: style.borderLeftColor,
                            color: style.color,
                          }}
                          className={`absolute left-1 right-1 z-10 overflow-hidden rounded-xl border border-white/80 border-l-[3px] p-2 text-left shadow-[0_3px_12px_rgba(112,82,170,0.07)] backdrop-blur-sm transition hover:z-20 hover:shadow-md ${style.className}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                session.status === "SCHEDULED"
                                  ? "bg-blue-500"
                                  : session.status === "IN_PROGRESS"
                                    ? "bg-amber-500"
                                    : session.status === "COMPLETED"
                                      ? "bg-emerald-500"
                                      : session.status === "SKIPPED"
                                        ? "bg-rose-500"
                                        : "bg-gray-400"
                              }`}
                            />

                            <p className="truncate text-[11px] font-bold leading-tight sm:text-xs">
                              {session.title}
                            </p>
                          </div>

                          {position.height >= 48 && (
                            <p className="mt-1 truncate text-[10px] opacity-75">
                              {formatTime(new Date(session.scheduledStartAt))}
                              {" - "}
                              {formatTime(new Date(session.scheduledEndAt))}
                            </p>
                          )}

                          {position.height >= 72 && (
                            <p className="mt-1 truncate text-[10px] opacity-70">
                              {session.topic?.title ??
                                session.subject?.name ??
                                "General study"}
                            </p>
                          )}
                          {position.height >= 72 && (
                            <p className="mt-1 truncate text-[9px] font-semibold opacity-75">
                              {style.label}
                            </p>
                          )}

                          {session.status === "COMPLETED" &&
                            position.height >= 48 && (
                              <span className="mt-1 inline-block text-[9px] font-bold">
                                Completed
                              </span>
                            )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* CALENDAR FOOTER */}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-purple-100/70 bg-purple-50/20 px-5 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="text-xs text-[#9993aa]">Completed</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="text-xs text-[#9993aa]">In progress</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="text-xs text-[#9993aa]">Skipped</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#9993aa]">
            <Clock3 size={14} />
            <span>7:00 AM – 12:00 AM</span>
          </div>
        </div>
      </div>
      {/* CREATE SESSION MODAL */}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#29243b]/40 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-[0_20px_80px_rgba(65,45,100,0.2)] backdrop-blur-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-purple-100/70 px-6 py-5">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                    <CalendarDays size={18} />
                  </div>

                  <span className="text-xs font-semibold uppercase tracking-wider text-purple-600">
                    Study Planner
                  </span>
                </div>

                <h2 className="text-xl font-bold text-[#29243b]">
                  {selectedSession
                    ? isEditing
                      ? "Edit Study Session"
                      : "Study Session Details"
                    : "Create Study Session"}
                </h2>

                <p className="mt-1 text-sm text-[#9993aa]">
                  {selectedSession
                    ? isEditing
                      ? "Update your study session details."
                      : "Review your planned study session."
                    : "Plan your next productive study session."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={isSubmitting}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9993aa] transition hover:bg-purple-50 hover:text-purple-600 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            {/* MODAL FORM */}

            <form onSubmit={handleSubmitSession} className="space-y-5 p-6">
              {/* TITLE */}

              <div>
                <label
                  htmlFor="session-title"
                  className="mb-2 block text-sm font-semibold text-[#514664]"
                >
                  Session Title <span className="text-red-500">*</span>
                </label>

                <input
                  id="session-title"
                  type="text"
                  required
                  disabled={!isEditing}
                  maxLength={120}
                  value={formData.title}
                  onChange={(event) =>
                    updateFormField("title", event.target.value)
                  }
                  placeholder="e.g. JavaScript Revision"
                  className="w-full rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm text-[#29243b] outline-none transition placeholder:text-[#b5aec2] focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#9993aa]"
                />
              </div>

              {/* DESCRIPTION */}

              <div>
                <label
                  htmlFor="session-description"
                  className="mb-2 block text-sm font-semibold text-[#514664]"
                >
                  Description
                  <span className="ml-1 font-normal text-[#9993aa]">
                    (Optional)
                  </span>
                </label>

                <textarea
                  id="session-description"
                  rows={3}
                  disabled={!isEditing}
                  maxLength={1000}
                  value={formData.description}
                  onChange={(event) =>
                    updateFormField("description", event.target.value)
                  }
                  placeholder="What do you plan to study during this session?"
                  className="w-full resize-none rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm text-[#29243b] outline-none transition placeholder:text-[#b5aec2] focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#9993aa]"
                />
              </div>

              {/* SUBJECT AND TOPIC */}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="session-subject"
                    className="mb-2 block text-sm font-semibold text-[#514664]"
                  >
                    Subject
                  </label>

                  <select
                    id="session-subject"
                    value={formData.subjectId}
                    disabled={!isEditing}
                    onChange={(event) =>
                      updateFormField("subjectId", event.target.value)
                    }
                    className="w-full rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm text-[#514664] outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#9993aa]"
                  >
                    <option value="">No subject selected</option>

                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="session-topic"
                    className="mb-2 block text-sm font-semibold text-[#514664]"
                  >
                    Topic
                  </label>

                  <select
                    id="session-topic"
                    value={formData.topicId}
                    disabled={
                      !isEditing ||
                      !formData.subjectId ||
                      availableTopics.length === 0
                    }
                    onChange={(event) =>
                      updateFormField("topicId", event.target.value)
                    }
                    className="w-full rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm text-[#514664] outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#b5aec2]"
                  >
                    <option value="">
                      {!formData.subjectId
                        ? "Select a subject first"
                        : availableTopics.length === 0
                          ? "No topics available"
                          : "No topic selected"}
                    </option>

                    {availableTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* SCHEDULE */}

              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Clock3 size={16} className="text-purple-500" />

                  <h3 className="text-sm font-semibold text-[#514664]">
                    Schedule
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="session-start"
                      className="mb-2 block text-sm font-medium text-[#665b7c]"
                    >
                      Start Date & Time
                      <span className="ml-1 text-red-500">*</span>
                    </label>

                    <input
                      id="session-start"
                      type="datetime-local"
                      required
                      disabled={!isEditing}
                      value={formData.scheduledStartAt}
                      onChange={(event) =>
                        updateFormField("scheduledStartAt", event.target.value)
                      }
                      className="w-full min-w-0 rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm text-[#514664] outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#9993aa]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="session-end"
                      className="mb-2 block text-sm font-medium text-[#665b7c]"
                    >
                      End Date & Time
                      <span className="ml-1 text-red-500">*</span>
                    </label>

                    <input
                      id="session-end"
                      type="datetime-local"
                      required
                      disabled={!isEditing}
                      value={formData.scheduledEndAt}
                      onChange={(event) =>
                        updateFormField("scheduledEndAt", event.target.value)
                      }
                      className="w-full min-w-0 rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm text-[#514664] outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#9993aa]"
                    />
                  </div>
                </div>
              </div>

              {/* SESSION STATUS */}

              {selectedSession && !isEditing && (
                <div>
                  <label
                    htmlFor="session-status"
                    className="mb-2 block text-sm font-semibold text-[#514664]"
                  >
                    Session Status
                  </label>

                  <div className="relative">
                    <select
                      id="session-status"
                      value={selectedSession.status}
                      disabled={isUpdatingStatus}
                      onChange={(event) =>
                        handleStatusChange(event.target.value as SessionStatus)
                      }
                      className="w-full rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm text-[#514664] outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100/70 disabled:cursor-wait disabled:opacity-60"
                    >
                      <option value="SCHEDULED">Scheduled</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="SKIPPED">Skipped</option>
                    </select>
                  </div>

                  {isUpdatingStatus && (
                    <p className="mt-2 text-xs text-purple-500">
                      Updating session status...
                    </p>
                  )}
                </div>
              )}

              {/* ERROR MESSAGE */}

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600"
                >
                  {formError}
                </div>
              )}

              {/* ACTION BUTTONS */}

              <div className="flex flex-col-reverse gap-3 border-t border-purple-100/70 pt-5 sm:flex-row sm:justify-end">
                {selectedSession && !isEditing && (
                  <button
                    type="button"
                    onClick={handleDeleteSession}
                    disabled={isDeleting || isUpdatingStatus}
                    className="flex items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <X size={17} />
                        Delete Session
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSubmitting}
                  className="rounded-xl border border-purple-100 bg-white px-5 py-3 text-sm font-semibold text-[#665b7c] transition hover:bg-purple-50 disabled:opacity-50"
                >
                  {selectedSession && !isEditing ? "Close" : "Cancel"}
                </button>

                {selectedSession && !isEditing ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      startEditingSession();
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200 transition hover:shadow-xl"
                  >
                    <BookOpen size={17} />
                    Edit Session
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200 transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        {selectedSession ? "Saving..." : "Creating..."}
                      </>
                    ) : (
                      <>
                        <Plus size={17} />
                        {selectedSession ? "Save Changes" : "Create Session"}
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
