"use client";
import { useState, useRef, useCallback, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { buttonTap, buttonHover } from "@/lib/animations";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export default function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, []);

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="safe-bottom shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-6 sm:py-4">
      <div className="mx-auto flex w-full max-w-3xl items-end gap-2">
        <div
          className={`flex min-h-[44px] flex-1 items-end rounded-[var(--radius-sm)] border bg-[var(--surface-sunken)] px-3 py-2 transition-all duration-200 ${
            focused
              ? "border-[var(--border-active)] shadow-[0_0_0_3px_rgba(10,10,11,0.06)]"
              : "border-[var(--border)]"
          }`}
        >
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              adjustHeight();
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder="输入你的问题..."
            disabled={disabled}
            rows={1}
            className="max-h-[120px] w-full resize-none bg-transparent text-[14px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none disabled:opacity-50"
          />
        </div>

        <motion.button
          whileTap={canSend ? buttonTap : undefined}
          whileHover={canSend ? buttonHover : undefined}
          onClick={handleSend}
          disabled={!canSend}
          className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors ${
            canSend
              ? "bg-[var(--ink)] text-white cursor-pointer"
              : "bg-[var(--surface-sunken)] text-[var(--ink-faint)] cursor-not-allowed"
          }`}
          aria-label="发送"
        >
          <ArrowUp size={18} />
        </motion.button>
      </div>

    </div>
  );
}
