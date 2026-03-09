"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import { streamChat } from "@/lib/api";
import type { Message, Source } from "@/lib/types";

let messageIdCounter = 0;
function genId() {
  return `msg-${++messageIdCounter}-${Date.now()}`;
}

interface UseChatOptions {
  conversationId: string | null;
  initialMessages?: Message[];
  onPersist?: (messages: Message[]) => void;
}

export function useChat({ conversationId, initialMessages, onPersist }: UseChatOptions) {
  const [messages, setMessages] = useState<Message[]>(initialMessages ?? []);
  const [isLoading, setIsLoading] = useState(false);

  const persistRef = useRef(onPersist);
  persistRef.current = onPersist;

  const loadingRef = useRef(false);
  loadingRef.current = isLoading;

  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  // Reset messages only when conversation switches, but NOT if we're mid-stream
  const prevIdRef = useRef(conversationId);
  useEffect(() => {
    if (prevIdRef.current !== conversationId) {
      prevIdRef.current = conversationId;
      // Don't reset if we just created a conversation and are already sending
      if (!loadingRef.current) {
        setMessages(initialMessages ?? []);
      }
    }
  }, [conversationId, initialMessages]);

  const persist = useCallback((msgs: Message[]) => {
    persistRef.current?.(msgs);
  }, []);

  const send = useCallback(async (question: string) => {
    // Build history from existing messages (exclude streaming/error)
    const history = messagesRef.current
      .filter((m) => !m.isStreaming && !m.error && m.content)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: Message = {
      id: genId(),
      role: "user",
      content: question,
    };
    const assistantId = genId();

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "", isStreaming: true },
    ]);
    setIsLoading(true);

    let content = "";
    let sources: Source[] = [];

    try {
      for await (const event of streamChat(question, undefined, history)) {
        if (event.type === "text") {
          content += event.content;
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            updated[updated.length - 1] = { ...last, content, isStreaming: true };
            return updated;
          });
        } else if (event.type === "sources") {
          sources = event.content;
        }
      }

      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        updated[updated.length - 1] = {
          ...last,
          content,
          sources,
          isStreaming: false,
        };
        persist(updated);
        return updated;
      });
    } catch {
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        updated[updated.length - 1] = {
          ...last,
          content: "连接失败，请确保后端已启动。",
          isStreaming: false,
          error: true,
        };
        persist(updated);
        return updated;
      });
    }

    setIsLoading(false);
  }, [persist]);

  return { messages, isLoading, send };
}
