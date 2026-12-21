
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Bot,
  Sparkles,
  BookOpen,
  Loader2,
  AlertCircle,
  X,
  GraduationCap,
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
}

const suggestions = [
  {
    title: "Explain a concept",
    description: "Break down difficult topics",
    prompt: "Explain a difficult concept from my subject in simple terms.",
    icon: BookOpen,
  },
  {
    title: "Real-world example",
    description: "Connect theory to practice",
    prompt: "Give me a practical real-world example related to my subject.",
    icon: GraduationCap,
  },
  {
    title: "Exam preparation",
    description: "Prepare with focused questions",
    prompt: "Help me prepare for my exams with important questions and answers.",
    icon: Sparkles,
  },
];

export default function ChatInterface({
  conversationId,
  subjects,
  selectedSubjectId,
  selectedTopicId,
  onSubjectChange,
  onTopicChange,
  onConversationCreated,
  onConversationUpdated,
}: ChatInterfaceProps) {
  const [conversation, setConversation] =
    useState<AIConversation | null>(null);

  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, sendingMessage, scrollToBottom]);

  // Load existing conversation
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

        const response = await fetch(
          `/api/ai/assistant/${conversationId}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Unable to load conversation."
          );
        }

        const loadedConversation: AIConversation =
          data.conversation;

        setConversation(loadedConversation);
        setMessages(loadedConversation.messages ?? []);
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading this conversation."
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

  // Send message
  const handleSendMessage = async (question: string) => {
    if (!question.trim() || sendingMessage) return;

    setError("");
    setSendingMessage(true);

    const previousMessages = messages;

    const userMessage: AIMessage = {
      id: `temp-user-${Date.now()}`,
      role: "USER",
      content: question,
      createdAt: new Date().toISOString(),
    };

    setMessages((previous) => [...previous, userMessage]);

    try {
      let response: Response;

      // Create new conversation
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
          throw new Error(
            data.error || "Failed to create conversation."
          );
        }

        const createdConversation: AIConversation =
          data.conversation;

        if (!createdConversation?.id) {
          throw new Error(
            "The server did not return the created conversation."
          );
        }

        setConversation(createdConversation);
        setMessages(createdConversation.messages ?? []);

        onConversationCreated(createdConversation);

        return;
      }

      // Send follow-up message
      response = await fetch(
        `/api/ai/assistant/${conversationId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ question }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to send message."
        );
      }

      // Refresh conversation from database
      const conversationResponse = await fetch(
        `/api/ai/assistant/${conversationId}`,
        { cache: "no-store" }
      );

      if (!conversationResponse.ok) {
        throw new Error(
          "Your message was processed, but the conversation could not be refreshed. Please reopen it."
        );
      }

      const conversationData =
        await conversationResponse.json();

      const updatedConversation: AIConversation =
        conversationData.conversation;

      setConversation(updatedConversation);
      setMessages(updatedConversation.messages ?? []);

      onConversationUpdated(updatedConversation);
    } catch (err) {
      console.error("Message sending error:", err);

      setMessages(previousMessages);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to send your message. Please try again."
      );

      throw err;
    } finally {
      setSendingMessage(false);
    }
  };

  // Loading state
  if (loadingConversation) {
    return (
      <div className="flex min-h-[65dvh] items-center justify-center rounded-[24px] border border-purple-100/80 bg-white/80 shadow-[0_10px_40px_rgba(112,82,180,0.06)] backdrop-blur-xl">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-purple-100 to-violet-100 text-purple-600">
            <Loader2 size={28} className="animate-spin" />
          </div>

          <div className="text-center">
            <p className="text-sm font-bold text-[#514968]">
              Loading your conversation
            </p>
            <p className="mt-1 text-xs text-[#aaa3b8]">
              Getting your previous messages ready...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="flex h-[calc(100dvh-190px)] min-h-[520px] max-h-[900px] flex-col overflow-hidden rounded-[22px] border border-purple-100/80 bg-white/85 shadow-[0_12px_45px_rgba(112,82,180,0.07)] backdrop-blur-xl sm:rounded-[26px]">

      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-purple-100/70 bg-white/80 px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-gradient-to-br from-[#8967e8] to-[#a17be9] text-white shadow-md shadow-purple-200/50 sm:h-11 sm:w-11">
            <Bot size={21} />

            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-green-400" />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[#29243b] sm:text-[15px]">
              StudyPilot AI
            </h2>

            <p className="mt-0.5 truncate text-[10px] text-[#9993aa] sm:text-[11px]">
              Your personal learning assistant
            </p>
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-2 rounded-full border border-green-100 bg-green-50/80 px-3 py-1.5 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
          <span className="text-[10px] font-semibold text-green-700">
            Ready to help
          </span>
        </div>
      </div>

      {/* Subject Selector */}
      {!conversationId && (
        <div className="shrink-0 border-b border-purple-100/70 bg-purple-50/25 px-4 py-3 sm:px-5 sm:py-4">
          <SubjectSelector
            subjects={subjects}
            selectedSubjectId={selectedSubjectId}
            selectedTopicId={selectedTopicId}
            onSubjectChange={onSubjectChange}
            onTopicChange={onTopicChange}
          />
        </div>
      )}

      {/* Conversation Context */}
      {conversationId && conversation && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-purple-100/70 bg-purple-50/25 px-4 py-3 sm:px-5">
          <BookOpen size={14} className="shrink-0 text-purple-500" />

          <span className="text-[11px] font-semibold text-[#756d88]">
            Learning context
          </span>

          <span className="rounded-lg bg-purple-100/80 px-2.5 py-1 text-[10px] font-semibold text-purple-700">
            {conversation.subject?.name ?? "General learning"}
          </span>

          {conversation.topic && (
            <span className="max-w-full truncate rounded-lg bg-white px-2.5 py-1 text-[10px] font-medium text-[#756d88]">
              {conversation.topic.title}
            </span>
          )}
        </div>
      )}

      {/* Scrollable Messages Area */}
      <div
        ref={messagesContainerRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6"
      >
        {messages.length === 0 && !sendingMessage && (
          <div className="flex min-h-full flex-col items-center justify-center py-8 text-center">

            <div className="mb-5 flex h-[76px] w-[76px] items-center justify-center rounded-[25px] bg-gradient-to-br from-purple-100 via-violet-100 to-indigo-100 text-purple-600 shadow-inner">
              <Sparkles size={32} />
            </div>

            <span className="mb-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.13em] text-purple-600">
              Your AI study companion
            </span>

            <h3 className="text-xl font-bold tracking-tight text-[#29243b] sm:text-2xl">
              What shall we learn today?
            </h3>

            <p className="mt-2 max-w-sm text-xs leading-6 text-[#9993aa] sm:text-sm">
              Ask questions, understand complex concepts, and
              make your study sessions more productive.
            </p>

            {/* Suggestion Cards */}
            <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {suggestions.map((suggestion) => {
                const Icon = suggestion.icon;

                return (
                  <button
                    key={suggestion.title}
                    type="button"
                    disabled={sendingMessage}
                    onClick={() =>
                      handleSendMessage(suggestion.prompt).catch(() => {})
                    }
                    className="group flex items-center gap-3 rounded-2xl border border-purple-100/80 bg-white/80 p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-200 hover:bg-purple-50/50 hover:shadow-md hover:shadow-purple-100/50 disabled:opacity-50 sm:flex-col sm:items-start sm:p-4"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 transition-colors group-hover:bg-purple-100">
                      <Icon size={17} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#514968]">
                        {suggestion.title}
                      </p>
                      <p className="mt-1 text-[10px] leading-4 text-[#aaa3b8]">
                        {suggestion.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="mt-6 text-[10px] text-[#aaa3b8]">
              Select a subject above for more contextual answers.
            </p>
          </div>
        )}

        {/* Messages */}
        <div className="space-y-5 sm:space-y-6">
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
            />
          ))}
        </div>

        {/* Typing Indicator */}
        {sendingMessage && (
          <div className="mt-5 flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-100 bg-white text-purple-600 shadow-sm">
              <Bot size={18} />
            </div>

            <div className="rounded-2xl rounded-tl-sm border border-purple-100/80 bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center gap-2.5">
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

        <div ref={messagesEndRef} />
      </div>

      {/* Error Message */}
      {error && (
        <div className="mx-3 mb-2 flex shrink-0 items-start gap-2 rounded-xl border border-red-100 bg-red-50/90 px-3 py-2.5 sm:mx-5">
          <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-500" />

          <p className="flex-1 text-xs leading-5 text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-red-400 transition-colors hover:bg-red-100 hover:text-red-700"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Chat Input */}
      <div className="shrink-0 border-t border-purple-100/70 bg-white/90">
        <ChatInput
          onSendMessage={handleSendMessage}
          isLoading={sendingMessage}
        />
      </div>
    </section>
  );
}
