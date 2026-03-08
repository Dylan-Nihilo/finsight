"use client";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { suggestionCardVariants, buttonTap } from "@/lib/animations";

interface SuggestionCardProps {
  question: string;
  onSelect: (question: string) => void;
}

export default function SuggestionCard({ question, onSelect }: SuggestionCardProps) {
  return (
    <motion.button
      variants={suggestionCardVariants}
      whileTap={buttonTap}
      onClick={() => onSelect(question)}
      className="group flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left transition-colors hover:border-[var(--ink-faint)] hover:bg-[var(--surface-raised)]"
    >
      <span className="text-[13px] text-[var(--ink-secondary)] group-hover:text-[var(--ink)]">
        {question}
      </span>
      <ArrowUpRight
        size={14}
        className="shrink-0 text-[var(--ink-faint)] transition-colors group-hover:text-[var(--ink)]"
      />
    </motion.button>
  );
}
