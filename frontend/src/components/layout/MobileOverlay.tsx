"use client";
import { type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  sidebarVariants,
  mobileSheetVariants,
  overlayVariants,
} from "@/lib/animations";

interface MobileOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "slide" | "sheet";
  children: ReactNode;
}

export default function MobileOverlay({
  isOpen,
  onClose,
  mode,
  children,
}: MobileOverlayProps) {
  const panelVariants = mode === "sheet" ? mobileSheetVariants : sidebarVariants;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-40">
          {/* Backdrop */}
          <motion.div
            variants={overlayVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute inset-0 bg-black/20 backdrop-blur-[2px]"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={
              mode === "sheet"
                ? "absolute inset-x-0 bottom-0 max-h-[70vh] overflow-hidden rounded-t-[20px] shadow-xl"
                : "absolute inset-y-0 left-0 w-[280px] shadow-xl"
            }
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
