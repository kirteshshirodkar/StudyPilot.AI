
"use client";

import { useState } from "react";
import {
  MessageSquare,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  Clock3,
  BookOpen,
} from "lucide-react";

import type { AIConversation } from "./study-assistant-page";

interface ConversationSidebarProps {
  conversations: AIConversation[];
  activeConversationId: string | null;
  loading: boolean;
  onNewConversation: () => void;
  onSelectConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => Promise<void>;
}

function formatConversationDate(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  const isToday = date.toDateString() === now.toDateString();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const isYesterday =
    date.toDateString() === yesterday.toDateString();

  if (isToday) {
    return "Today";
  }

  if (isYesterday) {
    return "Yesterday";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export default function ConversationSidebar({
  conversations,
  activeConversationId,
  loading,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
}: ConversationSidebarProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (
    event: React.MouseEvent<HTMLButtonElement>,
    conversationId: string
  ) => {
    event.stopPropagation();

    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      setDeletingId(conversationId);
      await onDeleteConversation(conversationId);
    } catch (error) {
      console.error("Conversation deletion failed:", error);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <aside className="flex min-h-[650px] flex-col overflow-hidden rounded-[26px] border border-purple-100/80 bg-white/75 shadow-[0_8px_35px_rgba(112,82,180,0.06)] backdrop-blur-xl">
      {/* Header */}
      <div className="border-b border-purple-100/80 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#29243b]">
              Your Conversations
            </h2>
            <p className="mt-1 text-xs text-[#9993aa]">
              Continue where you left off
            </p>
          </div>

          <div className="rounded-xl bg-purple-100/80 p-2 text-purple-600">
            <MessageSquare size={17} />
          </div>
        </div>

        <button
          type="button"
          onClick={onNewConversation}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8967e8] to-[#a17be9] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-purple-200/50 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-200/70 active:translate-y-0"
        >
          <Plus size={17} />
          New Chat
        </button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        <div className="flex items-center justify-between px-2 pt-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#aaa3b8]">
            Recent History
          </span>

          <span className="rounded-full bg-purple-50 px-2 py-1 text-[10px] font-semibold text-purple-600">
            {conversations.length}
          </span>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-2xl border border-purple-50 p-3"
              >
                <div className="mb-3 h-3 w-3/4 rounded bg-purple-100" />
                <div className="mb-2 h-2 w-full rounded bg-purple-50" />
                <div className="h-2 w-1/3 rounded bg-purple-50" />
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && conversations.length === 0 && (
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <div className="mb-3 rounded-2xl bg-purple-50 p-4 text-purple-500">
              <Sparkles size={25} />
            </div>

            <p className="text-sm font-semibold text-[#514968]">
              No conversations yet
            </p>

            <p className="mt-1 max-w-[190px] text-xs leading-5 text-[#aaa3b8]">
              Start a conversation with your AI tutor and your history will
              appear here.
            </p>
          </div>
        )}

        {/* Conversation Items */}
        {!loading &&
          conversations.map((conversation) => {
            const isActive =
              activeConversationId === conversation.id;

            const lastMessage =
              conversation.messages?.[0]?.content ??
              "No messages yet";

            const isDeleting = deletingId === conversation.id;

            return (
              <div
                key={conversation.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  onSelectConversation(conversation.id)
                }
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " "
                  ) {
                    event.preventDefault();
                    onSelectConversation(conversation.id);
                  }
                }}
                className={`group relative cursor-pointer rounded-2xl border p-3 transition-all ${
                  isActive
                    ? "border-purple-200 bg-purple-50/90 shadow-sm shadow-purple-100"
                    : "border-transparent bg-white/50 hover:border-purple-100 hover:bg-purple-50/50"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isActive
                        ? "bg-purple-200/70 text-purple-700"
                        : "bg-[#f3f0fa] text-[#9585b6]"
                    }`}
                  >
                    <MessageSquare size={15} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 text-xs font-semibold text-[#403951]">
                        {conversation.title}
                      </h3>

                      <button
                        type="button"
                        onClick={(event) =>
                          handleDelete(event, conversation.id)
                        }
                        disabled={isDeleting}
                        aria-label="Delete conversation"
                        title="Delete conversation"
                        className="shrink-0 rounded-lg p-1 text-[#b4adc2] opacity-100 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed"
                      >
                        {isDeleting ? (
                          <Loader2
                            size={14}
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    </div>

                    <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#9993aa]">
                      {lastMessage}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {conversation.subject && (
                        <span className="inline-flex max-w-full items-center gap-1 rounded-lg bg-purple-100/70 px-2 py-1 text-[9px] font-medium text-purple-700">
                          <BookOpen size={10} />
                          <span className="truncate">
                            {conversation.subject.name}
                          </span>
                        </span>
                      )}

                      <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[9px] text-[#aaa3b8]">
                        <Clock3 size={10} />
                        {formatConversationDate(
                          conversation.updatedAt
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Footer */}
      <div className="border-t border-purple-100/80 px-4 py-3">
        <div className="flex items-center justify-center gap-2 text-[10px] font-medium text-[#aaa3b8]">
          <Sparkles size={12} className="text-purple-400" />
          Your learning journey, one chat at a time
        </div>
      </div>
    </aside>
  );
}
