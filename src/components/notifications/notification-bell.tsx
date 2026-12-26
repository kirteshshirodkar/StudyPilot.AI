
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  Trash2,
  BookOpen,
  Flame,
  Sparkles,
  AlertTriangle,
  X,
  Loader2,
} from "lucide-react";

type NotificationType =
  | "DEADLINE_REMINDER"
  | "DEADLINE_OVERDUE"
  | "STUDY_SESSION_REMINDER"
  | "STUDY_GOAL"
  | "STREAK"
  | "SYSTEM";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  actionUrl: string | null;
  createdAt: string;
}

interface NotificationResponse {
  success: boolean;
  data: Notification[];
  unreadCount: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function getRelativeTime(date: string) {
  const seconds = Math.floor(
    (Date.now() - new Date(date).getTime()) / 1000
  );

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case "DEADLINE_REMINDER":
      return {
        Icon: CalendarClock,
        style: "bg-blue-50 text-blue-600",
      };

    case "DEADLINE_OVERDUE":
      return {
        Icon: AlertTriangle,
        style: "bg-red-50 text-red-600",
      };

    case "STUDY_SESSION_REMINDER":
      return {
        Icon: Clock,
        style: "bg-purple-50 text-purple-600",
      };

    case "STUDY_GOAL":
      return {
        Icon: BookOpen,
        style: "bg-emerald-50 text-emerald-600",
      };

    case "STREAK":
      return {
        Icon: Flame,
        style: "bg-orange-50 text-orange-600",
      };

    default:
      return {
        Icon: Sparkles,
        style: "bg-violet-50 text-violet-600",
      };
  }
}

export default function NotificationBell() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchNotifications = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);

    try {
      const response = await fetch("/api/notifications?page=1&limit=10", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch notifications.");
      }

      const result: NotificationResponse = await response.json();

      if (result.success) {
        setNotifications(result.data);
        setUnreadCount(result.unreadCount);
      }
    } catch (error) {
      console.error("NOTIFICATION_FETCH_ERROR:", error);
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(true);

    const interval = setInterval(() => {
      fetchNotifications();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close dropdown when clicking outside or pressing Escape.
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const markAsRead = async (notification: Notification) => {
    if (notification.isRead) return true;

    setUpdatingId(notification.id);

    try {
      const response = await fetch(
        `/api/notifications/${notification.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ isRead: true }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to mark notification as read.");
      }

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, isRead: true }
            : item
        )
      );

      setUnreadCount((current) => Math.max(0, current - 1));

      return true;
    } catch (error) {
      console.error("MARK_NOTIFICATION_READ_ERROR:", error);
      return false;
    } finally {
      setUpdatingId(null);
    }
  };

  const handleNotificationClick = async (
    notification: Notification
  ) => {
    const success = await markAsRead(notification);

    if (!success) return;

    setIsOpen(false);

    if (notification.actionUrl) {
      router.push(notification.actionUrl);
    }
  };

  const markAllAsRead = async () => {
    if (unreadCount === 0) return;

    setMarkingAll(true);

    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Failed to mark all notifications as read.");
      }

      setNotifications((current) =>
        current.map((item) => ({ ...item, isRead: true }))
      );

      setUnreadCount(0);
    } catch (error) {
      console.error("MARK_ALL_READ_ERROR:", error);
    } finally {
      setMarkingAll(false);
    }
  };

  const deleteNotification = async (
    notificationId: string,
    event: React.MouseEvent
  ) => {
    event.stopPropagation();

    setDeletingId(notificationId);

    try {
      const response = await fetch(
        `/api/notifications/${notificationId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Failed to delete notification.");
      }

      const deleted = notifications.find(
        (item) => item.id === notificationId
      );

      setNotifications((current) =>
        current.filter((item) => item.id !== notificationId)
      );

      if (deleted && !deleted.isRead) {
        setUnreadCount((current) => Math.max(0, current - 1));
      }
    } catch (error) {
      console.error("DELETE_NOTIFICATION_ERROR:", error);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Notification bell */}
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={isOpen}
        className={`relative rounded-xl p-3 shadow-sm transition-all ${
          isOpen
            ? "bg-purple-100 text-[#8967e8]"
            : "bg-white/80 text-[#77728e] hover:bg-purple-50 hover:text-[#8967e8]"
        }`}
      >
        <Bell size={19} />

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-[#ed777f] px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full z-[80] mt-3 w-[calc(100vw-32px)] max-w-[390px] overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-[0_20px_60px_rgba(75,55,130,0.16)] backdrop-blur-2xl sm:w-[390px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-purple-100/80 px-5 py-4">
            <div>
              <h3 className="text-base font-extrabold text-[#292540]">
                Notifications
              </h3>
              <p className="mt-0.5 text-xs text-[#9993aa]">
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                  : "You're all caught up!"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  disabled={markingAll}
                  className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold text-[#8967e8] transition hover:bg-purple-50 disabled:opacity-50"
                >
                  {markingAll ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <CheckCheck size={14} />
                  )}
                  <span className="hidden sm:inline">Read all</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
                className="rounded-xl p-2 text-[#9993aa] transition hover:bg-purple-50 hover:text-[#8967e8]"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-[430px] overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-14">
                <Loader2
                  size={25}
                  className="animate-spin text-[#9472eb]"
                />
                <p className="mt-3 text-xs text-[#9993aa]">
                  Loading notifications...
                </p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-[#9472eb]">
                  <Bell size={25} />
                </div>
                <h4 className="mt-4 text-sm font-bold text-[#292540]">
                  No notifications yet
                </h4>
                <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-[#9993aa]">
                  We'll let you know when something important happens.
                </p>
              </div>
            ) : (
              notifications.map((notification) => {
                const { Icon, style } = getNotificationIcon(
                  notification.type
                );

                return (
                  <div
                    key={notification.id}
                    onClick={() =>
                      handleNotificationClick(notification)
                    }
                    className={`group relative flex cursor-pointer gap-3 border-b border-purple-50 px-4 py-4 transition hover:bg-purple-50/70 ${
                      !notification.isRead ? "bg-[#faf8ff]" : ""
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${style}`}
                    >
                      <Icon size={19} />
                    </div>

                    <div className="min-w-0 flex-1 pr-5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-bold leading-snug text-[#39334e]">
                          {notification.title}
                        </p>

                        {!notification.isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#9472eb]" />
                        )}
                      </div>

                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#858097]">
                        {notification.message}
                      </p>

                      <div className="mt-2 flex items-center gap-1 text-[10px] text-[#aaa5b8]">
                        <Clock size={11} />
                        {getRelativeTime(notification.createdAt)}
                      </div>
                    </div>

                    <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 transition group-hover:opacity-100">
                      {deletingId === notification.id ? (
                        <Loader2
                          size={15}
                          className="animate-spin text-[#9472eb]"
                        />
                      ) : updatingId === notification.id ? (
                        <Loader2
                          size={15}
                          className="animate-spin text-[#9472eb]"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={(event) =>
                            deleteNotification(notification.id, event)
                          }
                          aria-label="Delete notification"
                          className="rounded-lg bg-white p-2 text-[#aaa5b8] shadow-sm transition hover:text-red-500"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-purple-100/80 bg-[#fcfbff] px-5 py-3">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                router.push("/notifications");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold text-[#8967e8] transition hover:bg-purple-50"
            >
              View all notifications
              <Check size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
