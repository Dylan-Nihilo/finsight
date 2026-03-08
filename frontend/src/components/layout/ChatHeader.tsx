"use client";
import { APP_NAME, APP_SUBTITLE } from "@/lib/constants";
import { Menu } from "lucide-react";
import FinSightMark from "@/components/shared/FinSightMark";

interface ChatHeaderProps {
  documentCount: number;
  onMenuToggle?: () => void;
  showMenu?: boolean;
}

export default function ChatHeader({
  documentCount,
  onMenuToggle,
  showMenu,
}: ChatHeaderProps) {
  return (
    <header className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
        <div className="flex items-center gap-3">
          {showMenu && onMenuToggle && (
            <button
              onClick={onMenuToggle}
              className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-xs)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
              aria-label="打开菜单"
            >
              <Menu size={18} />
            </button>
          )}
          {/* Show logo in header only on mobile (desktop has sidebar logo) */}
          {showMenu && <FinSightMark size={22} />}
          <div>
            <h1 className="font-display text-[17px] font-semibold leading-tight text-[var(--ink)]">
              {APP_NAME}
              <span className="ml-2 text-[12px] font-normal text-[var(--ink-muted)]">
                {APP_SUBTITLE}
              </span>
            </h1>
          </div>
        </div>

        <div className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)]">
          {documentCount} 份报告
        </div>
      </div>
    </header>
  );
}
