"use client";
import { useState, useEffect, useCallback } from "react";
import { healthCheck, checkReady, listDocuments } from "@/lib/api";
import { HEALTH_CHECK_INTERVAL } from "@/lib/constants";
import type { AppStatus, Document } from "@/lib/types";

interface HealthCheckResult {
  status: AppStatus;
  documents: Document[];
  error: string | null;
}

export function useHealthCheck(): HealthCheckResult {
  const [status, setStatus] = useState<AppStatus>("connecting");
  const [documents, setDocuments] = useState<Document[]>([]);
  const [error, setError] = useState<string | null>(null);

  const init = useCallback(async () => {
    // Step 1: Health check (server is up?)
    setStatus("connecting");
    const healthy = await healthCheck();
    if (!healthy) {
      setError("无法连接到后端服务");
      setStatus("error");
      return;
    }

    // Step 2: Check if RAG service is ready
    setStatus("indexing");
    const ready = await checkReady();
    if (!ready) {
      // Not ready yet — will poll
      return;
    }

    // Step 3: Load documents
    setStatus("loading-documents");
    try {
      const docs: Document[] = await listDocuments();
      setDocuments(docs);
      setStatus("ready");
    } catch {
      setError("加载文档列表失败");
      setStatus("error");
    }
  }, []);

  // Poll until RAG service is ready
  useEffect(() => {
    if (status !== "indexing") return;

    const interval = setInterval(async () => {
      try {
        const ready = await checkReady();
        if (ready) {
          const docs: Document[] = await listDocuments();
          setDocuments(docs);
          setStatus("ready");
        }
      } catch {
        // keep polling
      }
    }, HEALTH_CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    init();
  }, [init]);

  return { status, documents, error };
}
