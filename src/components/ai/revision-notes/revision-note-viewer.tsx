"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  X,
  BookOpen,
  CalendarDays,
  Clock3,
  Loader2,
  AlertCircle,
  Sparkles,
  Pencil,
  Trash2,
  AlertTriangle,
} from "lucide-react";

import EditRevisionNoteDialog, {
  type EditableRevisionNote,
} from "./edit-revision-note-dialog";

type Difficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

type RevisionNote = {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  difficulty: Difficulty;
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

type RevisionNoteViewerProps = {
  noteId: string;
  onClose: () => void;
  onDeleted: () => Promise<void> | void;
  onUpdated: () => Promise<void> | void;
};

const difficultyStyles: Record<Difficulty, string> = {
  BEGINNER: "bg-emerald-50 text-emerald-700 border-emerald-100",
  INTERMEDIATE: "bg-amber-50 text-amber-700 border-amber-100",
  ADVANCED: "bg-violet-50 text-violet-700 border-violet-100",
};

export default function RevisionNoteViewer({
  noteId,
  onClose,
  onDeleted,
  onUpdated,
}: RevisionNoteViewerProps) {
  const [note, setNote] = useState<RevisionNote | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  useEffect(() => {
    const controller = new AbortController();

    async function fetchNote() {
      setIsLoading(true);
      setError("");

      try {
        const response = await fetch(`/api/ai/revision-notes/${noteId}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load revision note.");
        }

        setNote(data.revisionNote);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load this revision note.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void fetchNote();

    return () => controller.abort();
  }, [noteId]);

  // Close the viewer when Escape is pressed.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const formattedDate = note
    ? new Date(note.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  // delete handeler

  async function handleDelete() {
    if (!note) return;

    setIsDeleting(true);
    setDeleteError("");

    try {
      const response = await fetch(`/api/ai/revision-notes/${note.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete revision note.");
      }

      setShowDeleteConfirm(false);

      await onDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete revision note.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#211936]/50 p-3 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-white/80 bg-[#fdfcff] shadow-[0_25px_90px_rgba(45,27,78,0.25)]">
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-purple-100/80 bg-white/90 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <BookOpen size={20} />
            </div>

            <div>
              <p className="text-sm font-bold text-[#29243b]">Revision Notes</p>
              <p className="text-xs text-[#9993aa]">
                Your AI-generated study material
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#9993aa] transition hover:bg-purple-50 hover:text-[#29243b]"
            aria-label="Close viewer"
          >
            <X size={21} />
          </button>
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-3">
              <Loader2 className="animate-spin text-purple-600" size={32} />
              <p className="text-sm font-medium text-[#9993aa]">
                Loading your revision notes...
              </p>
            </div>
          ) : error ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
                <AlertCircle size={26} />
              </div>

              <h3 className="text-lg font-bold text-[#29243b]">
                Unable to load notes
              </h3>

              <p className="mt-2 max-w-md text-sm text-[#9993aa]">{error}</p>

              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700"
              >
                Close
              </button>
            </div>
          ) : note ? (
            <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-10 sm:py-10">
              {/* Note heading */}
              <div className="mb-8">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-purple-100 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                    {note.subject.name}
                  </span>

                  {note.topic && (
                    <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      {note.topic.title}
                    </span>
                  )}

                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      difficultyStyles[note.difficulty]
                    }`}
                  >
                    {note.difficulty.charAt(0) +
                      note.difficulty.slice(1).toLowerCase()}
                  </span>
                </div>

                <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-[#29243b] sm:text-4xl">
                  {note.title}
                </h1>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9993aa]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={14} />
                    Created {formattedDate}
                  </span>

                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 size={14} />
                    AI-generated study material
                  </span>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowEditDialog(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-700 transition hover:bg-purple-50"
                  >
                    <Pencil size={16} />
                    Edit Notes
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError("");
                      setShowDeleteConfirm(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-100 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                    Delete Notes
                  </button>
                </div>
              </div>

              {/* Summary */}
              {note.summary && (
                <div className="mb-8 rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50 to-violet-50/60 p-5 sm:p-6">
                  <div className="mb-3 flex items-center gap-2">
                    <Sparkles size={17} className="text-purple-600" />
                    <h2 className="text-sm font-bold text-[#514967]">
                      Quick Summary
                    </h2>
                  </div>

                  <p className="whitespace-pre-wrap text-sm leading-7 text-[#655d77]">
                    {note.summary}
                  </p>
                </div>
              )}

              {/* Markdown content */}
              <article
                className="
                  revision-markdown
                  text-[15px] leading-8 text-[#514967]
                  [&>h1]:mb-5 [&>h1]:mt-9 [&>h1]:text-2xl [&>h1]:font-extrabold [&>h1]:text-[#29243b]
                  [&>h2]:mb-4 [&>h2]:mt-9 [&>h2]:border-b [&>h2]:border-purple-100 [&>h2]:pb-2 [&>h2]:text-xl [&>h2]:font-bold [&>h2]:text-[#29243b]
                  [&>h3]:mb-3 [&>h3]:mt-7 [&>h3]:text-lg [&>h3]:font-bold [&>h3]:text-[#514967]
                  [&_p]:mb-5
                  [&_strong]:font-bold [&_strong]:text-[#29243b]
                  [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6
                  [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6
                  [&_li]:pl-1
                  [&_a]:font-semibold [&_a]:text-purple-600 [&_a]:underline
                  [&_blockquote]:my-6 [&_blockquote]:border-l-4 [&_blockquote]:border-purple-300 [&_blockquote]:bg-purple-50/70 [&_blockquote]:py-3 [&_blockquote]:pl-5 [&_blockquote]:pr-4 [&_blockquote]:text-[#655d77]
                  [&_hr]:my-8 [&_hr]:border-purple-100
                  [&_table]:my-6 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm
                  [&_th]:border [&_th]:border-purple-100 [&_th]:bg-purple-50 [&_th]:px-3 [&_th]:py-3 [&_th]:text-left [&_th]:font-bold [&_th]:text-[#514967]
                  [&_td]:border [&_td]:border-purple-100 [&_td]:px-3 [&_td]:py-3
                  [&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-2xl [&_pre]:bg-[#29243b] [&_pre]:p-5 [&_pre]:text-sm [&_pre]:leading-6 [&_pre]:text-purple-50
                  [&_code]:rounded-md [&_code]:bg-purple-50 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:text-purple-700
                  [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-purple-50
                "
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {note.content}
                </ReactMarkdown>
              </article>

              <div className="mt-12 border-t border-purple-100 pt-5 text-center">
                <p className="text-xs text-[#aaa4b8]">
                  Generated with StudyPilot AI
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {showEditDialog && note && (
        <EditRevisionNoteDialog
          note={note}
          onClose={() => setShowEditDialog(false)}
          onUpdated={async (updatedNote) => {
            setNote(updatedNote);
            setShowEditDialog(false);
            await onUpdated();
          }}
        />
      )}

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#211936]/50 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setShowDeleteConfirm(false);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-note-title"
            aria-describedby="delete-note-description"
            className="w-full max-w-md rounded-[26px] border border-white/80 bg-white p-6 shadow-[0_25px_80px_rgba(45,27,78,0.25)] sm:p-7"
          >
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-500">
              <AlertTriangle size={23} />
            </div>

            <h3
              id="delete-note-title"
              className="text-xl font-bold text-[#29243b]"
            >
              Delete revision notes?
            </h3>

            <p
              id="delete-note-description"
              className="mt-3 text-sm leading-6 text-[#827b92]"
            >
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[#514967]">
                &quot;{note?.title}&quot;
              </span>
              ? This action cannot be undone.
            </p>

            {deleteError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600"
              >
                {deleteError}
              </div>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="rounded-xl border border-purple-100 px-5 py-3 text-sm font-semibold text-[#6f6684] transition hover:bg-purple-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete Permanently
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
