"use client";
import { motion, AnimatePresence } from "motion/react";
import { logoVariants, statusTextVariants, screenFade } from "@/lib/animations";
import { APP_NAME } from "@/lib/constants";
import type { AppStatus } from "@/lib/types";

const STATUS_LABELS: Record<AppStatus, string> = {
  connecting: "连接服务...",
  "loading-documents": "加载文档...",
  indexing: "首次使用，正在索引财报文档...",
  ready: "准备就绪",
  error: "连接失败",
};

interface LoadingScreenProps {
  status: AppStatus;
  error: string | null;
  onRetry?: () => void;
}

export default function LoadingScreen({ status, error, onRetry }: LoadingScreenProps) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--surface)]"
      variants={screenFade}
      initial="visible"
      exit="exit"
    >
      {/* Logo */}
      <motion.div
        variants={logoVariants}
        initial="hidden"
        animate="visible"
        className="mb-8 flex flex-col items-center"
      >
        <h1 className="font-display text-[32px] font-bold tracking-tight text-[var(--ink)]">
          {APP_NAME}
        </h1>
        <div className="mt-2 h-[2px] w-12 bg-[var(--ink)]" />
      </motion.div>

      {/* Status text */}
      <div className="h-8">
        <AnimatePresence mode="wait">
          <motion.p
            key={status}
            variants={statusTextVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={`text-[14px] ${
              status === "error" ? "text-[var(--error)]" : "text-[var(--ink-muted)]"
            }`}
          >
            {error || STATUS_LABELS[status]}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Progress indicator (not for error/ready) */}
      {status !== "error" && status !== "ready" && (
        <motion.div
          className="mt-6 flex gap-1.5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]"
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.3, 1, 0.3],
              }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                delay: i * 0.2,
                ease: "easeInOut",
              }}
            />
          ))}
        </motion.div>
      )}

      {/* Retry button */}
      {status === "error" && onRetry && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          onClick={onRetry}
          className="mt-4 rounded-[var(--radius-xs)] border border-[var(--border)] px-4 py-2 text-[13px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-hover)]"
        >
          重试
        </motion.button>
      )}
    </motion.div>
  );
}
