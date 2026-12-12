"use client";

import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Brain,
  Timer,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

type TimerMode = "FOCUS" | "SHORT_BREAK" | "LONG_BREAK";

const MODES: {
  id: TimerMode;
  label: string;
  duration: number;
}[] = [
  { id: "FOCUS", label: "Focus", duration: 25 },
  { id: "SHORT_BREAK", label: "Short Break", duration: 5 },
  { id: "LONG_BREAK", label: "Long Break", duration: 15 },
];

const getDuration = (mode: TimerMode) =>
  MODES.find((item) => item.id === mode)!.duration * 60;

type Subject = {
  id: string;
  name: string;
  color?: string;
};

type Topic = {
  id: string;
  title: string;
};

export default function FocusRoomClient() {
  const [mode, setMode] = useState<TimerMode>("FOCUS");
  const [remaining, setRemaining] = useState(getDuration("FOCUS"));
  const [running, setRunning] = useState(false);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [completedCycles, setCompletedCycles] = useState(0);

  const [busy, setBusy] = useState(false);
  const [timerError, setTimerError] = useState("");

  const completionTriggeredRef = useRef(false);
  const finishTimerRef = useRef<() => void>(() => {});

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");

  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [selectionError, setSelectionError] = useState("");

  const [isRestored, setIsRestored] = useState(false);

  useEffect(() => {
    try {
      const savedTimer = localStorage.getItem("studypilot-focus-timer");

      if (savedTimer) {
        const saved = JSON.parse(savedTimer);

        if (
          ["FOCUS", "SHORT_BREAK", "LONG_BREAK"].includes(saved.mode) &&
          typeof saved.remaining === "number" &&
          typeof saved.running === "boolean"
        ) {
          setMode(saved.mode);
          setRunning(saved.running);
          setEndTime(saved.endTime ?? null);
          setCompletedCycles(saved.completedCycles ?? 0);
          setSelectedSubjectId(saved.selectedSubjectId ?? "");
          setSelectedTopicId(saved.selectedTopicId ?? "");

          const restoredRemaining =
            saved.running && saved.endTime
              ? Math.max(0, Math.ceil((saved.endTime - Date.now()) / 1000))
              : saved.remaining;

          setRemaining(restoredRemaining);
        }
      }
    } catch (error) {
      console.error("TIMER_RESTORE_ERROR:", error);
    } finally {
      setIsRestored(true);
    }
  }, []);

  useEffect(() => {
    if (!isRestored) return;

    const timerState = {
      mode,
      remaining,
      running,
      endTime,
      completedCycles,
      selectedSubjectId,
      selectedTopicId,
    };

    localStorage.setItem("studypilot-focus-timer", JSON.stringify(timerState));
  }, [
    isRestored,
    mode,
    remaining,
    running,
    endTime,
    completedCycles,
    selectedSubjectId,
    selectedTopicId,
  ]);

  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        setSubjectsLoading(true);
        setSelectionError("");

        const response = await fetch("/api/subjects");
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Failed to load subjects.");
        }

        setSubjects(data.subjects);
      } catch (error) {
        console.error("Fetch subjects error:", error);
        setSelectionError(
          error instanceof Error ? error.message : "Unable to load subjects.",
        );
      } finally {
        setSubjectsLoading(false);
      }
    };

    fetchSubjects();
  }, []);

  useEffect(() => {
    if (!selectedSubjectId) {
      setTopics([]);
      setSelectedTopicId("");
      return;
    }

    const controller = new AbortController();

    const fetchTopics = async () => {
      try {
        setTopicsLoading(true);
        setSelectionError("");
        setTopics([]);
        setSelectedTopicId("");

        const response = await fetch(
          `/api/subjects/${selectedSubjectId}/topics`,
          { signal: controller.signal },
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load topics.");
        }

        setTopics(data.topics);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        console.error("Fetch topics error:", error);

        setSelectionError(
          error instanceof Error ? error.message : "Unable to load topics.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setTopicsLoading(false);
        }
      }
    };

    fetchTopics();

    return () => controller.abort();
  }, [selectedSubjectId]);

  // Start or resume the timer locally.
  const startTimer = () => {
    if (busy || running || remaining <= 0) return;

    setTimerError("");
    setEndTime(Date.now() + remaining * 1000);
    setRunning(true);
  };

  // Pause the timer locally.
  const pauseTimer = () => {
    if (!running || busy) return;

    const secondsLeft =
      endTime !== null
        ? Math.max(0, Math.ceil((endTime - Date.now()) / 1000))
        : remaining;

    setRemaining(secondsLeft);
    setRunning(false);
    setEndTime(null);

    if (secondsLeft <= 0) {
      void finishTimerRef.current();
    }
  };

  // Save completed focus sessions. Breaks are never saved.
  const finishTimer = async () => {
    if (busy || completionTriggeredRef.current) return;

    completionTriggeredRef.current = true;
    setRunning(false);
    setEndTime(null);
    setRemaining(0);
    setTimerError("");

    try {
      if (mode === "FOCUS") {
        setBusy(true);

        const duration = getDuration("FOCUS");

        const response = await fetch("/api/pomodoro", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            mode: "FOCUS",
            plannedDurationSeconds: duration,
            subjectId: selectedSubjectId || null,
            topicId: selectedTopicId || null,
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to save completed focus session.",
          );
        }

        // Count only successfully saved focus sessions.
        const nextCompletedCycles = completedCycles + 1;
        setCompletedCycles(nextCompletedCycles);

        const nextMode: TimerMode =
          nextCompletedCycles % 4 === 0 ? "LONG_BREAK" : "SHORT_BREAK";

        setMode(nextMode);
        setRemaining(getDuration(nextMode));
      } else {
        // Break completed. Return to focus without saving anything.
        setMode("FOCUS");
        setRemaining(getDuration("FOCUS"));
      }

      completionTriggeredRef.current = false;
    } catch (error) {
      console.error("COMPLETE_SESSION_ERROR:", error);

      completionTriggeredRef.current = false;
      setRemaining(0);

      setTimerError(
        error instanceof Error
          ? error.message
          : "Unable to save the session. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  };

  // Reset the timer locally without saving anything.
  const resetTimer = () => {
    if (busy) return;

    setRunning(false);
    setEndTime(null);
    setRemaining(getDuration(mode));
    setTimerError("");
    completionTriggeredRef.current = false;
  };

  // Change modes only when the timer is stopped.
  const changeMode = (newMode: TimerMode) => {
    if (running || busy) return;

    setRunning(false);
    setEndTime(null);
    setMode(newMode);
    setRemaining(getDuration(newMode));
    setTimerError("");
    completionTriggeredRef.current = false;
  };

  // Keep a stable reference for the timer interval.
  finishTimerRef.current = finishTimer;

  // Timestamp-based countdown.

  useEffect(() => {
    if (!isRestored || !running || endTime === null) return;

    const interval = setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));

      setRemaining(secondsLeft);

      if (secondsLeft <= 0) {
        setRunning(false);
        setEndTime(null);
        void finishTimerRef.current();
      }
    }, 250);

    return () => clearInterval(interval);
  }, [isRestored, running, endTime]);

  const minutes = Math.floor(remaining / 60)
    .toString()
    .padStart(2, "0");

  const seconds = (remaining % 60).toString().padStart(2, "0");

  const totalDuration = getDuration(mode);
  const progress = remaining / totalDuration;
  const circumference = 2 * Math.PI * 110;
  const strokeOffset = circumference * (1 - progress);

  const currentMode = MODES.find((item) => item.id === mode)!;

  return (
    <div className="min-h-full space-y-8 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#9671e8]">
            <Sparkles size={16} />
            <span>Your personal focus space</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#29243b]">
            Focus Room
          </h1>

          <p className="mt-2 text-sm text-[#9993aa]">
            Stay focused, take breaks, and make every study session count.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start rounded-2xl border border-purple-100 bg-white/80 px-4 py-3 shadow-sm">
          <CheckCircle2 size={19} className="text-emerald-500" />
          <div>
            <p className="text-xs text-[#9993aa]">Completed sessions</p>
            <p className="text-lg font-bold text-[#29243b]">
              {completedCycles}
            </p>
          </div>
        </div>
      </div>

      {/* Main timer area */}
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="relative overflow-hidden rounded-[32px] border border-white/80 bg-white/80 p-6 shadow-[0_12px_45px_rgba(112,82,170,0.07)] sm:p-10">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-purple-100/60 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-indigo-100/50 blur-3xl" />

          <div className="relative z-10">
            {/* Mode selector */}
            <div className="mx-auto flex w-fit flex-wrap justify-center gap-2 rounded-2xl bg-[#f7f5fb] p-2">
              {MODES.map((item) => {
                const active = mode === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => changeMode(item.id)}
                    disabled={running || busy}
                    className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                      active
                        ? "bg-white text-[#7955c8] shadow-sm"
                        : "text-[#9993aa] hover:text-[#51456c]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Subject and Topic Selection */}
            <div className="mx-auto mt-8 w-full max-w-2xl rounded-2xl border border-purple-100 bg-white/75 p-5 shadow-sm">
              <div className="mb-4">
                <h3 className="font-semibold text-[#29243b]">
                  What are you studying today?
                </h3>
                <p className="mt-1 text-xs text-[#9993aa]">
                  Choose a subject and topic for this focus session.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Subject Selection */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#51456c]">
                    Subject
                  </label>

                  <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    disabled={running || busy || subjectsLoading}
                    className="w-full rounded-xl border border-purple-100 bg-[#faf9fd] px-4 py-3 text-sm text-[#51456c] outline-none transition focus:border-[#9671e8] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {subjectsLoading
                        ? "Loading subjects..."
                        : "Select subject"}
                    </option>

                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Topic Selection */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#51456c]">
                    Topic
                  </label>

                  <select
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    disabled={
                      running ||
                      busy ||
                      !selectedSubjectId ||
                      topicsLoading ||
                      topics.length === 0
                    }
                    className="w-full rounded-xl border border-purple-100 bg-[#faf9fd] px-4 py-3 text-sm text-[#51456c] outline-none transition focus:border-[#9671e8] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {!selectedSubjectId
                        ? "Select a subject first"
                        : topicsLoading
                          ? "Loading topics..."
                          : topics.length === 0
                            ? "No topics available"
                            : "Select topic"}
                    </option>

                    {topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectionError && (
                <p className="mt-3 text-xs text-rose-500">{selectionError}</p>
              )}

              {selectedSubjectId && (
                <div className="mt-4 flex items-center gap-2 border-t border-purple-50 pt-3 text-xs text-[#817a91]">
                  <CheckCircle2 size={15} className="text-emerald-500" />

                  <span>
                    {subjects.find((s) => s.id === selectedSubjectId)?.name}
                    {selectedTopicId &&
                      ` · ${topics.find((t) => t.id === selectedTopicId)?.title}`}
                  </span>
                </div>
              )}

              {running && (
                <p className="mt-3 text-xs text-[#9993aa]">
                  Pause or reset the timer before changing your study selection.
                </p>
              )}
            </div>

            {/* Pomodoro cycle progress */}
            <div className="mt-6 flex flex-col items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9993aa]">
                Current Pomodoro Cycle
              </p>

              <div className="flex items-center gap-3">
                {[1, 2, 3, 4].map((cycle) => (
                  <div key={cycle} className="flex flex-col items-center gap-2">
                    <div
                      className={`h-3 w-3 rounded-full transition-colors ${
                        cycle <= completedCycles % 4 ||
                        (completedCycles > 0 && completedCycles % 4 === 0)
                          ? "bg-[#9671e8]"
                          : "bg-purple-100"
                      }`}
                    />

                    <span className="text-[10px] text-[#9993aa]">{cycle}</span>
                  </div>
                ))}
              </div>

              <p className="text-xs text-[#9993aa]">
                {completedCycles % 4 === 0 && completedCycles > 0
                  ? "Cycle completed! Enjoy your long break."
                  : `${completedCycles % 4} of 4 focus sessions completed`}
              </p>
            </div>

            {/* Timer circle */}
            <div className="my-10 flex justify-center">
              <div className="relative flex h-[270px] w-[270px] items-center justify-center sm:h-[310px] sm:w-[310px]">
                <svg
                  className="absolute inset-0 h-full w-full -rotate-90"
                  viewBox="0 0 250 250"
                >
                  <circle
                    cx="125"
                    cy="125"
                    r="110"
                    fill="none"
                    stroke="#f0ebf8"
                    strokeWidth="9"
                  />

                  <circle
                    cx="125"
                    cy="125"
                    r="110"
                    fill="none"
                    stroke={mode === "FOCUS" ? "#9671e8" : "#6bbba1"}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    className="transition-[stroke-dashoffset] duration-300"
                  />
                </svg>

                <div className="text-center">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#9993aa]">
                    {currentMode.label}
                  </p>

                  <div className="text-6xl font-bold tabular-nums tracking-tight text-[#29243b] sm:text-7xl">
                    {minutes}:{seconds}
                  </div>

                  <p className="mt-3 text-sm text-[#9993aa]">
                    {running
                      ? "Stay in the zone"
                      : remaining === 0
                        ? "Session completed!"
                        : "Ready when you are"}
                  </p>
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={resetTimer}
                title="Reset timer"
                disabled={busy}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-100 bg-white text-[#81749c] transition hover:bg-purple-50 hover:text-[#7955c8]"
              >
                <RotateCcw size={19} />
              </button>

              <button
                onClick={
                  running
                    ? pauseTimer
                    : remaining === 0
                      ? finishTimer
                      : startTimer
                }
                disabled={busy}
                className="flex min-w-[160px] items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#9671e8] to-[#7955c8] px-8 py-4 font-semibold text-white shadow-[0_8px_24px_rgba(150,113,232,0.3)] transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                {running
                  ? "Pause"
                  : busy
                    ? "Saving..."
                    : remaining === 0
                      ? "Retry Save"
                      : remaining < totalDuration
                        ? "Resume"
                        : "Start Focus"}
              </button>
            </div>

            {timerError && (
              <p className="mt-4 text-center text-sm font-medium text-rose-500">
                {timerError}
              </p>
            )}

            <p className="mt-6 text-center text-xs text-[#aaa3b8]">
              {running
                ? "You can pause your session whenever you need."
                : "Find a comfortable spot and get ready to focus."}
            </p>
          </div>
        </div>

        {/* Right information panel */}
        <div className="space-y-5">
          <div className="rounded-[28px] border border-white/80 bg-white/80 p-6 shadow-[0_8px_30px_rgba(112,82,170,0.05)]">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-100 text-[#8964d5]">
                <Brain size={21} />
              </div>

              <div>
                <h3 className="font-bold text-[#29243b]">Focus technique</h3>
                <p className="text-xs text-[#9993aa]">The Pomodoro method</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-xs font-bold text-[#8964d5]">
                  1
                </span>
                <p className="text-sm leading-6 text-[#777087]">
                  Focus on one task for 25 minutes.
                </p>
              </div>

              <div className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-xs font-bold text-[#8964d5]">
                  2
                </span>
                <p className="text-sm leading-6 text-[#777087]">
                  Take a 5-minute break to recharge.
                </p>
              </div>

              <div className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-xs font-bold text-[#8964d5]">
                  3
                </span>
                <p className="text-sm leading-6 text-[#777087]">
                  After four focus sessions, take a longer break.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/80 bg-white/80 p-6 shadow-[0_8px_30px_rgba(112,82,170,0.05)]">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Coffee size={20} />
              </div>

              <h3 className="font-bold text-[#29243b]">Your routine</h3>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#817a91]">Focus duration</span>
                <span className="font-semibold text-[#29243b]">25 min</span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-[#817a91]">Short break</span>
                <span className="font-semibold text-[#29243b]">5 min</span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-[#817a91]">Long break</span>
                <span className="font-semibold text-[#29243b]">15 min</span>
              </div>

              <div className="my-2 border-t border-purple-50" />

              <div className="flex items-center justify-between text-sm">
                <span className="text-[#817a91]">Completed today</span>
                <span className="font-bold text-emerald-600">
                  {completedCycles} sessions
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom reminder */}
      <div className="flex items-center gap-4 rounded-2xl border border-purple-100/80 bg-purple-50/60 p-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#9671e8] shadow-sm">
          <Timer size={21} />
        </div>

        <div>
          <p className="text-sm font-semibold text-[#51456c]">
            Small steps lead to big results.
          </p>
          <p className="mt-1 text-xs text-[#9993aa]">
            Put away distractions, focus on one thing, and make this session
            count.
          </p>
        </div>
      </div>
    </div>
  );
}
