"use client";
import ChatMessage from "./ChatMessage";
import EmptyState from "./EmptyState";
import { useAutoScroll } from "@/hooks/useAutoScroll";
import type { Message, Document } from "@/lib/types";

interface ChatAreaProps {
  messages: Message[];
  documents: Document[];
  onSuggestionSelect: (question: string) => void;
}

export default function ChatArea({ messages, documents, onSuggestionSelect }: ChatAreaProps) {
  const { containerRef, bottomRef, handleScroll } = useAutoScroll([messages]);

  if (messages.length === 0) {
    return <EmptyState onSelect={onSuggestionSelect} documents={documents} />;
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto px-4 pt-4 pb-16 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
