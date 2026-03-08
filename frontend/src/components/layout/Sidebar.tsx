"use client";
import { motion } from "motion/react";
import { Plus, Trash2, MessageSquare } from "lucide-react";
import { buttonTap } from "@/lib/animations";
import FinSightMark from "@/components/shared/FinSightMark";
import { APP_NAME } from "@/lib/constants";
import type { Conversation } from "@/lib/types";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onClose?: () => void;
  isMobileOverlay?: boolean;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

export default function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onClose,
  isMobileOverlay,
}: SidebarProps) {
  return (
    <aside className="flex h-full flex-col bg-[var(--surface-raised)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <FinSightMark size={24} />
          <span className="font-display text-[14px] font-semibold text-[var(--ink)]">
            {APP_NAME}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isMobileOverlay && onClose && (
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-xs)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
              aria-label="关闭"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* New chat button */}
      <div className="px-3 pt-3">
        <motion.button
          whileTap={buttonTap}
          onClick={onNew}
          className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-[13px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-hover)]"
        >
          <Plus size={15} />
          新对话
        </motion.button>
      </div>

      {/* Conversation list */}
      <div className="mt-2 flex-1 overflow-y-auto px-3 pb-3">
        {conversations.length === 0 ? (
          <p className="px-2 py-8 text-center text-[12px] text-[var(--ink-faint)]">
            暂无对话记录
          </p>
        ) : (
          <div className="flex flex-col gap-0.5">
            {conversations.map((conv) => {
              const isActive = conv.id === activeId;
              return (
                <div
                  key={conv.id}
                  onClick={() => onSelect(conv.id)}
                  className={`group flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-xs)] px-3 py-2.5 transition-colors ${
                    isActive
                      ? "bg-[var(--surface-sunken)] text-[var(--ink)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <MessageSquare size={14} className="shrink-0 text-[var(--ink-faint)]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px]">{conv.title}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--ink-faint)]">
                      {formatTime(conv.updatedAt)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(conv.id);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-faint)] opacity-0 transition-all hover:bg-[var(--surface-hover)] hover:text-[var(--ink-muted)] group-hover:opacity-100"
                    aria-label="删除对话"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
