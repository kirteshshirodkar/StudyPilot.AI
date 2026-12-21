
"use client";

import { useCallback, useEffect, useState } from "react";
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

  const [activeConversationId, setActiveConversationId] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // ==========================================
  // FETCH INITIAL DATA
  // ==========================================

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

  // ==========================================
  // NEW CONVERSATION
  // ==========================================

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setSelectedSubjectId("");
    setSelectedTopicId("");
    setMobileSidebarOpen(false);
  };

  // ==========================================
  // SELECT CONVERSATION
  // ==========================================

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setMobileSidebarOpen(false);
  };

  // ==========================================
  // DELETE CONVERSATION
  // ==========================================

  const handleDeleteConversation = async (conversationId: string) => {
    try {
      const response = await fetch(
        `/api/ai/assistant/${conversationId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Failed to delete conversation.");
      }

      setConversations((previous) =>
        previous.filter((item) => item.id !== conversationId)
      );

      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
      }
    } catch (error) {
      console.error("Delete conversation error:", error);
      throw error;
    }
  };

  // ==========================================
  // UPDATE CONVERSATIONS
  // ==========================================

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
    <main className="relative isolate min-h-[calc(100dvh-100px)] w-full">

      {/* Ambient Background */}
      <div className="pointer-events-none absolute -left-20 top-10 -z-10 h-72 w-72 rounded-full bg-purple-200/30 blur-[100px]" />

      <div className="pointer-events-none absolute -right-20 bottom-10 -z-10 h-72 w-72 rounded-full bg-violet-200/30 blur-[100px]" />

      <div className="relative flex flex-col gap-5 sm:gap-6">

        {/* ================================== */}
        {/* PAGE HEADER */}
        {/* ================================== */}

        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

          {/* Title Section */}
          <div className="flex min-w-0 items-start gap-3">

            {/* Mobile History Button */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open conversation history"
              aria-expanded={mobileSidebarOpen}
              className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-100 bg-white text-purple-600 shadow-sm transition hover:bg-purple-50 active:scale-95 lg:hidden"
            >
              <Menu size={20} />
            </button>

            {/* Heading */}
            <div className="min-w-0">

              <div className="mb-2 flex flex-wrap items-center gap-2">
                <div className="rounded-xl bg-purple-100 p-2 text-purple-600">
                  <Bot size={18} />
                </div>

                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple-600 sm:text-xs sm:tracking-[0.2em]">
                  Your Personal AI Tutor
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#29243b] sm:text-3xl lg:text-[34px]">
                AI Study Buddy
                <span className="ml-2 text-purple-500">✦</span>
              </h1>

              <p className="mt-1.5 max-w-lg text-xs leading-6 text-[#9993aa] sm:text-sm">
                Ask anything, understand everything, and learn smarter.
              </p>
            </div>
          </div>

          {/* Gemini Badge */}
          <div className="hidden shrink-0 items-center gap-2 rounded-2xl border border-purple-100 bg-white/80 px-4 py-3 shadow-sm backdrop-blur-xl sm:flex">
            <div className="rounded-lg bg-purple-100 p-2">
              <Sparkles size={16} className="text-purple-600" />
            </div>

            <div>
              <p className="text-xs font-semibold text-[#514968]">
                Powered by Gemini
              </p>
              <p className="mt-0.5 text-[10px] text-[#aaa3b8]">
                Your intelligent study companion
              </p>
            </div>
          </div>
        </header>

        {/* ================================== */}
        {/* MAIN ASSISTANT LAYOUT */}
        {/* ================================== */}

        <div className="grid min-h-[560px] grid-cols-1 gap-4 lg:min-h-[680px] lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]">

          {/* Desktop Sidebar */}
          <aside className="hidden min-h-0 lg:block">
            <ConversationSidebar
              conversations={conversations}
              activeConversationId={activeConversationId}
              loading={loading}
              onNewConversation={handleNewConversation}
              onSelectConversation={handleSelectConversation}
              onDeleteConversation={handleDeleteConversation}
            />
          </aside>

          {/* Main Chat */}
          <div className="min-w-0">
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
            />
          </div>
        </div>
      </div>

      {/* ================================== */}
      {/* MOBILE CONVERSATION DRAWER */}
      {/* ================================== */}

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">

          {/* Backdrop */}
          <button
            type="button"
            aria-label="Close conversation history"
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 bg-[#29243b]/40 backdrop-blur-[3px]"
          />

          {/* Drawer */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Conversation history"
            className="absolute inset-y-0 left-0 flex w-[min(86vw,340px)] flex-col border-r border-purple-100 bg-[#faf9ff] p-3 shadow-2xl"
          >

            {/* Drawer Header */}
            <div className="mb-3 flex items-center justify-between px-2 py-2">

              <div>
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-purple-100 p-1.5 text-purple-600">
                    <Bot size={15} />
                  </div>

                  <p className="text-sm font-bold text-[#29243b]">
                    StudyPilot AI
                  </p>
                </div>

                <p className="mt-1 text-[11px] text-[#9993aa]">
                  Your conversation history
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-100 bg-white text-[#756d88] transition hover:bg-purple-50"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Sidebar */}
            <div className="min-h-0 flex-1">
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
          </div>
        </div>
      )}
    </main>
  );
}
