"use client";
import { motion } from "motion/react";
import { sourceBadgeVariants } from "@/lib/animations";
import type { Source } from "@/lib/types";

interface SourceBadgeProps {
  source: Source;
}

export default function SourceBadge({ source }: SourceBadgeProps) {
  return (
    <motion.span
      variants={sourceBadgeVariants}
      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)]"
    >
      <span className="font-medium">{source.company}</span>
      <span className="text-[var(--ink-faint)]">·</span>
      <span className="text-[var(--ink-muted)]">p.{source.page}</span>
    </motion.span>
  );
}
