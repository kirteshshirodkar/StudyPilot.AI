"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  BookMarked,
  Brain,
  CalendarDays,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  AlertCircle,
  Plus,
} from "lucide-react";

import GenerateNotesDialog from "./generate-notes-dialog";
import RevisionNoteViewer from "./revision-note-viewer";
// ==========================================
// TYPES
// ==========================================

type RevisionNote = {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  difficulty: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  createdAt: string;
  updatedAt: string;

  subject: {
    id: string;
    name: string;
    color: string;
  };

  topic: {
    id: string;
    title: string;
  } | null;
};

type RevisionNotesResponse = {
  success: boolean;
  message?: string;
  count?: number;
  revisionNotes?: RevisionNote[];
};

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function RevisionNotesPage() {
  const [revisionNotes, setRevisionNotes] = useState<RevisionNote[]>([]);
  const [search, setSearch] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);

  // ==========================================
  // FETCH REVISION NOTES
  // ==========================================

  const fetchRevisionNotes = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/ai/revision-notes", {
        method: "GET",
        cache: "no-store",
      });

      const data: RevisionNotesResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch revision notes.");
      }

      setRevisionNotes(data.revisionNotes ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load revision notes.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRevisionNotes();
  }, [fetchRevisionNotes]);

  // ==========================================
  // SEARCH
  // ==========================================

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return revisionNotes;

    return revisionNotes.filter((note) => {
      return (
        note.title.toLowerCase().includes(query) ||
        note.subject.name.toLowerCase().includes(query) ||
        note.topic?.title.toLowerCase().includes(query) ||
        note.summary?.toLowerCase().includes(query)
      );
    });
  }, [revisionNotes, search]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const totalNotes = revisionNotes.length;

  const subjectCount = new Set(revisionNotes.map((note) => note.subject.id))
    .size;

  const advancedNotes = revisionNotes.filter(
    (note) => note.difficulty === "ADVANCED",
  ).length;

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="relative min-h-full space-y-8 pb-10">
      {/* PAGE HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-700">
              YOUR AI LEARNING LIBRARY
            </span>

            <Sparkles size={15} className="text-purple-400" />
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#29243b] sm:text-4xl">
            Revision Notes
          </h1>

          <p className="mt-2 text-sm text-[#9993aa] sm:text-base">
            Your AI-generated study material, organized in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGenerateDialog(true)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200 transition hover:-translate-y-0.5 hover:shadow-xl"
        >
          <Plus size={18} />
          Generate Notes
        </button>

        <button
          type="button"
          onClick={fetchRevisionNotes}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-purple-100 bg-white/80 px-5 py-3 text-sm font-semibold text-purple-700 shadow-sm transition hover:bg-purple-50 disabled:opacity-60"
        >
          <RefreshCw size={17} className={isLoading ? "animate-spin" : ""} />
          Refresh Notes
        </button>
      </div>

      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Notes"
          value={totalNotes}
          subtitle="Saved revision notes"
          icon={<FileText size={21} />}
          iconColor="text-purple-600"
          iconBg="bg-purple-100"
        />

        <StatCard
          title="Subjects Covered"
          value={subjectCount}
          subtitle="Subjects with saved notes"
          icon={<BookOpen size={21} />}
          iconColor="text-blue-600"
          iconBg="bg-blue-100"
        />

        <StatCard
          title="Advanced Notes"
          value={advancedNotes}
          subtitle="Advanced difficulty notes"
          icon={<Brain size={21} />}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-100"
        />
      </div>

      {/* NOTES LIBRARY */}

      <section className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#29243b]">
              Your Revision Library
            </h2>

            <p className="mt-1 text-sm text-[#9993aa]">
              Browse and organize your generated study notes.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#aaa3ba]"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search revision notes..."
              className="w-full rounded-2xl border border-purple-100/80 bg-white/75 py-3 pl-11 pr-4 text-sm text-[#29243b] outline-none backdrop-blur-xl transition placeholder:text-[#b2adbf] focus:border-purple-300 focus:ring-4 focus:ring-purple-100/70"
            />
          </div>
        </div>

        {/* ERROR STATE */}

        {error && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-100 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle size={20} className="mt-0.5 shrink-0 text-red-500" />

              <div>
                <p className="text-sm font-semibold text-red-700">
                  Unable to load revision notes
                </p>

                <p className="mt-1 text-sm text-red-600">{error}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchRevisionNotes}
              className="rounded-xl bg-red-100 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-200"
            >
              Try Again
            </button>
          </div>
        )}

        {/* LOADING STATE */}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="animate-pulse rounded-3xl border border-purple-100/70 bg-white/70 p-6"
              >
                <div className="h-11 w-11 rounded-2xl bg-purple-100" />
                <div className="mt-5 h-5 w-3/4 rounded-lg bg-purple-100" />
                <div className="mt-3 h-3 w-full rounded bg-purple-50" />
                <div className="mt-2 h-3 w-2/3 rounded bg-purple-50" />
                <div className="mt-6 h-10 rounded-xl bg-purple-50" />
              </div>
            ))}
          </div>
        ) : !error && filteredNotes.length > 0 ? (
          /* REVISION NOTES GRID */

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredNotes.map((note) => (
              <RevisionNoteCard
                key={note.id}
                note={note}
                onOpen={() => setSelectedNoteId(note.id)}
              />
            ))}
          </div>
        ) : !error ? (
          /* EMPTY STATE */

          <div className="rounded-3xl border border-purple-100/80 bg-white/65 px-6 py-14 text-center shadow-sm backdrop-blur-xl">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">
              {search ? <Search size={27} /> : <BookMarked size={27} />}
            </div>

            <h3 className="text-lg font-bold text-[#29243b]">
              {search
                ? "No revision notes found"
                : "Your revision library is empty"}
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#9993aa]">
              {search
                ? "Try searching with another title, subject or topic."
                : "Generate your first set of AI-powered revision notes to start building your learning library."}
            </p>
          </div>
        ) : null}
      </section>

      {showGenerateDialog && (
        <GenerateNotesDialog
          onClose={() => setShowGenerateDialog(false)}
          onGenerated={async () => {
            setShowGenerateDialog(false);
            await fetchRevisionNotes();
          }}
        />
      )}

      {selectedNoteId && (
        <RevisionNoteViewer
          noteId={selectedNoteId}
          onClose={() => setSelectedNoteId(null)}
          onUpdated={fetchRevisionNotes}
          onDeleted={async () => {
            setSelectedNoteId(null);
            await fetchRevisionNotes();
          }}
        />
      )}
    </div>
  );
}

