
"use client";

import { useEffect, useState } from "react";
import { BookOpen, ChevronDown, Loader2 } from "lucide-react";

import type {
  SubjectOption,
  TopicOption,
} from "./study-assistant-page";

interface SubjectSelectorProps {
  subjects: SubjectOption[];
  selectedSubjectId: string;
  selectedTopicId: string;
  onSubjectChange: (subjectId: string) => void;
  onTopicChange: (topicId: string) => void;
}

export default function SubjectSelector({
  subjects,
  selectedSubjectId,
  selectedTopicId,
  onSubjectChange,
  onTopicChange,
}: SubjectSelectorProps) {
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedSubjectId) {
      setTopics([]);
      onTopicChange("");
      return;
    }

    const controller = new AbortController();

    async function fetchTopics() {
      try {
        setLoadingTopics(true);
        setError("");
        setTopics([]);

        const response = await fetch(
          `/api/subjects/${selectedSubjectId}/topics`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("Unable to load topics.");
        }

        const data = await response.json();

        setTopics(data.topics ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        console.error("Topic loading error:", err);
        setError("Couldn't load topics. Please try again.");
      } finally {
        if (!controller.signal.aborted) {
          setLoadingTopics(false);
        }
      }
    }

    fetchTopics();

    return () => controller.abort();
  }, [selectedSubjectId, onTopicChange]);

  const handleSubjectChange = (
    event: React.ChangeEvent<HTMLSelectElement>
  ) => {
    onSubjectChange(event.target.value);
    onTopicChange("");
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {/* Subject Selector */}
      <div className="space-y-2">
        <label
          htmlFor="assistant-subject"
          className="flex items-center gap-2 text-xs font-semibold text-[#756d88]"
        >
          <BookOpen size={14} className="text-purple-500" />
          Subject
        </label>

        <div className="relative">
          <select
            id="assistant-subject"
            value={selectedSubjectId}
            onChange={handleSubjectChange}
            className="w-full appearance-none rounded-xl border border-purple-100 bg-white/80 px-4 py-3 pr-10 text-sm text-[#29243b] outline-none transition focus:border-purple-300 focus:ring-4 focus:ring-purple-100"
          >
            <option value="">General learning</option>

            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>

          <ChevronDown
            size={16}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9993aa]"
          />
        </div>
      </div>

      {/* Topic Selector */}
      <div className="space-y-2">
        <label
          htmlFor="assistant-topic"
          className="flex items-center gap-2 text-xs font-semibold text-[#756d88]"
        >
          <BookOpen size={14} className="text-purple-500" />
          Topic
        </label>

        <div className="relative">
          <select
            id="assistant-topic"
            value={selectedTopicId}
            onChange={(event) => onTopicChange(event.target.value)}
            disabled={!selectedSubjectId || loadingTopics || topics.length === 0}
            className="w-full appearance-none rounded-xl border border-purple-100 bg-white/80 px-4 py-3 pr-10 text-sm text-[#29243b] outline-none transition focus:border-purple-300 focus:ring-4 focus:ring-purple-100 disabled:cursor-not-allowed disabled:bg-purple-50/50 disabled:text-[#aaa3b8]"
          >
            <option value="">
              {!selectedSubjectId
                ? "Select a subject first"
                : loadingTopics
                  ? "Loading topics..."
                  : topics.length === 0
                    ? "No topics available"
                    : "All topics"}
            </option>

            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.title}
              </option>
            ))}
          </select>

          {loadingTopics ? (
            <Loader2
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-purple-500"
            />
          ) : (
            <ChevronDown
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9993aa]"
            />
          )}
        </div>

        {error && (
          <p className="text-xs text-red-500">{error}</p>
        )}
      </div>
    </div>
  );
}
