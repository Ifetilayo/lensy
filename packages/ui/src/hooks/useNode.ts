import { useState, useEffect } from "react";
import { fetchNode, fetchSource } from "../api/client";
import type { Node, Edge, SourceResponse } from "../api/types";

export function useNode(nodeId: string | null) {
  const [node, setNode] = useState<Node | null>(null);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [source, setSource] = useState<SourceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!nodeId) {
      setNode(null);
      setEdges([]);
      setSource(null);
      return;
    }

    setLoading(true);
    setError(null);

    fetchNode(nodeId)
      .then(async (res) => {
        setNode(res.node);
        setEdges(res.edges);

        // Fetch the source code for this node's range
        const src = await fetchSource(
          res.node.filePath,
          res.node.startLine,
          res.node.endLine
        );
        setSource(src);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [nodeId]);

  return { node, edges, source, loading, error };
}
