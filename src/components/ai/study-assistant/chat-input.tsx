
"use client";

import {
  useCallback,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import {
  ArrowUp,
  Loader2,
  Sparkles,
} from "lucide-react";

interface ChatInputProps {
  onSendMessage: (message: string) => Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
}

const MAX_MESSAGE_LENGTH = 10000;

export default function ChatInput({
  onSendMessage,
  isLoading,
  disabled = false,
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isDisabled = disabled || isLoading;

  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current;

    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
  }, []);

  const handleChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const value = event.target.value;

    if (value.length > MAX_MESSAGE_LENGTH) return;

    setMessage(value);
    resizeTextarea();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || isDisabled) return;

    try {
      setMessage("");

      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }

      await onSendMessage(trimmedMessage);
    } catch (error) {
      // Restore the message if sending fails.
      setMessage(trimmedMessage);
      console.error("Message sending failed:", error);
    }

    textareaRef.current?.focus();
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();

      if (message.trim() && !isDisabled) {
        event.currentTarget.form?.requestSubmit();
      }
    }
  };

  return (
    <div className="border-t border-purple-100/80 bg-white/70 p-4 backdrop-blur-xl sm:p-5">
      <form onSubmit={handleSubmit}>
        <div
          className={`relative rounded-2xl border bg-white transition-all ${
            isDisabled
              ? "border-purple-100 opacity-75"
              : "border-purple-200 shadow-[0_4px_20px_rgba(137,103,232,0.07)] focus-within:border-purple-400 focus-within:shadow-[0_4px_24px_rgba(137,103,232,0.13)]"
          }`}
        >
          <textarea
            ref={textareaRef}
            value={message}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            disabled={isDisabled}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder={
              isLoading
                ? "StudyPilot is thinking..."
                : "Ask your AI tutor anything..."
            }
            aria-label="Ask your AI tutor a question"
            className="max-h-[180px] min-h-[58px] w-full resize-none bg-transparent px-5 pb-2 pt-4 pr-16 text-sm leading-6 text-[#514968] outline-none placeholder:text-[#b1aabe] disabled:cursor-not-allowed"
          />

          <div className="flex items-center justify-between gap-3 px-4 pb-3">
            <div className="flex items-center gap-2 text-[10px] text-[#aaa3b8]">
              <Sparkles size={13} className="text-purple-400" />
              <span className="hidden sm:inline">
                AI-powered learning assistant
              </span>
              <span className="sm:hidden">StudyPilot AI</span>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-[10px] tabular-nums ${
                  message.length > MAX_MESSAGE_LENGTH * 0.9
                    ? "text-orange-500"
                    : "text-[#aaa3b8]"
                }`}
              >
                {message.length}/{MAX_MESSAGE_LENGTH}
              </span>

              <button
                type="submit"
                disabled={!message.trim() || isDisabled}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8967e8] to-[#a17be9] text-white shadow-md shadow-purple-200/60 transition hover:-translate-y-0.5 hover:shadow-lg disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <ArrowUp size={19} strokeWidth={2.5} />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-[#aaa3b8]">
          <span>Press</span>
          <kbd className="rounded-md border border-purple-100 bg-white px-1.5 py-0.5 font-medium text-[#756d88]">
            Enter
          </kbd>
          <span>to send</span>
          <span className="mx-1">·</span>
          <kbd className="rounded-md border border-purple-100 bg-white px-1.5 py-0.5 font-medium text-[#756d88]">
            Shift + Enter
          </kbd>
          <span>for a new line</span>
        </div>
      </form>
    </div>
  );
}
