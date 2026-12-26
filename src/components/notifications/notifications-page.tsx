"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
  Trash2,
  Trophy,
  AlertTriangle,
  Settings,
  Loader2,
  Inbox,
} from "lucide-react";

interface Notification {
  id: string;
  title: string;
  message: string;
  type:
    | "DEADLINE_REMINDER"
    | "DEADLINE_OVERDUE"
    | "STUDY_SESSION_REMINDER"
    | "STUDY_GOAL"
    | "STREAK"
    | "SYSTEM";
  isRead: boolean;
  actionUrl?: string | null;
  createdAt: string;
}

type StatusFilter = "all" | "unread" | "read";

const PAGE_SIZE = 10;

const notificationTypeOptions = [
  { value: "all", label: "All types" },
  { value: "DEADLINE_REMINDER", label: "Deadline reminders" },
  { value: "DEADLINE_OVERDUE", label: "Overdue deadlines" },
  { value: "STUDY_SESSION_REMINDER", label: "Study sessions" },
  { value: "STUDY_GOAL", label: "Study goals" },
  { value: "STREAK", label: "Streaks" },
  { value: "SYSTEM", label: "System" },
];

function getNotificationIcon(type: Notification["type"]) {
  switch (type) {
    case "DEADLINE_REMINDER":
      return CalendarDays;
    case "DEADLINE_OVERDUE":
      return AlertTriangle;
    case "STUDY_SESSION_REMINDER":
      return BookOpen;
    case "STUDY_GOAL":
      return Trophy;
    case "STREAK":
      return Clock3;
    default:
      return Bell;
  }
}

function getNotificationColor(type: Notification["type"]) {
  switch (type) {
    case "DEADLINE_REMINDER":
      return "bg-blue-50 text-blue-600";
    case "DEADLINE_OVERDUE":
      return "bg-rose-50 text-rose-600";
    case "STUDY_SESSION_REMINDER":
      return "bg-violet-50 text-violet-600";
    case "STUDY_GOAL":
      return "bg-amber-50 text-amber-600";
    case "STREAK":
      return "bg-orange-50 text-orange-600";
    default:
      return "bg-purple-50 text-purple-600";
  }
}

function formatNotificationDate(date: string) {
  const notificationDate = new Date(date);
  const now = new Date();

  const diff = now.getTime() - notificationDate.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;

  return notificationDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year:
      notificationDate.getFullYear() !== now.getFullYear()
        ? "numeric"
        : undefined,
  });
}

