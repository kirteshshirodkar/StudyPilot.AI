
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
    <h1 className="mb-3 mt-6 text-lg font-bold tracking-tight text-[#29243b] first:mt-0 sm:text-xl">
      {children}
    </h1>
  ),

  h2: ({ children }) => (
    <h2 className="mb-2 mt-5 text-base font-bold text-[#29243b] first:mt-0 sm:text-lg">
      {children}
    </h2>
  ),

  h3: ({ children }) => (
    <h3 className="mb-2 mt-4 text-sm font-bold text-[#403951] sm:text-base">
      {children}
    </h3>
  ),

  p: ({ children }) => (
    <p className="mb-3 text-[13px] leading-7 text-[#514968] last:mb-0 sm:text-sm">
      {children}
    </p>
  ),

  strong: ({ children }) => (
    <strong className="font-bold text-[#39304f]">
      {children}
    </strong>
  ),

  em: ({ children }) => (
    <em className="italic text-[#756d88]">
      {children}
    </em>
  ),

  ul: ({ children }) => (
    <ul className="mb-3 ml-5 list-disc space-y-1.5 text-[13px] leading-7 marker:text-purple-500 sm:text-sm">
      {children}
    </ul>
  ),

  ol: ({ children }) => (
    <ol className="mb-3 ml-5 list-decimal space-y-1.5 text-[13px] leading-7 marker:font-semibold marker:text-purple-600 sm:text-sm">
      {children}
    </ol>
  ),

  li: ({ children }) => (
    <li className="break-words pl-1 text-[#514968]">
      {children}
    </li>
  ),

  blockquote: ({ children }) => (
    <blockquote className="my-4 rounded-r-xl border-l-[3px] border-purple-400 bg-purple-50/70 py-3 pl-4 pr-3 text-[13px] leading-6 text-[#756d88] sm:text-sm">
      {children}
    </blockquote>
  ),

  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-all font-medium text-purple-600 underline decoration-purple-300 underline-offset-4 transition-colors hover:text-purple-800"
    >
      {children}
    </a>
  ),

  hr: () => (
    <hr className="my-5 border-purple-100" />
  ),

  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-purple-100">
      <table className="w-full min-w-[400px] border-collapse text-left text-xs sm:text-sm">
        {children}
      </table>
    </div>
  ),

  thead: ({ children }) => (
    <thead className="bg-purple-50 text-[#514968]">
      {children}
    </thead>
  ),

  tbody: ({ children }) => (
    <tbody className="divide-y divide-purple-50">
      {children}
    </tbody>
  ),

  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-purple-50/30">
      {children}
    </tr>
  ),

  th: ({ children }) => (
    <th className="border-b border-purple-100 px-3 py-3 font-semibold sm:px-4">
      {children}
    </th>
  ),

  td: ({ children }) => (
    <td className="px-3 py-3 leading-6 text-[#756d88] sm:px-4">
      {children}
    </td>
  ),

  pre: ({ children }) => (
    <pre className="my-4 max-w-full overflow-x-auto rounded-xl border border-[#39304f] bg-[#211d30] p-3 text-xs leading-6 text-purple-50 sm:p-4">
      {children}
    </pre>
  ),

  code: ({ className, children, ...props }) => {
    const isCodeBlock = Boolean(className);

    return (
      <code
        className={
          isCodeBlock
            ? `${className ?? ""} break-words font-mono text-purple-100`
            : "break-words rounded-md bg-purple-100/80 px-1.5 py-0.5 font-mono text-[11px] text-purple-700 sm:text-xs"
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
      className={`group flex w-full items-start gap-2.5 sm:gap-3 ${
        isUser ? "flex-row-reverse" : "flex-row"
      }`}
    >
      {/* Avatar */}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${
          isUser
            ? "bg-gradient-to-br from-[#8967e8] to-[#a17be9] text-white shadow-md shadow-purple-200/50"
            : "border border-purple-100 bg-white text-purple-600 shadow-sm"
        }`}
      >
        {isUser ? (
          <UserRound size={16} />
        ) : (
          <Bot size={18} />
        )}
      </div>

      {/* Message Content */}
      <div
        className={`flex min-w-0 w-full max-w-[88%] flex-col sm:max-w-[82%] ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        {/* Message Metadata */}
        <div
          className={`mb-1.5 flex flex-wrap items-center gap-2 px-1 ${
            isUser ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <span className="text-[11px] font-bold text-[#514968] sm:text-xs">
            {isUser ? "You" : "StudyPilot AI"}
          </span>

          {!isUser && (
            <Sparkles
              size={11}
              className="text-purple-400"
            />
          )}

          {time && (
            <span className="flex items-center gap-1 text-[9px] text-[#aaa3b8] sm:text-[10px]">
              <Clock3 size={10} />
              {time}
            </span>
          )}
        </div>

        {/* Message Bubble */}
        <div
          className={`min-w-0 max-w-full overflow-hidden rounded-2xl px-3.5 py-3 sm:px-4 sm:py-3.5 ${
            isUser
              ? "rounded-tr-sm bg-gradient-to-br from-[#8967e8] to-[#9874e8] text-white shadow-md shadow-purple-200/40"
              : "rounded-tl-sm border border-purple-100/80 bg-white/95 text-[#514968] shadow-[0_3px_12px_rgba(112,82,180,0.04)]"
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words text-[13px] leading-6 text-white sm:text-sm sm:leading-7">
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
