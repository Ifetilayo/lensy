import { useState, useEffect } from "react";
import { fetchDocs } from "../api/client";
import type { DocumentResponse } from "../api/types";

export function useDocs(dirPath?: string) {
  const [docs, setDocs] = useState<DocumentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchDocs(dirPath)
      .then((data) => {
        setDocs(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
        setDocs([]);
      })
      .finally(() => setLoading(false));
  }, [dirPath]);

  return { docs, loading, error };
}
