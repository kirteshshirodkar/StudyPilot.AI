"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  Bot,
  Sparkles,
  BookOpen,
  Loader2,
  AlertCircle,
  MessageCircle,
  Maximize2,
  Minimize2,
} from "lucide-react";

import SubjectSelector from "./subject-selector";
import ChatMessage from "./chat-message";
import ChatInput from "./chat-input";

import type {
  AIConversation,
  AIMessage,
  SubjectOption,
} from "./study-assistant-page";

interface ChatInterfaceProps {
  conversationId: string | null;
  subjects: SubjectOption[];
  selectedSubjectId: string;
  selectedTopicId: string;
  onSubjectChange: (subjectId: string) => void;
  onTopicChange: (topicId: string) => void;
  onConversationCreated: (conversation: AIConversation) => void;
  onConversationUpdated: (conversation: AIConversation) => void;
  // Fullscreen controls
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export default function ChatInterface({
  conversationId,
  subjects,
  selectedSubjectId,
  selectedTopicId,
  onSubjectChange,
  onTopicChange,
  onConversationCreated,
  onConversationUpdated,
  isFullscreen,
  onToggleFullscreen,
}: ChatInterfaceProps) {
  const [conversation, setConversation] = useState<AIConversation | null>(null);

  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [error, setError] = useState("");

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ==========================================
  // SCROLL TO LATEST MESSAGE
  // ==========================================

  const scrollToBottom = useCallback(() => {
    const container = messagesContainerRef.current;

    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, sendingMessage, scrollToBottom]);

  // ==========================================
  // LOAD EXISTING CONVERSATION
  // ==========================================

  useEffect(() => {
    if (!conversationId) {
      setConversation(null);
      setMessages([]);
      setError("");
      setLoadingConversation(false);
      return;
    }

    const controller = new AbortController();

    async function fetchConversation() {
      try {
        setLoadingConversation(true);
        setError("");

        const response = await fetch(`/api/ai/assistant/${conversationId}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load conversation.");
        }

        const loadedConversation: AIConversation = data.conversation;

        setConversation(loadedConversation);
        setMessages(loadedConversation.messages ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        console.error("Conversation loading error:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading this conversation.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingConversation(false);
        }
      }
    }

    fetchConversation();

    return () => controller.abort();
  }, [conversationId]);

  // ==========================================
  // SEND MESSAGE
  // ==========================================

  const handleSendMessage = async (question: string) => {
    if (!question.trim() || sendingMessage) return;

    setError("");
    setSendingMessage(true);

    const userMessage: AIMessage = {
      id: `temp-user-${Date.now()}`,
      role: "USER",
      content: question,
      createdAt: new Date().toISOString(),
    };

    setMessages((previous) => [...previous, userMessage]);

    try {
      let response: Response;

      // --------------------------------------
      // CREATE NEW CONVERSATION
      // --------------------------------------

      if (!conversationId) {
        const payload: {
          question: string;
          subjectId?: string;
          topicId?: string;
        } = { question };

        if (selectedSubjectId) {
          payload.subjectId = selectedSubjectId;
        }

        if (selectedTopicId) {
          payload.topicId = selectedTopicId;
        }

        response = await fetch("/api/ai/assistant", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to create conversation.");
        }

        const createdConversation: AIConversation = data.conversation;

        if (!createdConversation?.id) {
          throw new Error(
            "The server did not return the created conversation.",
          );
        }

        setConversation(createdConversation);
        setMessages(createdConversation.messages ?? []);

        onConversationCreated(createdConversation);

        return;
      }

      // --------------------------------------
      // SEND FOLLOW-UP MESSAGE
      // --------------------------------------

      response = await fetch(`/api/ai/assistant/${conversationId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to send message.");
      }

      // Reload the complete conversation from the API.
      // This keeps the UI synchronized with persisted messages.

      const conversationResponse = await fetch(
        `/api/ai/assistant/${conversationId}`,
        { cache: "no-store" },
      );

      if (conversationResponse.ok) {
        const conversationData = await conversationResponse.json();

        const updatedConversation: AIConversation =
          conversationData.conversation;

        setConversation(updatedConversation);
        setMessages(updatedConversation.messages ?? []);

        onConversationUpdated(updatedConversation);
      } else {
        throw new Error(
          "Your message was processed, but the conversation could not be refreshed. Please reopen it.",
        );
      }
    } catch (err) {
      console.error("Message sending error:", err);

      // Remove the optimistic user message if sending failed.
      setMessages((previous) =>
        previous.filter((message) => message.id !== userMessage.id),
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to send your message. Please try again.",
      );

      throw err;
    } finally {
      setSendingMessage(false);
    }
  };

  // ==========================================
  // LOADING EXISTING CONVERSATION
  // ==========================================

  if (loadingConversation) {
    return (
      <div className="flex h-full min-h-[520px] items-center justify-center overflow-hidden rounded-[26px] border border-purple-100 bg-white/75 shadow-sm">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-2xl bg-purple-100 p-4 text-purple-600">
            <Loader2 size={28} className="animate-spin" />
          </div>

          <p className="text-sm font-semibold text-[#514968]">
            Loading your conversation...
          </p>

          <p className="text-xs text-[#aaa3b8]">
            Getting your previous messages ready
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // MAIN CHAT INTERFACE
  // ==========================================

  return (
    <section
      className={`
    flex w-full min-w-0 flex-col overflow-hidden
    border border-purple-100/80 bg-white/75
    shadow-[0_8px_35px_rgba(112,82,180,0.06)]
    backdrop-blur-xl
    ${
      isFullscreen
        ? "h-full min-h-0 rounded-none"
        : "h-[650px] min-h-0 rounded-2xl sm:rounded-[26px] lg:h-full"
    }
  `}
    >
      {/* Chat Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-purple-100/80 bg-white/70 px-3 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8967e8] to-[#a17be9] text-white shadow-md shadow-purple-200/50 sm:rounded-2xl">
            <Bot size={22} />

            <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-white bg-green-400" />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[#29243b] sm:text-lg">
              StudyPilot AI
            </h2>

            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#9993aa]">
              <Sparkles size={11} className="text-purple-400" />
              Your personal learning assistant
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-2 rounded-full border border-green-100 bg-green-50 px-3 py-1.5 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
            <span className="text-[10px] font-semibold text-green-700">
              Ready to help
            </span>
          </div>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            title={isFullscreen ? "Exit fullscreen (Esc)" : "Enter fullscreen"}
            className="group flex h-10 items-center justify-center gap-2 rounded-xl border border-purple-100 bg-white px-3 text-purple-600 shadow-sm transition-all duration-200 hover:border-purple-200 hover:bg-purple-50 hover:shadow-md sm:px-4"
          >
            {isFullscreen ? (
              <>
                <Minimize2 size={17} />
                <span className="hidden text-xs font-semibold sm:inline">
                  Exit fullscreen
                </span>
              </>
            ) : (
              <>
                <Maximize2 size={17} />
                <span className="hidden text-xs font-semibold sm:inline">
                  Fullscreen
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Subject and Topic Selector */}
      {!conversationId && (
        <div className="shrink-0 border-b border-purple-100/70 bg-purple-50/20 px-5 py-4 sm:px-7">
          <SubjectSelector
            subjects={subjects}
            selectedSubjectId={selectedSubjectId}
            selectedTopicId={selectedTopicId}
            onSubjectChange={onSubjectChange}
            onTopicChange={onTopicChange}
          />
        </div>
      )}

      {/* Existing Conversation Context */}
      {conversationId && conversation && (
        <div className="flex flex-wrap items-center gap-2 border-b border-purple-100/70 bg-purple-50/20 px-5 py-3">
          <BookOpen size={14} className="text-purple-500" />

          <span className="text-xs font-semibold text-[#756d88]">
            Learning context:
          </span>

          <span className="rounded-lg bg-purple-100/80 px-2.5 py-1 text-[10px] font-semibold text-purple-700">
            {conversation.subject?.name ?? "General learning"}
          </span>

          {conversation.topic && (
            <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-medium text-[#756d88]">
              {conversation.topic.title}
            </span>
          )}
        </div>
      )}

      {/* Messages Area */}
      {/* Messages Area */}
      <div
        ref={messagesContainerRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth px-5 py-7 sm:px-8 sm:py-8"
      >
        {/* Empty State */}
        {messages.length === 0 && !sendingMessage && (
          <div className="flex min-h-full flex-col items-center justify-center px-3 py-8 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-purple-100 to-violet-100 text-purple-600 shadow-inner">
              <Sparkles size={34} />
            </div>

            <h3 className="text-2xl font-bold text-[#29243b] sm:text-3xl">
              Hey, ready to learn?
            </h3>

            <p className="mt-3 max-w-lg text-base leading-7 text-[#9993aa]">
              Ask me anything about your subjects, clarify difficult concepts,
              or explore something completely new.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {[
                "Explain a difficult concept",
                "Give me a real-world example",
                "Help me prepare for exams",
              ].map((suggestion) => (
                <span
                  key={suggestion}
                  className="rounded-xl border border-purple-100 bg-white/80 px-3 py-2 text-[11px] font-medium text-[#756d88]"
                >
                  {suggestion}
                </span>
              ))}
            </div>

            <p className="mt-5 text-[10px] text-[#aaa3b8]">
              Select a subject above to get more contextual answers.
            </p>
          </div>
        )}

        {/* Messages */}
        <div className="space-y-8">
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}

          {/* Gemini Typing Indicator */}
          {sendingMessage && (
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-100 bg-white text-purple-600">
                <Bot size={18} />
              </div>

              <div className="rounded-2xl rounded-tl-sm border border-purple-100 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#756d88]">
                    StudyPilot is thinking
                  </span>

                  <div className="flex gap-1">
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-purple-500"
                        style={{
                          animationDelay: `${dot * 150}ms`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div ref={messagesEndRef} />
      </div>

      {/* Error Message */}
      {error && (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-600 sm:mx-5">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>

          <button
            type="button"
            onClick={() => setError("")}
            className="font-semibold hover:text-red-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Chat Input */}
      <ChatInput onSendMessage={handleSendMessage} isLoading={sendingMessage} />
    </section>
  );
}
