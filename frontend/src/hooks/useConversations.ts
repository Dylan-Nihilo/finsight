"use client";
import { useState, useEffect, useCallback } from "react";
import type { Conversation, Message } from "@/lib/types";

const STORAGE_KEY = "finsight-conversations";

function loadConversations(): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveConversations(convs: Conversation[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(convs));
  } catch {
    // storage full or unavailable
  }
}

function deriveTitle(messages: Message[]): string {
  const first = messages.find((m) => m.role === "user");
  if (!first) return "新对话";
  const text = first.content.trim();
  return text.length > 20 ? text.slice(0, 20) + "..." : text;
}

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Load on mount
  useEffect(() => {
    const loaded = loadConversations();
    setConversations(loaded);
  }, []);

  // Persist on change
  useEffect(() => {
    if (conversations.length > 0) {
      saveConversations(conversations);
    }
  }, [conversations]);

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;

  const createConversation = useCallback((): string => {
    const id = `conv-${Date.now()}`;
    const conv: Conversation = {
      id,
      title: "新对话",
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setConversations((prev) => [conv, ...prev]);
    setActiveId(id);
    return id;
  }, []);

  const updateMessages = useCallback(
    (convId: string, messages: Message[]) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, messages, title: deriveTitle(messages), updatedAt: Date.now() }
            : c
        )
      );
    },
    []
  );

  const deleteConversation = useCallback(
    (convId: string) => {
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== convId);
        saveConversations(filtered);
        return filtered;
      });
      if (activeId === convId) {
        setActiveId(null);
      }
    },
    [activeId]
  );

  const selectConversation = useCallback((convId: string | null) => {
    setActiveId(convId);
  }, []);

  const startNew = useCallback(() => {
    setActiveId(null);
  }, []);

  return {
    conversations,
    activeId,
    activeConversation,
    createConversation,
    updateMessages,
    deleteConversation,
    selectConversation,
    startNew,
  };
}
