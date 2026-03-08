"use client";
import { useState, useMemo, type ReactNode } from "react";
import { motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { messageVariants, sourceContainerVariants } from "@/lib/animations";
import FinSightMark from "@/components/shared/FinSightMark";
import SourceBadge from "./SourceBadge";
import TypingIndicator from "./TypingIndicator";
import type { Message } from "@/lib/types";

interface ChatMessageProps {
  message: Message;
}

/**
 * Parse inline citations like [公司名，第X页] or [公司名, 第X页]
 * and render them as styled inline badges distinct from body text.
 */
function renderContent(text: string): ReactNode[] {
  const citationRegex = /\[([^[\]]+?)[，,]\s*第(\d+)页\]/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = citationRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const company = match[1].trim();
    const page = match[2];
    parts.push(
      <span
        key={`cite-${match.index}`}
        className="mx-0.5 inline-flex items-center gap-0.5 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 align-baseline font-display text-[11px] font-medium text-[var(--ink-muted)]"
      >
        {company}
        <span className="text-[var(--ink-faint)]">p.{page}</span>
      </span>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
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

  const renderedContent = useMemo(() => {
    if (!message.content || isUser) return null;
    return renderContent(message.content);
  }, [message.content, isUser]);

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
          className={`whitespace-pre-wrap rounded-[var(--radius)] px-4 py-3 text-[14px] leading-relaxed ${
            isUser
              ? "bg-[var(--ink)] text-white"
              : message.error
                ? "border border-[var(--error)]/20 bg-[var(--error-soft)] text-[var(--ink)]"
                : "bg-[var(--surface-raised)] text-[var(--ink-secondary)]"
          }`}
        >
          {isUser
            ? message.content
            : message.content
              ? renderedContent
              : message.isStreaming && <TypingIndicator />}
          {message.content && message.isStreaming && (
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