export default function NotificationsPage() {
  const router = useRouter();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [totalCount, setTotalCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        status,
        type,
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      // Fetch the current filtered page and global summary.
      const [listResponse, summaryResponse] = await Promise.all([
        fetch(`/api/notifications?${params.toString()}`),
        fetch("/api/notifications?page=1&limit=1&status=all&type=all"),
      ]);

      if (!listResponse.ok || !summaryResponse.ok) {
        throw new Error("Unable to load notifications.");
      }

      const [listResult, summaryResult] = await Promise.all([
        listResponse.json(),
        summaryResponse.json(),
      ]);

      if (!listResult.success || !summaryResult.success) {
        throw new Error("Unable to load notifications.");
      }

      setNotifications(listResult.data ?? []);
      setTotalPages(Math.max(1, listResult.pagination?.totalPages ?? 1));

      setTotalCount(summaryResult.pagination?.total ?? 0);
      setUnreadCount(summaryResult.unreadCount ?? 0);
    } catch (err) {
      console.error("NOTIFICATIONS_PAGE_ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [page, status, type, search]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadNotifications();
    }, search ? 300 : 0);

    return () => clearTimeout(timeout);
  }, [loadNotifications, search]);

  // Return to the first page whenever filters change.
  useEffect(() => {
    setPage(1);
  }, [status, type, search]);

  const handleMarkAsRead = async (
    notification: Notification,
    isRead: boolean
  ) => {
    setActionLoading(notification.id);

    try {
      const response = await fetch(
        `/api/notifications/${notification.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead }),
        }
      );

      if (!response.ok) {
        throw new Error("Could not update notification.");
      }

      await loadNotifications();
    } catch (err) {
      console.error(err);
      setError("Could not update this notification. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (notificationId: string) => {
    setActionLoading(notificationId);

    try {
      const response = await fetch(
        `/api/notifications/${notificationId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Could not delete notification.");
      }

      await loadNotifications();
    } catch (err) {
      console.error(err);
      setError("Could not delete this notification. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkAllAsRead = async () => {
    setActionLoading("all");

    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Could not mark notifications as read.");
      }

      await loadNotifications();
    } catch (err) {
      console.error(err);
      setError("Could not mark all notifications as read.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleNotificationClick = async (
    notification: Notification
  ) => {
    if (!notification.isRead) {
      await handleMarkAsRead(notification, true);
    }

    if (notification.actionUrl) {
      router.push(notification.actionUrl);
    }
  };

  const readCount = Math.max(0, totalCount - unreadCount);

  return (
    <div className="min-h-full space-y-7 pb-10">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#987ce8]">
            <Bell size={16} />
            Your activity
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#29243f] sm:text-3xl">
            Notifications
          </h1>

          <p className="mt-2 text-sm text-[#89849d]">
            Stay updated with your deadlines, study sessions, and progress.
          </p>
        </div>

        <button
          onClick={handleMarkAllAsRead}
          disabled={unreadCount === 0 || actionLoading === "all"}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#e9e3fa] bg-white px-4 py-2.5 text-sm font-semibold text-[#8064d5] shadow-sm transition hover:bg-[#f8f5ff] disabled:cursor-not-allowed disabled:opacity-40 sm:self-center"
        >
          {actionLoading === "all" ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <CheckCheck size={16} />
          )}
          Mark all as read
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#eee9fa] bg-white p-5 shadow-[0_4px_20px_rgba(90,70,140,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#89849d]">
              Total notifications
            </p>
            <div className="rounded-xl bg-violet-50 p-2.5 text-violet-600">
              <Bell size={18} />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#302a48]">
            {totalCount}
          </p>
          <p className="mt-1 text-xs text-[#aaa5b9]">All your activity updates</p>
        </div>

        <div className="rounded-2xl border border-[#eee9fa] bg-white p-5 shadow-[0_4px_20px_rgba(90,70,140,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#89849d]">
              Unread
            </p>
            <div className="rounded-xl bg-rose-50 p-2.5 text-rose-500">
              <Inbox size={18} />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#302a48]">
            {unreadCount}
          </p>
          <p className="mt-1 text-xs text-[#aaa5b9]">Updates waiting for you</p>
        </div>

        <div className="rounded-2xl border border-[#eee9fa] bg-white p-5 shadow-[0_4px_20px_rgba(90,70,140,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#89849d]">
              Read
            </p>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <Check size={18} />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#302a48]">
            {readCount}
          </p>
          <p className="mt-1 text-xs text-[#aaa5b9]">Updates you've reviewed</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#eee9fa] bg-white p-4 shadow-[0_4px_20px_rgba(90,70,140,0.04)] sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: "all", label: "All" },
                { value: "unread", label: "Unread" },
                { value: "read", label: "Read" },
              ] as const
            ).map((filter) => (
              <button
                key={filter.value}
                onClick={() => setStatus(filter.value)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  status === filter.value
                    ? "bg-[#8968e8] text-white shadow-md shadow-[#8968e8]/20"
                    : "bg-[#f7f5fc] text-[#817b96] hover:bg-[#efebfa]"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#aaa4ba]"
              />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search notifications..."
                className="w-full rounded-xl border border-[#eeeaf5] bg-[#fcfbfe] py-2.5 pl-10 pr-4 text-sm text-[#39334f] outline-none transition placeholder:text-[#aaa4ba] focus:border-[#b6a3f1] focus:ring-4 focus:ring-[#8968e8]/10"
              />
            </div>

            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="rounded-xl border border-[#eeeaf5] bg-[#fcfbfe] px-3 py-2.5 text-sm text-[#625c78] outline-none focus:border-[#b6a3f1] focus:ring-4 focus:ring-[#8968e8]/10"
            >
              {notificationTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Notification history */}
      <div className="overflow-hidden rounded-2xl border border-[#eee9fa] bg-white shadow-[0_4px_20px_rgba(90,70,140,0.04)]">
        <div className="flex items-center justify-between border-b border-[#f0edf7] px-5 py-4">
          <div>
            <h2 className="font-semibold text-[#302a48]">
              Notification history
            </h2>
            <p className="mt-1 text-xs text-[#a09aae]">
              {loading
                ? "Loading notifications..."
                : `${notifications.length} shown on this page`}
            </p>
          </div>

          <span className="rounded-lg bg-[#f5f1ff] px-3 py-1.5 text-xs font-semibold text-[#8968e8]">
            Page {page} of {totalPages}
          </span>
        </div>

        {error && (
          <div className="m-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-[#9a92ae]">
            <Loader2 size={28} className="animate-spin text-[#987ce8]" />
            <p className="text-sm">Loading your notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 rounded-2xl bg-[#f6f2ff] p-5 text-[#987ce8]">
              <Inbox size={30} />
            </div>
            <h3 className="text-lg font-semibold text-[#39334f]">
              No notifications found
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-6 text-[#9a94aa]">
              {search || status !== "all" || type !== "all"
                ? "Try changing your filters or search term."
                : "You're all caught up. New updates will appear here."}
            </p>
            {(search || status !== "all" || type !== "all") && (
              <button
                onClick={() => {
                  setSearch("");
                  setStatus("all");
                  setType("all");
                }}
                className="mt-4 rounded-xl bg-[#f2edff] px-4 py-2 text-sm font-semibold text-[#8968e8] transition hover:bg-[#eae2ff]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#f3f0f8]">
            {notifications.map((notification) => {
              const Icon = getNotificationIcon(notification.type);
              const iconColor = getNotificationColor(notification.type);
              const busy = actionLoading === notification.id;

              return (
                <div
                  key={notification.id}
                  className={`group flex gap-3 px-4 py-5 transition hover:bg-[#fcfbff] sm:gap-4 sm:px-5 ${
                    !notification.isRead ? "bg-[#fbfaff]" : ""
                  }`}
                >
                  <button
                    onClick={() => handleNotificationClick(notification)}
                    className="flex min-w-0 flex-1 gap-3 text-left sm:gap-4"
                  >
                    <div
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconColor}`}
                    >
                      <Icon size={19} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm ${
                            notification.isRead
                              ? "font-medium text-[#57516b]"
                              : "font-bold text-[#302a48]"
                          }`}
                        >
                          {notification.title}
                        </h3>

                        {!notification.isRead && (
                          <span className="h-2 w-2 rounded-full bg-[#9877ed]" />
                        )}
                      </div>

                      <p className="mt-1.5 text-sm leading-6 text-[#89849d]">
                        {notification.message}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#aaa4b8]">
                        <span>{formatNotificationDate(notification.createdAt)}</span>
                        <span>•</span>
                        <span>
                          {notificationTypeOptions.find(
                            (option) => option.value === notification.type
                          )?.label ?? "System"}
                        </span>
                        {notification.actionUrl && (
                          <>
                            <span>•</span>
                            <span className="font-medium text-[#987ce8]">
                              View details
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-start gap-1">
                    <button
                      onClick={() =>
                        handleMarkAsRead(notification, !notification.isRead)
                      }
                      disabled={busy}
                      title={notification.isRead ? "Mark as unread" : "Mark as read"}
                      aria-label={
                        notification.isRead
                          ? "Mark as unread"
                          : "Mark as read"
                      }
                      className="rounded-lg p-2 text-[#aaa4ba] transition hover:bg-[#f1edfb] hover:text-[#8968e8] disabled:opacity-40"
                    >
                      {busy ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Check size={17} />
                      )}
                    </button>

                    <button
                      onClick={() => handleDelete(notification.id)}
                      disabled={busy}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="rounded-lg p-2 text-[#aaa4ba] transition hover:bg-rose-50 hover:text-rose-500 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && notifications.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-[#f0edf7] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#a09aae]">
              Showing{" "}
              <span className="font-semibold text-[#625c78]">
                {(page - 1) * PAGE_SIZE + 1}–
                {(page - 1) * PAGE_SIZE + notifications.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-[#625c78]">
                {status === "all" && type === "all" && !search
                  ? totalCount
                  : "filtered"}
              </span>{" "}
              notifications
            </p>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
                className="rounded-lg border border-[#eeeaf5] p-2 text-[#817b96] transition hover:bg-[#f7f5fc] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <span className="min-w-[76px] text-center text-sm font-medium text-[#625c78]">
                {page} / {totalPages}
              </span>

              <button
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={page >= totalPages}
                className="rounded-lg border border-[#eeeaf5] p-2 text-[#817b96] transition hover:bg-[#f7f5fc] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}