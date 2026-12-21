
"use client";

import {
  Bot,
  UserRound,
  Sparkles,
  Clock3,
} from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import type { AIMessage } from "./study-assistant-page";

interface ChatMessageProps {
  message: AIMessage;
}

function formatMessageTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mb-3 mt-5 text-xl font-bold text-[#29243b] first:mt-0">
      {children}
    </h1>
  ),

  h2: ({ children }) => (
    <h2 className="mb-2 mt-5 text-lg font-bold text-[#29243b] first:mt-0">
      {children}
    </h2>
  ),

  h3: ({ children }) => (
    <h3 className="mb-2 mt-4 text-base font-bold text-[#403951]">
      {children}
    </h3>
  ),

  p: ({ children }) => (
    <p className="mb-3 text-sm leading-7 last:mb-0">
      {children}
    </p>
  ),

  strong: ({ children }) => (
    <strong className="font-bold text-[#39304f]">
      {children}
    </strong>
  ),

  em: ({ children }) => (
    <em className="italic text-[#756d88]">{children}</em>
  ),

  ul: ({ children }) => (
    <ul className="mb-3 ml-5 list-disc space-y-1.5 text-sm leading-7 marker:text-purple-500">
      {children}
    </ul>
  ),

  ol: ({ children }) => (
    <ol className="mb-3 ml-5 list-decimal space-y-1.5 text-sm leading-7 marker:font-semibold marker:text-purple-600">
      {children}
    </ol>
  ),

  li: ({ children }) => (
    <li className="pl-1">{children}</li>
  ),

  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-purple-300 bg-purple-50/70 py-2 pl-4 pr-3 text-sm text-[#756d88]">
      {children}
    </blockquote>
  ),

  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-purple-600 underline decoration-purple-300 underline-offset-4 transition hover:text-purple-800"
    >
      {children}
    </a>
  ),

  hr: () => (
    <hr className="my-4 border-purple-100" />
  ),

  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-purple-100">
      <table className="w-full min-w-[350px] border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  ),

  thead: ({ children }) => (
    <thead className="bg-purple-50 text-[#514968]">
      {children}
    </thead>
  ),

  th: ({ children }) => (
    <th className="border-b border-purple-100 px-4 py-3 font-semibold">
      {children}
    </th>
  ),

  td: ({ children }) => (
    <td className="border-b border-purple-50 px-4 py-3 text-[#756d88]">
      {children}
    </td>
  ),

  pre: ({ children }) => (
    <pre className="my-4 overflow-x-auto rounded-xl border border-[#39304f] bg-[#211d30] p-4 text-xs leading-6 text-purple-50">
      {children}
    </pre>
  ),

  code: ({ className, children, ...props }) => {
    const isCodeBlock = Boolean(className);

    return (
      <code
        className={
          isCodeBlock
            ? `${className ?? ""} font-mono text-purple-100`
            : "rounded-md bg-purple-100/80 px-1.5 py-0.5 font-mono text-[12px] text-purple-700"
        }
        {...props}
      >
        {children}
      </code>
    );
  },
};

export default function ChatMessage({
  message,
}: ChatMessageProps) {
  const isUser = message.role === "USER";
  const time = formatMessageTime(message.createdAt);

  return (
    <div
      className={`flex w-full gap-3 ${
        isUser ? "flex-row-reverse" : "flex-row"
      }`}
    >
      {/* Avatar */}
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isUser
            ? "bg-gradient-to-br from-[#8967e8] to-[#a17be9] text-white shadow-md shadow-purple-200/50"
            : "border border-purple-100 bg-white text-purple-600 shadow-sm"
        }`}
      >
        {isUser ? (
          <UserRound size={17} />
        ) : (
          <Bot size={18} />
        )}
      </div>

      {/* Message Content */}
      <div
        className={`flex min-w-0 max-w-[85%] flex-col ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        {/* Name and timestamp */}
        <div
          className={`mb-2 flex items-center gap-2 ${
            isUser ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <span className="text-xs font-semibold text-[#514968]">
            {isUser ? "You" : "StudyPilot AI"}
          </span>

          {!isUser && (
            <Sparkles size={12} className="text-purple-400" />
          )}

          {time && (
            <span className="flex items-center gap-1 text-[10px] text-[#aaa3b8]">
              <Clock3 size={10} />
              {time}
            </span>
          )}
        </div>

        {/* Bubble */}
        <div
          className={`min-w-0 overflow-hidden rounded-2xl px-4 py-3 ${
            isUser
              ? "rounded-tr-sm bg-gradient-to-br from-[#8967e8] to-[#9874e8] text-white shadow-md shadow-purple-200/40"
              : "rounded-tl-sm border border-purple-100/80 bg-white/90 text-[#514968] shadow-sm"
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words text-sm leading-7">
              {message.content}
            </p>
          ) : (
            <div className="min-w-0 break-words">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={markdownComponents}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
