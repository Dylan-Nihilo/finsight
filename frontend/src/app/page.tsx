"use client";
import { useCallback } from "react";
import { AnimatePresence } from "motion/react";
import type { Message } from "@/lib/types";
import { useHealthCheck } from "@/hooks/useHealthCheck";
import { useChat } from "@/hooks/useChat";
import { useConversations } from "@/hooks/useConversations";
import LoadingScreen from "@/components/loading/LoadingScreen";
import AppShell from "@/components/layout/AppShell";
import ChatArea from "@/components/chat/ChatArea";
import ChatInput from "@/components/chat/ChatInput";

export default function Home() {
  const { status, documents, error } = useHealthCheck();
  const {
    conversations,
    activeId,
    activeConversation,
    createConversation,
    updateMessages,
    deleteConversation,
    selectConversation,
    startNew,
  } = useConversations();

  const handlePersist = useCallback(
    (msgs: Message[]) => {
      if (activeId && msgs.length > 0) {
        updateMessages(activeId, msgs);
      }
    },
    [activeId, updateMessages]
  );

  const { messages, isLoading, send } = useChat({
    conversationId: activeId,
    initialMessages: activeConversation?.messages,
    onPersist: handlePersist,
  });

  const handleSend = useCallback(
    (question: string) => {
      // Send first so isLoading=true before conversation ID changes
      send(question);
      if (!activeId) {
        createConversation();
      }
    },
    [activeId, createConversation, send]
  );

  const isReady = status === "ready";

  return (
    <AnimatePresence mode="wait">
      {!isReady ? (
        <LoadingScreen
          key="loading"
          status={status}
          error={error}
          onRetry={() => window.location.reload()}
        />
      ) : (
        <AppShell
          key="app"
          conversations={conversations}
          activeId={activeId}
          documentCount={documents.length}
          onSelectConversation={selectConversation}
          onNewConversation={startNew}
          onDeleteConversation={deleteConversation}
        >
          <ChatArea messages={messages} documents={documents} onSuggestionSelect={handleSend} />
          <ChatInput onSend={handleSend} disabled={isLoading} />
        </AppShell>
      )}
    </AnimatePresence>
  );
}
