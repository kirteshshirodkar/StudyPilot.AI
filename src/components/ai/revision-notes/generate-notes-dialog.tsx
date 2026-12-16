
"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";

type Subject = {
  id: string;
  name: string;
  description: string | null;
};

type Topic = {
  id: string;
  subjectId: string;
  title: string;
  description: string | null;
};

type Difficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

type GenerateNotesDialogProps = {
  onClose: () => void;
  onGenerated: () => Promise<void> | void;
};

const difficulties: {
  value: Difficulty;
  label: string;
  description: string;
}[] = [
  {
    value: "BEGINNER",
    label: "Beginner",
    description: "Simple explanations and fundamentals",
  },
  {
    value: "INTERMEDIATE",
    label: "Intermediate",
    description: "Detailed explanations and examples",
  },
  {
    value: "ADVANCED",
    label: "Advanced",
    description: "In-depth concepts and technical details",
  },
];

export default function GenerateNotesDialog({
  onClose,
  onGenerated,
}: GenerateNotesDialogProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [difficulty, setDifficulty] =
    useState<Difficulty>("INTERMEDIATE");

  const [isLoadingSubjects, setIsLoadingSubjects] = useState(true);
  const [isLoadingTopics, setIsLoadingTopics] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [error, setError] = useState("");

  // Fetch subjects when the dialog opens.
  useEffect(() => {
    const controller = new AbortController();

    async function fetchSubjects() {
      setIsLoadingSubjects(true);
      setError("");

      try {
        const response = await fetch("/api/subjects", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load subjects.");
        }

        const fetchedSubjects: Subject[] = data.subjects ?? [];

        setSubjects(fetchedSubjects);

        if (fetchedSubjects.length > 0) {
          setSelectedSubject(fetchedSubjects[0].id);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load subjects."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingSubjects(false);
        }
      }
    }

    void fetchSubjects();

    return () => controller.abort();
  }, []);

  // Fetch topics whenever the selected subject changes.
  useEffect(() => {
    if (!selectedSubject) {
      setTopics([]);
      setSelectedTopic("");
      return;
    }

    const controller = new AbortController();

    async function fetchTopics() {
      setIsLoadingTopics(true);
      setError("");
      setTopics([]);
      setSelectedTopic("");

      try {
        const response = await fetch(
          `/api/subjects/${selectedSubject}/topics`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load topics.");
        }

        const fetchedTopics: Topic[] = data.topics ?? [];

        setTopics(fetchedTopics);

        if (fetchedTopics.length > 0) {
          setSelectedTopic(fetchedTopics[0].id);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load topics."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingTopics(false);
        }
      }
    }

    void fetchTopics();

    return () => controller.abort();
  }, [selectedSubject]);

  async function handleGenerate() {
    if (!selectedSubject || !selectedTopic) {
      setError("Please select a subject and topic.");
      return;
    }

    setIsGenerating(true);
    setError("");

    try {
      const response = await fetch("/api/ai/revision-notes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subjectId: selectedSubject,
          topicId: selectedTopic,
          difficulty,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to generate revision notes."
        );
      }

      await onGenerated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating notes."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#211936]/40 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isGenerating) {
          onClose();
        }
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-white/80 bg-white p-6 shadow-[0_25px_80px_rgba(45,27,78,0.22)] sm:p-8">
        {/* Header */}
        <div className="mb-7 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg shadow-purple-200">
              <Sparkles size={22} />
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#29243b]">
                Generate Revision Notes
              </h2>
              <p className="mt-1 text-sm text-[#9993aa]">
                Let AI prepare notes for your next study session.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="rounded-xl p-2 text-[#9993aa] transition hover:bg-purple-50 hover:text-[#29243b] disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>

        {/* Subject */}
        <div className="mb-5">
          <label
            htmlFor="revision-subject"
            className="mb-2 block text-sm font-semibold text-[#514967]"
          >
            Select subject
          </label>

          <div className="relative">
            <BookOpen
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9671e8]"
            />

            <select
              id="revision-subject"
              value={selectedSubject}
              onChange={(event) => setSelectedSubject(event.target.value)}
              disabled={isLoadingSubjects || isGenerating || subjects.length === 0}
              className="w-full appearance-none rounded-2xl border border-purple-100 bg-[#faf9ff] py-3.5 pl-11 pr-10 text-sm font-medium text-[#29243b] outline-none transition focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingSubjects ? (
                <option value="">Loading subjects...</option>
              ) : subjects.length === 0 ? (
                <option value="">No subjects available</option>
              ) : (
                subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))
              )}
            </select>

            <ChevronDown
              size={17}
              className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#9993aa]"
            />
          </div>
        </div>

        {/* Topic */}
        <div className="mb-6">
          <label
            htmlFor="revision-topic"
            className="mb-2 block text-sm font-semibold text-[#514967]"
          >
            Select topic
          </label>

          <div className="relative">
            <select
              id="revision-topic"
              value={selectedTopic}
              onChange={(event) => setSelectedTopic(event.target.value)}
              disabled={
                !selectedSubject ||
                isLoadingTopics ||
                isGenerating ||
                topics.length === 0
              }
              className="w-full appearance-none rounded-2xl border border-purple-100 bg-[#faf9ff] px-4 py-3.5 pr-10 text-sm font-medium text-[#29243b] outline-none transition focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingTopics ? (
                <option value="">Loading topics...</option>
              ) : topics.length === 0 ? (
                <option value="">No topics available</option>
              ) : (
                topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))
              )}
            </select>

            <ChevronDown
              size={17}
              className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#9993aa]"
            />
          </div>

          {!isLoadingTopics && selectedSubject && topics.length === 0 && (
            <p className="mt-2 text-xs text-amber-600">
              Add a topic to this subject before generating revision notes.
            </p>
          )}
        </div>

        {/* Difficulty */}
        <div className="mb-6">
          <p className="mb-3 text-sm font-semibold text-[#514967]">
            Choose difficulty level
          </p>

          <div className="grid gap-3">
            {difficulties.map((item) => {
              const isSelected = difficulty === item.value;

              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setDifficulty(item.value)}
                  className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-purple-300 bg-purple-50 shadow-sm shadow-purple-100"
                      : "border-purple-100 bg-white hover:border-purple-200 hover:bg-[#faf9ff]"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-[#29243b]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xs text-[#9993aa]">
                      {item.description}
                    </p>
                  </div>

                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-purple-500 bg-purple-500"
                        : "border-purple-200 bg-white"
                    }`}
                  >
                    {isSelected && (
                      <span className="h-2 w-2 rounded-full bg-white" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-5 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="rounded-2xl border border-purple-100 px-5 py-3 text-sm font-semibold text-[#6f6684] transition hover:bg-purple-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={
              isLoadingSubjects ||
              isLoadingTopics ||
              isGenerating ||
              !selectedSubject ||
              !selectedTopic
            }
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-200 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
          >
            {isGenerating ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Generating notes...
              </>
            ) : (
              <>
                <Sparkles size={17} />
                Generate Notes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
