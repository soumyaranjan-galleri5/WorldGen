import { Suspense, lazy } from "react";

const SplatViewer = lazy(() => import("@/pages/Generate/components/SplatViewer"));

interface BatchResultItemProps {
  index: number;
  prompt: string;
  status: string;
  splatUrl?: string;
}

const statusColors: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  processing: "bg-blue-500/10 text-blue-500",
  completed: "bg-green-500/10 text-green-500",
  done: "bg-green-500/10 text-green-500",
  failed: "bg-red-500/10 text-red-500",
};

export default function BatchResultItem({ index, prompt, status, splatUrl }: BatchResultItemProps) {
  return (
    <div className="rounded-lg border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 bg-muted/50">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-mono text-muted-foreground">#{index + 1}</span>
          <span className="text-sm font-medium truncate">{prompt}</span>
        </div>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${statusColors[status] ?? statusColors.pending}`}>
          {status}
        </span>
      </div>

      {/* Splat Viewer */}
      {(status === "completed" || status === "done") && splatUrl && (
        <div className="p-3">
          <Suspense fallback={<div className="w-full h-48 rounded-md bg-muted animate-pulse flex items-center justify-center text-muted-foreground text-xs">Loading viewer...</div>}>
            <SplatViewer url={splatUrl} />
          </Suspense>
          <a
            href={splatUrl}
            className="text-primary underline break-all text-xs mt-2 block"
            target="_blank"
            rel="noreferrer"
          >
            {splatUrl}
          </a>
        </div>
      )}

      {/* Failed */}
      {status === "failed" && (
        <div className="p-3">
          <p className="text-destructive text-xs">Generation failed for this item.</p>
        </div>
      )}

      {/* Processing */}
      {status === "processing" && (
        <div className="p-3 flex items-center justify-center h-24">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
