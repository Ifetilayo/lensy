import { useState, useCallback, useRef, useEffect } from "react";
import { generateExplanation } from "../api/client";

type AiState = "idle" | "loading" | "ready" | "error";

interface UseAiExplanationResult {
  state: AiState;
  explanation: string | null;
  error: string | null;
  generate: () => void;
}

/**
 * Module-level cache — survives component unmounts so navigating
 * away from a node and back shows the explanation instantly.
 */
const explanationCache = new Map<string, string>();

export function useAiExplanation(nodeId: string | null): UseAiExplanationResult {
  const [state, setState] = useState<AiState>("idle");
  const [explanation, setExplanation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeRequestRef = useRef<string | null>(null);

  // Reset state when nodeId changes
  useEffect(() => {
    if (!nodeId) {
      setState("idle");
      setExplanation(null);
      setError(null);
      return;
    }

    const cached = explanationCache.get(nodeId);
    if (cached) {
      setState("ready");
      setExplanation(cached);
      setError(null);
    } else {
      setState("idle");
      setExplanation(null);
      setError(null);
    }
  }, [nodeId]);

  const generate = useCallback(() => {
    if (!nodeId || state === "loading") return;

    // Check cache first
    const cached = explanationCache.get(nodeId);
    if (cached) {
      setExplanation(cached);
      setState("ready");
      return;
    }

    setState("loading");
    setError(null);
    activeRequestRef.current = nodeId;

    generateExplanation(nodeId)
      .then((res) => {
        // Only update if this is still the active request
        if (activeRequestRef.current !== nodeId) return;
        explanationCache.set(nodeId, res.explanation);
        setExplanation(res.explanation);
        setState("ready");
      })
      .catch((err) => {
        if (activeRequestRef.current !== nodeId) return;
        setError(err instanceof Error ? err.message : String(err));
        setState("error");
      });
  }, [nodeId, state]);

  return { state, explanation, error, generate };
}
