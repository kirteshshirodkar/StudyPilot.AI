
"use client";

import { useMemo, useState } from "react";

import {
  Flag,
  CalendarDays,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Plus,
  Search,
  Sparkles,
  Pencil,
  Trash2,
  X,
  Loader2,
  BookOpen,
  Filter,
  ChevronDown,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type DeadlineType = "EXAM" | "ASSIGNMENT" | "OTHER";

type DeadlineStatus = "PENDING" | "COMPLETED" | "MISSED";

type Priority = "LOW" | "MEDIUM" | "HIGH";

type Subject = {
  id: string;
  name: string;
  color: string;
  topics: {
    id: string;
    title: string;
  }[];
};

type Deadline = {
  id: string;
  title: string;
  description: string | null;
  type: DeadlineType;
  status: DeadlineStatus;
  priority: Priority;
  dueAt: string;
  reminderAt: string | null;
  createdAt: string;
  subject: {
    id: string;
    name: string;
    color: string;
  } | null;
  topic: {
    id: string;
    title: string;
  } | null;
};

type DeadlinesClientProps = {
  initialDeadlines: Deadline[];
  subjects: Subject[];
};

function toDateTimeLocal(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 16);
}


export default function DeadlinesClient({
  initialDeadlines,
  subjects,
}: DeadlinesClientProps) {
  // ==========================================
  // STATE
  // ==========================================

  const [deadlines, setDeadlines] = useState(initialDeadlines);

  const [search, setSearch] = useState("");

  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "PENDING" | "COMPLETED" | "MISSED" | "OVERDUE"
  >("ALL");

  const [typeFilter, setTypeFilter] = useState<
    "ALL" | DeadlineType
  >("ALL");

  const [priorityFilter, setPriorityFilter] = useState<
    "ALL" | Priority
  >("ALL");

  const [subjectFilter, setSubjectFilter] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [error, setError] = useState("");

  const [editingDeadline, setEditingDeadline] =
    useState<Deadline | null>(null);

  const [deletingDeadline, setDeletingDeadline] =
    useState<Deadline | null>(null);

  // ==========================================
  // FORM STATE
  // ==========================================

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [type, setType] = useState<DeadlineType>("ASSIGNMENT");

  const [priority, setPriority] = useState<Priority>("MEDIUM");

  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");

  const [dueAt, setDueAt] = useState("");
  const [reminderAt, setReminderAt] = useState("");


  // ==========================================
  // STATISTICS
  // ==========================================

  const now = Date.now();

  const totalDeadlines = deadlines.length;

  const completedDeadlines = deadlines.filter(
    (deadline) => deadline.status === "COMPLETED",
  ).length;

  const upcomingDeadlines = deadlines.filter(
    (deadline) =>
      deadline.status === "PENDING" &&
      new Date(deadline.dueAt).getTime() >= now,
  ).length;

  const overdueDeadlines = deadlines.filter(
    (deadline) =>
      deadline.status === "PENDING" &&
      new Date(deadline.dueAt).getTime() < now,
  ).length;


  // ==========================================
  // FILTERED DEADLINES
  // ==========================================

  const filteredDeadlines = useMemo(() => {
    const query = search.trim().toLowerCase();

    return deadlines.filter((deadline) => {
      const matchesSearch =
        !query ||
        deadline.title.toLowerCase().includes(query) ||
        deadline.description?.toLowerCase().includes(query) ||
        deadline.subject?.name.toLowerCase().includes(query) ||
        deadline.topic?.title.toLowerCase().includes(query);

      const isOverdue =
        deadline.status === "PENDING" &&
        new Date(deadline.dueAt).getTime() < now;

      const matchesStatus =
        activeFilter === "ALL" ||
        (activeFilter === "OVERDUE"
          ? isOverdue
          : deadline.status === activeFilter);

      const matchesType =
        typeFilter === "ALL" || deadline.type === typeFilter;

      const matchesPriority =
        priorityFilter === "ALL" ||
        deadline.priority === priorityFilter;

      const matchesSubject =
        subjectFilter === "ALL" ||
        deadline.subject?.id === subjectFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesType &&
        matchesPriority &&
        matchesSubject
      );
    });
  }, [
    deadlines,
    search,
    activeFilter,
    typeFilter,
    priorityFilter,
    subjectFilter,
    now,
  ]);


  // ==========================================
  // FORM HANDLERS
  // ==========================================

  function resetForm() {
    setTitle("");
    setDescription("");
    setType("ASSIGNMENT");
    setPriority("MEDIUM");
    setSubjectId("");
    setTopicId("");
    setDueAt("");
    setReminderAt("");
    setError("");
  }

  function closeModal() {
    if (isSaving) return;

    setIsModalOpen(false);
    setEditingDeadline(null);
    resetForm();
  }

  function openCreateModal() {
    resetForm();
    setEditingDeadline(null);
    setIsModalOpen(true);
  }

  function openEditModal(deadline: Deadline) {
    setEditingDeadline(deadline);

    setTitle(deadline.title);
    setDescription(deadline.description ?? "");
    setType(deadline.type);
    setPriority(deadline.priority);

    setSubjectId(deadline.subject?.id ?? "");
    setTopicId(deadline.topic?.id ?? "");

    setDueAt(toDateTimeLocal(deadline.dueAt));

    setReminderAt(
      deadline.reminderAt
        ? toDateTimeLocal(deadline.reminderAt)
        : "",
    );

    setError("");
    setIsModalOpen(true);
  }
  function handleSubjectChange(value: string) {
  setSubjectId(value);
  setTopicId("");
}

 async function handleSaveDeadline() {
  if (title.trim().length < 2) {
    setError("Title must contain at least 2 characters.");
    return;
  }

  if (!dueAt) {
    setError("Please select a due date and time.");
    return;
  }

  const dueDate = new Date(dueAt);
  const reminderDate = reminderAt ? new Date(reminderAt) : null;

  if (Number.isNaN(dueDate.getTime())) {
    setError("Please enter a valid due date.");
    return;
  }

  if (
    reminderDate &&
    (Number.isNaN(reminderDate.getTime()) || reminderDate > dueDate)
  ) {
    setError("Reminder cannot be later than the due date.");
    return;
  }

  setIsSaving(true);
  setError("");

  try {
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      type,
      priority,
      subjectId: subjectId || null,
      topicId: topicId || null,
      dueAt: dueDate.toISOString(),
      reminderAt: reminderDate?.toISOString() ?? null,
    };

    const isEditing = Boolean(editingDeadline);

    const response = await fetch(
      isEditing
        ? `/api/deadlines/${editingDeadline!.id}`
        : "/api/deadlines",
      {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
    );

    const data = await response.json();

    if (!response.ok || !data.success || !data.deadline) {
      throw new Error(data.error || "Failed to save deadline.");
    }

    const savedDeadline: Deadline = {
      ...data.deadline,
      dueAt: new Date(data.deadline.dueAt).toISOString(),
      reminderAt: data.deadline.reminderAt
        ? new Date(data.deadline.reminderAt).toISOString()
        : null,
      createdAt: new Date(data.deadline.createdAt).toISOString(),
    };

    setDeadlines((current) => {
      const updated = isEditing
        ? current.map((item) =>
            item.id === savedDeadline.id ? savedDeadline : item,
          )
        : [...current, savedDeadline];

      return updated.sort(
        (a, b) =>
          new Date(a.dueAt).getTime() -
          new Date(b.dueAt).getTime(),
      );
    });

    setIsModalOpen(false);
    setEditingDeadline(null);
    resetForm();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Something went wrong.",
    );
  } finally {
    setIsSaving(false);
  }
}
async function handleDeleteDeadline() {
  if (!deletingDeadline) return;

  setIsDeleting(true);
  setError("");

  try {
    const response = await fetch(
      `/api/deadlines/${deletingDeadline.id}`,
      { method: "DELETE" },
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Failed to delete deadline.");
    }

    setDeadlines((current) =>
      current.filter(
        (item) => item.id !== deletingDeadline.id,
      ),
    );

    setDeletingDeadline(null);
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Something went wrong.",
    );
  } finally {
    setIsDeleting(false);
  }
}
async function handleCompleteDeadline(deadline: Deadline) {
  if (deadline.status === "COMPLETED") return;

  setError("");

  try {
    const response = await fetch(`/api/deadlines/${deadline.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: "COMPLETED",
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Failed to complete deadline.");
    }

    setDeadlines((current) =>
      current.map((item) =>
        item.id === deadline.id
          ? { ...item, status: "COMPLETED" }
          : item,
      ),
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Something went wrong.",
    );
  }
}

const selectedSubject = subjects.find(
  (subject) => subject.id === subjectId,
);

function formatDeadlineDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getDeadlineState(deadline: Deadline) {
  if (deadline.status === "COMPLETED") {
    return {
      label: "Completed",
      className: "bg-emerald-50 text-emerald-600 border-emerald-100",
    };
  }

  if (deadline.status === "MISSED") {
    return {
      label: "Missed",
      className: "bg-rose-50 text-rose-600 border-rose-100",
    };
  }

  if (new Date(deadline.dueAt).getTime() < Date.now()) {
    return {
      label: "Overdue",
      className: "bg-rose-50 text-rose-600 border-rose-100",
    };
  }

  return {
    label: "Upcoming",
    className: "bg-blue-50 text-blue-600 border-blue-100",
  };
}

function getPriorityStyle(priority: Priority) {
  switch (priority) {
    case "HIGH":
      return "bg-rose-50 text-rose-600 border-rose-100";
    case "MEDIUM":
      return "bg-amber-50 text-amber-600 border-amber-100";
    default:
      return "bg-emerald-50 text-emerald-600 border-emerald-100";
  }
}

function getTypeLabel(type: DeadlineType) {
  switch (type) {
    case "EXAM":
      return "Exam";
    case "ASSIGNMENT":
      return "Assignment";
    default:
      return "Other";
  }
}


return (
  <div className="relative space-y-8 pb-10">

    {/* ====================================== */}
    {/* PAGE HEADER */}
    {/* ====================================== */}

    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#9671e8] to-[#b17de8] text-white shadow-lg shadow-purple-200/60">
            <CalendarDays size={19} />
          </div>

          <span className="text-sm font-semibold tracking-wide text-[#9671e8]">
            STUDYPILOT AI
          </span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-[#29243b] sm:text-4xl">
          Deadline Management
        </h1>

        <p className="mt-2 max-w-xl text-sm leading-6 text-[#9993aa]">
          Stay ahead of your exams, assignments, and important academic
          deadlines.
        </p>
      </div>

      <button
        type="button"
        onClick={openCreateModal}
        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9671e8] to-[#b17de8] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200/60 transition hover:-translate-y-0.5 hover:shadow-xl"
      >
        <Plus size={18} />
        Add Deadline
      </button>
    </div>


    {/* ====================================== */}
    {/* STATISTICS */}
    {/* ====================================== */}

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

      {/* Total */}

      <div className="rounded-3xl border border-white/80 bg-white/75 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-50 text-[#9671e8]">
            <Flag size={21} />
          </div>
          <Sparkles size={17} className="text-purple-300" />
        </div>

        <p className="mt-5 text-sm font-medium text-[#9993aa]">
          Total Deadlines
        </p>

        <p className="mt-1 text-3xl font-bold text-[#29243b]">
          {totalDeadlines}
        </p>

        <p className="mt-2 text-xs text-[#aaa4b8]">
          All your academic tasks
        </p>
      </div>


      {/* Upcoming */}

      <div className="rounded-3xl border border-white/80 bg-white/75 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-500">
          <Clock3 size={21} />
        </div>

        <p className="mt-5 text-sm font-medium text-[#9993aa]">
          Upcoming
        </p>

        <p className="mt-1 text-3xl font-bold text-[#29243b]">
          {upcomingDeadlines}
        </p>

        <p className="mt-2 text-xs text-[#aaa4b8]">
          Deadlines yet to be completed
        </p>
      </div>


      {/* Completed */}

      <div className="rounded-3xl border border-white/80 bg-white/75 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500">
          <CheckCircle2 size={21} />
        </div>

        <p className="mt-5 text-sm font-medium text-[#9993aa]">
          Completed
        </p>

        <p className="mt-1 text-3xl font-bold text-[#29243b]">
          {completedDeadlines}
        </p>

        <p className="mt-2 text-xs text-[#aaa4b8]">
          Tasks successfully completed
        </p>
      </div>


      {/* Overdue */}

      <div className="rounded-3xl border border-white/80 bg-white/75 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
          <AlertCircle size={21} />
        </div>

        <p className="mt-5 text-sm font-medium text-[#9993aa]">
          Overdue
        </p>

        <p className="mt-1 text-3xl font-bold text-[#29243b]">
          {overdueDeadlines}
        </p>

        <p className="mt-2 text-xs text-[#aaa4b8]">
          Pending past their due date
        </p>
      </div>

    </div>


    {/* ====================================== */}
    {/* DEADLINES SECTION */}
    {/* ====================================== */}

    <div className="rounded-3xl border border-white/80 bg-white/65 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.05)] backdrop-blur-xl sm:p-6">

      {/* Section heading */}

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#29243b]">
            Your Deadlines
          </h2>

          <p className="mt-1 text-sm text-[#9993aa]">
            Manage and track your academic responsibilities.
          </p>
        </div>

        <span className="w-fit rounded-full bg-purple-50 px-3 py-1.5 text-xs font-semibold text-[#9671e8]">
          {filteredDeadlines.length}{" "}
          {filteredDeadlines.length === 1 ? "Deadline" : "Deadlines"}
        </span>
      </div>


      {/* Search */}

      <div className="mb-4">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#aaa4b8]"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search deadlines, subjects or topics..."
            className="w-full rounded-2xl border border-purple-100/80 bg-white/80 py-3 pl-11 pr-4 text-sm text-[#29243b] outline-none transition placeholder:text-[#b5afc2] focus:border-purple-300 focus:ring-4 focus:ring-purple-100/60"
          />
        </div>
      </div>


      {/* Filters */}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        {/* Status */}

        <div className="relative">
          <Filter
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#a39bb4]"
          />

          <select
            value={activeFilter}
            onChange={(event) =>
              setActiveFilter(
                event.target.value as
                  | "ALL"
                  | "PENDING"
                  | "COMPLETED"
                  | "MISSED"
                  | "OVERDUE",
              )
            }
            className="w-full appearance-none rounded-xl border border-purple-100 bg-white/80 py-2.5 pl-9 pr-9 text-sm text-[#716a83] outline-none focus:border-purple-300"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLETED">Completed</option>
            <option value="MISSED">Missed</option>
            <option value="OVERDUE">Overdue</option>
          </select>

          <ChevronDown
            size={15}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#aaa4b8]"
          />
        </div>


        {/* Type */}

        <div className="relative">
          <select
            value={typeFilter}
            onChange={(event) =>
              setTypeFilter(event.target.value as "ALL" | DeadlineType)
            }
            className="w-full appearance-none rounded-xl border border-purple-100 bg-white/80 px-3 py-2.5 pr-9 text-sm text-[#716a83] outline-none focus:border-purple-300"
          >
            <option value="ALL">All Types</option>
            <option value="EXAM">Exams</option>
            <option value="ASSIGNMENT">Assignments</option>
            <option value="OTHER">Other</option>
          </select>

          <ChevronDown
            size={15}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#aaa4b8]"
          />
        </div>


        {/* Priority */}

        <div className="relative">
          <select
            value={priorityFilter}
            onChange={(event) =>
              setPriorityFilter(event.target.value as "ALL" | Priority)
            }
            className="w-full appearance-none rounded-xl border border-purple-100 bg-white/80 px-3 py-2.5 pr-9 text-sm text-[#716a83] outline-none focus:border-purple-300"
          >
            <option value="ALL">All Priorities</option>
            <option value="HIGH">High Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="LOW">Low Priority</option>
          </select>

          <ChevronDown
            size={15}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#aaa4b8]"
          />
        </div>


        {/* Subject */}

        <div className="relative">
          <select
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="w-full appearance-none rounded-xl border border-purple-100 bg-white/80 px-3 py-2.5 pr-9 text-sm text-[#716a83] outline-none focus:border-purple-300"
          >
            <option value="ALL">All Subjects</option>

            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>

          <ChevronDown
            size={15}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#aaa4b8]"
          />
        </div>

      </div>


      {/* ====================================== */}
      {/* DEADLINE LIST */}
      {/* ====================================== */}

      {filteredDeadlines.length === 0 ? (

        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-purple-200 bg-purple-50/30 px-5 py-16 text-center">

          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-[#a78bfa] shadow-sm">
            <CalendarDays size={29} />
          </div>

          <h3 className="mt-5 text-lg font-semibold text-[#29243b]">
            {deadlines.length === 0
              ? "No deadlines yet"
              : "No matching deadlines"}
          </h3>

          <p className="mt-2 max-w-sm text-sm leading-6 text-[#9993aa]">
            {deadlines.length === 0
              ? "Start organizing your academic schedule by adding your first exam or assignment."
              : "Try changing your search or filters to find what you're looking for."}
          </p>

          {deadlines.length === 0 ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#9671e8] to-[#b17de8] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-purple-200/60 transition hover:-translate-y-0.5"
            >
              <Plus size={17} />
              Create Deadline
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setActiveFilter("ALL");
                setTypeFilter("ALL");
                setPriorityFilter("ALL");
                setSubjectFilter("ALL");
              }}
              className="mt-5 rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#9671e8] transition hover:bg-purple-50"
            >
              Clear Filters
            </button>
          )}

        </div>

      ) : (

        <div className="space-y-3">

          {filteredDeadlines.map((deadline) => {
            const state = getDeadlineState(deadline);
            const isOverdue =
              deadline.status === "PENDING" &&
              new Date(deadline.dueAt).getTime() < Date.now();

            return (
              <div
                key={deadline.id}
                className="group relative overflow-hidden rounded-2xl border border-purple-100/80 bg-white/85 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-purple-200 hover:shadow-[0_8px_25px_rgba(112,82,170,0.08)] sm:p-5"
              >

                {/* Subject color indicator */}

                <div
                  className="absolute bottom-0 left-0 top-0 w-1"
                  style={{
                    backgroundColor:
                      deadline.subject?.color || "#A78BFA",
                  }}
                />

                <div className="flex flex-col gap-4 pl-2 sm:flex-row sm:items-center sm:justify-between">

                  {/* Deadline information */}

                  <div className="min-w-0 flex-1">

                    <div className="mb-2 flex flex-wrap items-center gap-2">

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${state.className}`}
                      >
                        {state.label}
                      </span>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getPriorityStyle(deadline.priority)}`}
                      >
                        {deadline.priority.charAt(0) +
                          deadline.priority.slice(1).toLowerCase()}{" "}
                        Priority
                      </span>

                      <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-[#9671e8]">
                        {getTypeLabel(deadline.type)}
                      </span>

                    </div>

                    <h3 className="break-words text-base font-bold text-[#29243b]">
                      {deadline.title}
                    </h3>

                    {deadline.description && (
                      <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#9993aa]">
                        {deadline.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#9993aa]">

                      {deadline.subject && (
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen size={14} />
                          {deadline.subject.name}
                        </span>
                      )}

                      {deadline.topic && (
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles size={13} />
                          {deadline.topic.title}
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          isOverdue ? "font-semibold text-rose-500" : ""
                        }`}
                      >
                        <CalendarDays size={14} />
                        {formatDeadlineDate(deadline.dueAt)}
                      </span>

                    </div>

                  </div>


                  {/* Actions */}

                  <div className="flex flex-wrap items-center gap-2 border-t border-purple-50 pt-3 sm:border-0 sm:pt-0">

                    {deadline.status !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => handleCompleteDeadline(deadline)}
                        title="Mark as completed"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-100"
                      >
                        <CheckCircle2 size={15} />
                        Complete
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(deadline)}
                      title="Edit deadline"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-100 bg-purple-50/70 text-[#9671e8] transition hover:bg-purple-100"
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setDeletingDeadline(deadline);
                      }}
                      title="Delete deadline"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-100 bg-rose-50/70 text-rose-500 transition hover:bg-rose-100"
                    >
                      <Trash2 size={15} />
                    </button>

                  </div>

                </div>

              </div>
            );
          })}

        </div>

      )}

    </div>


    {/* ====================================== */}
    {/* CREATE / EDIT MODAL */}
    {/* ====================================== */}

    {isModalOpen && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#211936]/40 p-4 backdrop-blur-sm"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            closeModal();
          }
        }}
      >

        <div className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-2xl shadow-purple-950/20">

          {/* Modal header */}

          <div className="flex items-center justify-between border-b border-purple-100/80 px-5 py-5 sm:px-7">

            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-[#9671e8]">
                  <CalendarDays size={19} />
                </div>

                <h2 className="text-lg font-bold text-[#29243b]">
                  {editingDeadline ? "Edit Deadline" : "Create Deadline"}
                </h2>
              </div>

              <p className="mt-1 text-xs text-[#9993aa]">
                Organize your academic tasks and stay on track.
              </p>
            </div>

            <button
              type="button"
              onClick={closeModal}
              disabled={isSaving}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9993aa] transition hover:bg-purple-50 hover:text-[#9671e8] disabled:opacity-50"
            >
              <X size={19} />
            </button>

          </div>


          {/* Modal form */}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSaveDeadline();
            }}
            className="max-h-[75vh] space-y-5 overflow-y-auto px-5 py-6 sm:px-7"
          >

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}


            {/* Title */}

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                Deadline Title <span className="text-rose-500">*</span>
              </label>

              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Mathematics Final Exam"
                maxLength={120}
                required
                className="w-full rounded-xl border border-purple-100 bg-purple-50/30 px-4 py-3 text-sm text-[#29243b] outline-none transition placeholder:text-[#b5afc2] focus:border-purple-300 focus:ring-4 focus:ring-purple-100/60"
              />
            </div>


            {/* Description */}

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                Description
              </label>

              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Add additional details..."
                rows={3}
                maxLength={1000}
                className="w-full resize-none rounded-xl border border-purple-100 bg-purple-50/30 px-4 py-3 text-sm text-[#29243b] outline-none transition placeholder:text-[#b5afc2] focus:border-purple-300 focus:ring-4 focus:ring-purple-100/60"
              />
            </div>


            {/* Type and Priority */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                  Deadline Type
                </label>

                <select
                  value={type}
                  onChange={(event) =>
                    setType(event.target.value as DeadlineType)
                  }
                  className="w-full rounded-xl border border-purple-100 bg-purple-50/30 px-4 py-3 text-sm text-[#514a65] outline-none focus:border-purple-300"
                >
                  <option value="EXAM">Exam</option>
                  <option value="ASSIGNMENT">Assignment</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                  Priority
                </label>

                <select
                  value={priority}
                  onChange={(event) =>
                    setPriority(event.target.value as Priority)
                  }
                  className="w-full rounded-xl border border-purple-100 bg-purple-50/30 px-4 py-3 text-sm text-[#514a65] outline-none focus:border-purple-300"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>

            </div>


            {/* Subject */}

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                Subject
              </label>

              <select
                value={subjectId}
                onChange={(event) =>
                  handleSubjectChange(event.target.value)
                }
                className="w-full rounded-xl border border-purple-100 bg-purple-50/30 px-4 py-3 text-sm text-[#514a65] outline-none focus:border-purple-300"
              >
                <option value="">No subject selected</option>

                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>


            {/* Topic */}

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                Topic
              </label>

              <select
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
                disabled={!selectedSubject || selectedSubject.topics.length === 0}
                className="w-full rounded-xl border border-purple-100 bg-purple-50/30 px-4 py-3 text-sm text-[#514a65] outline-none focus:border-purple-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">No topic selected</option>

                {selectedSubject?.topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
              </select>

              {!subjectId && (
                <p className="mt-1.5 text-xs text-[#aaa4b8]">
                  Select a subject first to choose one of its topics.
                </p>
              )}
            </div>


            {/* Due date and reminder */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                  Due Date & Time <span className="text-rose-500">*</span>
                </label>

                <input
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                  required
                  className="w-full min-w-0 rounded-xl border border-purple-100 bg-purple-50/30 px-3 py-3 text-sm text-[#514a65] outline-none focus:border-purple-300"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#514a65]">
                  Reminder Date & Time
                </label>

                <input
                  type="datetime-local"
                  value={reminderAt}
                  onChange={(event) => setReminderAt(event.target.value)}
                  className="w-full min-w-0 rounded-xl border border-purple-100 bg-purple-50/30 px-3 py-3 text-sm text-[#514a65] outline-none focus:border-purple-300"
                />

                <p className="mt-1.5 text-xs text-[#aaa4b8]">
                  Optional. Must be before the due date.
                </p>
              </div>

            </div>


            {/* Form actions */}

            <div className="flex flex-col-reverse gap-3 border-t border-purple-100/80 pt-5 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="rounded-xl border border-purple-100 bg-white px-5 py-3 text-sm font-semibold text-[#817991] transition hover:bg-purple-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9671e8] to-[#b17de8] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200/60 transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={17} />
                    {editingDeadline ? "Save Changes" : "Create Deadline"}
                  </>
                )}
              </button>

            </div>

          </form>

        </div>

      </div>
    )}


    {/* ====================================== */}
    {/* DELETE CONFIRMATION MODAL */}
    {/* ====================================== */}

    {deletingDeadline && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#211936]/40 p-4 backdrop-blur-sm">

        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/95 p-6 shadow-2xl shadow-purple-950/20">

          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <Trash2 size={22} />
          </div>

          <h2 className="mt-5 text-xl font-bold text-[#29243b]">
            Delete Deadline?
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#9993aa]">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-[#514a65]">
              {deletingDeadline.title}
            </span>
            ? This action cannot be undone.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

            <button
              type="button"
              onClick={() => {
                if (!isDeleting) {
                  setDeletingDeadline(null);
                  setError("");
                }
              }}
              disabled={isDeleting}
              className="rounded-xl border border-purple-100 bg-white px-5 py-3 text-sm font-semibold text-[#817991] transition hover:bg-purple-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDeleteDeadline}
              disabled={isDeleting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-200/60 transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 size={16} />
                  Delete Deadline
                </>
              )}
            </button>

          </div>

        </div>

      </div>
    )}

  </div>
);
}

