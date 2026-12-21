
"use client";

import {
  useCallback,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ChangeEvent,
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
  const remainingCharacters = MAX_MESSAGE_LENGTH - message.length;
  const showCharacterCount = message.length > MAX_MESSAGE_LENGTH * 0.8;

  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current;

    if (!textarea) return;

    textarea.style.height = "auto";

    textarea.style.height = `${Math.min(
      textarea.scrollHeight,
      160
    )}px`;
  }, []);

  const handleChange = (
    event: ChangeEvent<HTMLTextAreaElement>
  ) => {
    const value = event.target.value;

    if (value.length > MAX_MESSAGE_LENGTH) return;

    setMessage(value);

    requestAnimationFrame(resizeTextarea);
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || isDisabled) return;

    setMessage("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      await onSendMessage(trimmedMessage);
    } catch (error) {
      // Restore the original message if sending fails.
      setMessage(trimmedMessage);

      requestAnimationFrame(resizeTextarea);

      console.error("Message sending failed:", error);
    } finally {
      textareaRef.current?.focus();
    }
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
    <div className="border-t border-purple-100/70 bg-white/90 px-3 py-3 backdrop-blur-xl sm:px-5 sm:py-4">
      <form onSubmit={handleSubmit}>
        {/* Input Container */}
        <div
          className={`relative overflow-hidden rounded-[20px] border bg-white transition-all duration-200 ${
            isDisabled
              ? "border-purple-100 bg-purple-50/20 opacity-80"
              : "border-purple-100 shadow-[0_4px_20px_rgba(137,103,232,0.06)] hover:border-purple-200 focus-within:border-purple-300 focus-within:shadow-[0_4px_24px_rgba(137,103,232,0.12)]"
          }`}
        >
          {/* Textarea */}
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
            aria-describedby="chat-input-hint"
            className="block max-h-[160px] min-h-[54px] w-full resize-none overflow-y-auto bg-transparent px-4 pb-2 pt-4 pr-14 text-[13px] leading-6 text-[#514968] outline-none placeholder:text-[#b1aabe] disabled:cursor-not-allowed sm:px-5 sm:pt-4 sm:text-sm"
          />

          {/* Bottom Toolbar */}
          <div className="flex items-center justify-between gap-2 px-3 pb-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2 text-[10px] text-[#aaa3b8]">
              <Sparkles
                size={13}
                className="shrink-0 text-purple-400"
              />

              <span className="truncate">
                <span className="hidden sm:inline">
                  AI-powered learning assistant
                </span>
                <span className="sm:hidden">
                  StudyPilot AI
                </span>
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {/* Character Counter */}
              {showCharacterCount && (
                <span
                  aria-live="polite"
                  className={`text-[10px] tabular-nums ${
                    remainingCharacters < 500
                      ? "font-semibold text-orange-500"
                      : "text-[#aaa3b8]"
                  }`}
                >
                  {message.length.toLocaleString("en-IN")}/
                  {MAX_MESSAGE_LENGTH.toLocaleString("en-IN")}
                </span>
              )}

              {/* Send Button */}
              <button
                type="submit"
                disabled={!message.trim() || isDisabled}
                aria-label={
                  isLoading ? "Sending message" : "Send message"
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8967e8] to-[#a17be9] text-white shadow-md shadow-purple-200/60 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-200/70 active:scale-95 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                {isLoading ? (
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <ArrowUp
                    size={19}
                    strokeWidth={2.5}
                  />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Keyboard Hint */}
        <div
          id="chat-input-hint"
          className="mt-2.5 hidden items-center justify-center gap-2 text-[10px] text-[#aaa3b8] sm:flex"
        >
          <span>Press</span>

          <kbd className="rounded-md border border-purple-100 bg-white px-1.5 py-0.5 font-medium text-[#756d88]">
            Enter
          </kbd>

          <span>to send</span>

          <span className="mx-1 text-purple-200">·</span>

          <kbd className="rounded-md border border-purple-100 bg-white px-1.5 py-0.5 font-medium text-[#756d88]">
            Shift + Enter
          </kbd>

          <span>for a new line</span>
        </div>
      </form>
    </div>
  );
}
