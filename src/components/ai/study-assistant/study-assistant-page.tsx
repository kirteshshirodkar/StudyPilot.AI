"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Sparkles, Menu, X } from "lucide-react";

import ConversationSidebar from "./conversation-sidebar";
import ChatInterface from "./chat-interface";

export interface SubjectOption {
  id: string;
  name: string;
  color: string;
  description?: string | null;
}

export interface TopicOption {
  id: string;
  subjectId: string;
  title: string;
  description?: string | null;
}

export interface AIMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
}

export interface AIConversation {
  id: string;
  title: string;
  subjectId: string | null;
  topicId: string | null;
  subject: {
    id: string;
    name: string;
    color: string;
  } | null;
  topic: {
    id: string;
    title: string;
  } | null;
  messages: AIMessage[];
  createdAt: string;
  updatedAt: string;
}

export default function StudyAssistantPage() {
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [loading, setLoading] = useState(true);

  // Fullscreen state
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await workspaceRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen toggle error:", error);
    }
  };

  // Keep React state synchronized with browser fullscreen changes.
  // This also handles exiting with the Escape key.
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === workspaceRef.current);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const fetchInitialData = useCallback(async () => {
    try {
      setLoading(true);

      const [conversationResponse, subjectResponse] = await Promise.all([
        fetch("/api/ai/assistant", { cache: "no-store" }),
        fetch("/api/subjects", { cache: "no-store" }),
      ]);

      if (!conversationResponse.ok || !subjectResponse.ok) {
        throw new Error("Failed to load study assistant data.");
      }

      const conversationData = await conversationResponse.json();
      const subjectData = await subjectResponse.json();

      setConversations(conversationData.conversations ?? []);
      setSubjects(subjectData.subjects ?? []);
    } catch (error) {
      console.error("Study Buddy initialization error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setSelectedSubjectId("");
    setSelectedTopicId("");
  };

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
  };

  const handleDeleteConversation = async (conversationId: string) => {
    try {
      const response = await fetch(`/api/ai/assistant/${conversationId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete conversation.");
      }

      setConversations((previous) =>
        previous.filter((item) => item.id !== conversationId),
      );

      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
      }
    } catch (error) {
      console.error("Delete conversation error:", error);
      throw error;
    }
  };

  const handleConversationCreated = (conversation: AIConversation) => {
    setConversations((previous) => [
      conversation,
      ...previous.filter((item) => item.id !== conversation.id),
    ]);

    setActiveConversationId(conversation.id);
  };

  const handleConversationUpdated = (conversation: AIConversation) => {
    setConversations((previous) => [
      conversation,
      ...previous.filter((item) => item.id !== conversation.id),
    ]);
  };

  return (
    <div className="relative isolate min-h-0">
      {/* Ambient background */}
      <div className="pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-purple-200/30 blur-[100px]" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-violet-200/30 blur-[100px]" />

      <div className="relative z-10 flex min-h-0 flex-col gap-5">
        {/* Page heading */}
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open conversation history"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-100 bg-white text-purple-600 shadow-sm lg:hidden"
              >
                <Menu size={20} />
              </button>

              <div>
                <div className="mb-2 flex items-center gap-2">
                  <div className="rounded-xl bg-purple-100 p-2 text-purple-600">
                    <Bot size={19} />
                  </div>

                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-600">
                    Your Personal AI Tutor
                  </span>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[#29243b] sm:text-3xl">
                  AI Study Buddy
                  <span className="ml-2 inline-block">✦</span>
                </h1>

                <p className="mt-2 text-sm text-[#9993aa]">
                  Ask anything, understand everything, and learn smarter.
                </p>
              </div>
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-2 rounded-2xl border border-purple-100 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-xl sm:flex">
            <Sparkles size={17} className="text-purple-500" />
            <span className="text-xs font-medium text-[#756d88]">
              Powered by Gemini AI
            </span>
          </div>
        </div>

        {/* Desktop workspace */}

        <div
          ref={workspaceRef}
          className={`
    grid min-h-[650px] w-full min-w-0 grid-cols-1 gap-4
    lg:grid-cols-[320px_minmax(0,1fr)]
    xl:grid-cols-[350px_minmax(0,1fr)]
    lg:h-[calc(100dvh-220px)] lg:min-h-[560px] lg:max-h-[1000px]
    lg:overflow-hidden
    ${
      isFullscreen
        ? `
          fixed inset-0 z-[200]
          !h-dvh !w-screen !max-h-none !min-h-0
          !grid-cols-1 !gap-0 !overflow-hidden
          !rounded-none bg-[#f8f7ff]
          p-0
          lg:!grid-cols-[320px_minmax(0,1fr)]
          xl:!grid-cols-[350px_minmax(0,1fr)]
          lg:!gap-5 lg:p-5
        `
        : ""
    }
  `}
        >
          {/* Desktop sidebar */}
          <div className="hidden min-h-0 overflow-hidden lg:block">
            <ConversationSidebar
              conversations={conversations}
              activeConversationId={activeConversationId}
              loading={loading}
              onNewConversation={handleNewConversation}
              onSelectConversation={handleSelectConversation}
              onDeleteConversation={handleDeleteConversation}
              className="h-full"
            />
          </div>

          {/* Main chat */}
          <div className="min-h-0 min-w-0 overflow-hidden">
            <ChatInterface
              key={activeConversationId ?? "new-conversation"}
              conversationId={activeConversationId}
              subjects={subjects}
              selectedSubjectId={selectedSubjectId}
              selectedTopicId={selectedTopicId}
              onSubjectChange={setSelectedSubjectId}
              onTopicChange={setSelectedTopicId}
              onConversationCreated={handleConversationCreated}
              onConversationUpdated={handleConversationUpdated}
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
            />
          </div>
        </div>

        {/* Mobile conversation drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-[100] lg:hidden">
            <button
              type="button"
              aria-label="Close conversation history"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute inset-0 bg-[#29243b]/35 backdrop-blur-sm"
            />

            <div className="absolute inset-y-0 left-0 flex w-[min(85vw,340px)] flex-col bg-[#faf9ff] p-3 shadow-2xl animate-in slide-in-from-left duration-200">
              <div className="mb-3 flex items-center justify-between px-2 py-1">
                <div>
                  <p className="text-sm font-bold text-[#29243b]">
                    Conversation History
                  </p>
                  <p className="text-xs text-[#9993aa]">
                    Your previous study sessions
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-100 bg-white text-[#756d88]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="min-h-0 flex-1">
                <ConversationSidebar
                  conversations={conversations}
                  activeConversationId={activeConversationId}
                  loading={loading}
                  onNewConversation={() => {
                    handleNewConversation();
                    setMobileSidebarOpen(false);
                  }}
                  onSelectConversation={(id) => {
                    handleSelectConversation(id);
                    setMobileSidebarOpen(false);
                  }}
                  onDeleteConversation={handleDeleteConversation}
                  className="h-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
