"use client";

import { useState } from "react";
import { X, Save, Loader2, Sparkles } from "lucide-react";

type Difficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export type EditableRevisionNote = {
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

type EditRevisionNoteDialogProps = {
  note: EditableRevisionNote;
  onClose: () => void;
  onUpdated: (updatedNote: EditableRevisionNote) => void;
};

const difficultyOptions: {
  value: Difficulty;
  label: string;
}[] = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

export default function EditRevisionNoteDialog({
  note,
  onClose,
  onUpdated,
}: EditRevisionNoteDialogProps) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [summary, setSummary] = useState(note.summary ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(note.difficulty);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    if (!title.trim()) {
      setError("Please enter a title.");
      return;
    }

    if (!content.trim()) {
      setError("Note content cannot be empty.");
      return;
    }

    setIsSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/ai/revision-notes/${note.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          summary: summary.trim() || null,
          difficulty,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update revision note.");
      }

      onUpdated(data.revisionNote);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while updating the note.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#211936]/50 p-3 backdrop-blur-sm sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] border border-white/80 bg-white shadow-[0_25px_90px_rgba(45,27,78,0.25)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-purple-100 px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
              <Sparkles size={21} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#29243b]">
                Edit Revision Notes
              </h2>
              <p className="mt-1 text-xs text-[#9993aa]">
                Customize your AI-generated study material.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-xl p-2 text-[#9993aa] transition hover:bg-purple-50 hover:text-[#29243b] disabled:opacity-50"
            aria-label="Close edit dialog"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
          <div>
            <label
              htmlFor="edit-note-title"
              className="mb-2 block text-sm font-semibold text-[#514967]"
            >
              Note title
            </label>

            <input
              id="edit-note-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              disabled={isSaving}
              placeholder="Enter note title"
              className="w-full rounded-2xl border border-purple-100 bg-[#faf9ff] px-4 py-3 text-sm text-[#29243b] outline-none transition placeholder:text-[#b5afc2] focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:opacity-60"
            />

            <p className="mt-1 text-right text-xs text-[#aaa4b8]">
              {title.length}/200
            </p>
          </div>

          <div>
            <label
              htmlFor="edit-note-summary"
              className="mb-2 block text-sm font-semibold text-[#514967]"
            >
              Quick summary
            </label>

            <textarea
              id="edit-note-summary"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              maxLength={10000}
              rows={3}
              disabled={isSaving}
              placeholder="Write a short summary..."
              className="w-full resize-y rounded-2xl border border-purple-100 bg-[#faf9ff] px-4 py-3 text-sm leading-6 text-[#29243b] outline-none transition placeholder:text-[#b5afc2] focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="edit-note-difficulty"
              className="mb-2 block text-sm font-semibold text-[#514967]"
            >
              Difficulty level
            </label>

            <select
              id="edit-note-difficulty"
              value={difficulty}
              onChange={(event) =>
                setDifficulty(event.target.value as Difficulty)
              }
              disabled={isSaving}
              className="w-full rounded-2xl border border-purple-100 bg-[#faf9ff] px-4 py-3 text-sm text-[#29243b] outline-none transition focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:opacity-60"
            >
              {difficultyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label
                htmlFor="edit-note-content"
                className="text-sm font-semibold text-[#514967]"
              >
                Revision notes content
              </label>

              <span className="text-xs text-purple-500">
                Markdown supported
              </span>
            </div>

            <textarea
              id="edit-note-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={16}
              disabled={isSaving}
              placeholder="Write your revision notes using Markdown..."
              spellCheck
              className="w-full resize-y rounded-2xl border border-purple-100 bg-[#faf9ff] px-4 py-4 font-mono text-sm leading-7 text-[#514967] outline-none transition placeholder:font-sans placeholder:text-[#b5afc2] focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:opacity-60"
            />

            <p className="mt-2 text-xs text-[#9993aa]">
              You can use Markdown headings, bullet points, numbered lists,
              tables and code blocks. Formatting will appear in the viewer.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-purple-100 bg-white px-6 py-5 sm:flex-row sm:justify-end sm:px-8">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-2xl border border-purple-100 px-5 py-3 text-sm font-semibold text-[#6f6684] transition hover:bg-purple-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !title.trim() || !content.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200 transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Saving changes...
              </>
            ) : (
              <>
                <Save size={17} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
