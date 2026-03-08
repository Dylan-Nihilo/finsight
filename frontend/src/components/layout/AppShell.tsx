"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { useIsDesktop, useIsMobile } from "@/hooks/useMediaQuery";
import { appShellVariants } from "@/lib/animations";
import { SIDEBAR_WIDTH } from "@/lib/constants";
import Sidebar from "./Sidebar";
import ChatHeader from "./ChatHeader";
import MobileOverlay from "./MobileOverlay";
import type { Conversation } from "@/lib/types";

interface AppShellProps {
  conversations: Conversation[];
  activeId: string | null;
  documentCount: number;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  children: ReactNode;
}

export default function AppShell({
  conversations,
  activeId,
  documentCount,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  children,
}: AppShellProps) {
  const isDesktop = useIsDesktop();
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sidebarProps = {
    conversations,
    activeId,
    onSelect: (id: string) => {
      onSelectConversation(id);
      setSidebarOpen(false);
    },
    onNew: () => {
      onNewConversation();
      setSidebarOpen(false);
    },
    onDelete: onDeleteConversation,
  };

  return (
    <motion.div
      variants={appShellVariants}
      initial="hidden"
      animate="visible"
      className="flex h-dvh w-full overflow-hidden bg-[var(--surface)]"
    >
      {/* Desktop sidebar */}
      {isDesktop && (
        <div
          className="shrink-0 border-r border-[var(--border)]"
          style={{ width: SIDEBAR_WIDTH.desktop }}
        >
          <Sidebar {...sidebarProps} />
        </div>
      )}

      {/* Main panel */}
      <div className="flex min-w-0 flex-1 flex-col pb-4 sm:pb-5">
        <ChatHeader
          documentCount={documentCount}
          showMenu={!isDesktop}
          onMenuToggle={() => setSidebarOpen(true)}
        />
        {children}
      </div>

      {/* Mobile overlay */}
      {!isDesktop && (
        <MobileOverlay
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          mode={isMobile ? "sheet" : "slide"}
        >
          <Sidebar {...sidebarProps} onClose={() => setSidebarOpen(false)} isMobileOverlay />
        </MobileOverlay>
      )}
    </motion.div>
  );
}
