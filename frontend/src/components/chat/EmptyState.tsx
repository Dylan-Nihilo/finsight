"use client";
import { useMemo } from "react";
import { motion } from "motion/react";
import { suggestionContainerVariants } from "@/lib/animations";
import { APP_NAME, APP_DESCRIPTION, generateSuggestions } from "@/lib/constants";
import { extractCompanyName } from "@/lib/utils";
import SuggestionCard from "./SuggestionCard";
import type { Document } from "@/lib/types";

interface EmptyStateProps {
  onSelect: (question: string) => void;
  documents: Document[];
}

export default function EmptyState({ onSelect, documents }: EmptyStateProps) {
  const suggestions = useMemo(() => {
    const companies = documents.map((d) => extractCompanyName(d.filename));
    return generateSuggestions(companies);
  }, [documents]);

  return (
    <div className="flex h-full flex-col items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Heading */}
        <div className="mb-8 text-center">
          <h2 className="font-display text-[22px] font-semibold text-[var(--ink)]">
            {APP_NAME}
          </h2>
          <p className="mt-2 text-[13px] text-[var(--ink-muted)]">
            {APP_DESCRIPTION}
          </p>
        </div>

        {/* Suggestion cards */}
        <motion.div
          variants={suggestionContainerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-2"
        >
          {suggestions.map((q) => (
            <SuggestionCard key={q} question={q} onSelect={onSelect} />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