// ==========================================
// STATISTICS CARD
// ==========================================

function StatCard({
  title,
  value,
  subtitle,
  icon,
  iconColor,
  iconBg,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
}) {
  return (
    <div className="rounded-3xl border border-white/80 bg-white/70 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl transition hover:-translate-y-1 hover:shadow-lg hover:shadow-purple-100/60">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#9993aa]">{title}</p>

        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-[#29243b]">
        {value}
      </p>

      <p className="mt-1 text-xs text-[#aaa3ba]">{subtitle}</p>
    </div>
  );
}

// ==========================================
// REVISION NOTE CARD
// ==========================================

function RevisionNoteCard({
  note,
  onOpen,
}: {
  note: RevisionNote;
  onOpen: () => void;
}) {
  const difficultyStyles = {
    BEGINNER: "bg-emerald-50 text-emerald-700",
    INTERMEDIATE: "bg-blue-50 text-blue-700",
    ADVANCED: "bg-orange-50 text-orange-700",
  };

  return (
    <article
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className="group relative overflow-hidden rounded-3xl border border-white/80 bg-white/75 p-5 shadow-[0_8px_30px_rgba(112,82,170,0.06)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-purple-100/70 cursor-pointer transition-all hover:-translate-y-1 hover:border-purple-200 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-purple-100"
    >
      {/* Subject color indicator */}

      <div
        className="absolute left-0 top-0 h-1.5 w-full"
        style={{ backgroundColor: note.subject.color }}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">
          <FileText size={23} />
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${difficultyStyles[note.difficulty]}`}
        >
          {note.difficulty.charAt(0) + note.difficulty.slice(1).toLowerCase()}
        </span>
      </div>

      <h3 className="mt-5 line-clamp-2 text-lg font-bold text-[#29243b] transition group-hover:text-purple-700">
        {note.title}
      </h3>

      <p className="mt-2 min-h-10 line-clamp-2 text-sm leading-5 text-[#9993aa]">
        {note.summary || "No summary available for this note."}
      </p>

      <div className="mt-5 space-y-3 border-t border-purple-100/70 pt-4  ">
        <div className="flex items-center gap-2 text-sm text-[#77728e]">
          <BookOpen size={15} className="shrink-0 text-purple-500" />
          <span className="truncate">{note.subject.name}</span>
        </div>

        {note.topic && (
          <div className="flex items-center gap-2 text-sm text-[#77728e]">
            <BookMarked size={15} className="shrink-0 text-blue-500" />
            <span className="truncate">{note.topic.title}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-[#aaa3ba]">
          <CalendarDays size={14} />
          Created{" "}
          {new Date(note.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>
    </article>
  );
}
