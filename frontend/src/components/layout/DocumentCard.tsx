"use client";
import { motion } from "motion/react";
import { FileText } from "lucide-react";
import { cardHover } from "@/lib/animations";
import { extractCompanyName } from "@/lib/utils";
import type { Document } from "@/lib/types";

interface DocumentCardProps {
  document: Document;
}

export default function DocumentCard({ document }: DocumentCardProps) {
  const company = extractCompanyName(document.filename);

  return (
    <motion.div
      whileHover={cardHover}
      className="cursor-default rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-3 transition-shadow hover:shadow-sm"
    >
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--surface-sunken)]">
          <FileText size={15} className="text-[var(--ink-muted)]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-[var(--ink)]">
            {company}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            {document.size_mb.toFixed(1)} MB
          </p>
        </div>
        <div className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
      </div>
    </motion.div>
  );
}
