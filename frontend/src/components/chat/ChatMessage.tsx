"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { messageVariants, sourceContainerVariants } from "@/lib/animations";
import FinSightMark from "@/components/shared/FinSightMark";
import SourceBadge from "./SourceBadge";
import TypingIndicator from "./TypingIndicator";
import MarkdownRenderer from "./MarkdownRenderer";
import type { Message } from "@/lib/types";

interface ChatMessageProps {
  message: Message;
}

function UserAvatar() {
  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[11px] font-medium text-white">
      D
    </div>
  );
}

function AssistantAvatar() {
  return (
    <div className="shrink-0">
      <FinSightMark size={28} />
    </div>
  );
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const showSources =
    !isUser && !message.isStreaming && message.sources && message.sources.length > 0;
  const [sourcesOpen, setSourcesOpen] = useState(false);

  return (
    <motion.div
      variants={messageVariants}
      initial="hidden"
      animate="visible"
      className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      {/* Avatar */}
      <div className="mt-1">
        {isUser ? <UserAvatar /> : <AssistantAvatar />}
      </div>

      {/* Content */}
      <div className={`min-w-0 max-w-[85%] sm:max-w-[75%] ${isUser ? "items-end" : "items-start"}`}>
        {/* Bubble */}
        <div
          className={`rounded-[var(--radius)] px-4 py-3 text-[14px] leading-relaxed ${
            isUser
              ? "whitespace-pre-wrap bg-[var(--ink)] text-white"
              : message.error
                ? "border border-[var(--error)]/20 bg-[var(--error-soft)] text-[var(--ink)]"
                : "bg-[var(--surface-raised)] text-[var(--ink-secondary)]"
          }`}
        >
          {isUser ? (
            message.content
          ) : message.content ? (
            <MarkdownRenderer content={message.content} />
          ) : (
            message.isStreaming && <TypingIndicator />
          )}
          {!isUser && message.content && message.isStreaming && (
            <span className="ml-0.5 inline-block h-[14px] w-[2px] animate-pulse bg-[var(--ink-muted)]" />
          )}
        </div>

        {/* Collapsible Sources */}
        {showSources && (
          <div className="mt-2">
            <button
              onClick={() => setSourcesOpen((o) => !o)}
              className="flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-secondary)]"
            >
              <ChevronDown
                size={12}
                className={`transition-transform duration-200 ${sourcesOpen ? "rotate-0" : "-rotate-90"}`}
              />
              <span>来源引用</span>
              <span className="ml-0.5 rounded-full bg-[var(--surface-sunken)] px-1.5 py-px text-[10px] font-medium text-[var(--ink-faint)]">
                {message.sources!.length}
              </span>
            </button>

            {sourcesOpen && (
              <motion.div
                variants={sourceContainerVariants}
                initial="hidden"
                animate="visible"
                className="mt-1.5 flex flex-wrap gap-1.5 pl-4"
              >
                {message.sources!.map((src, i) => (
                  <SourceBadge key={`${src.company}-${src.page}-${i}`} source={src} />
                ))}
              </motion.div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
