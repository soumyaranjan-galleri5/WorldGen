import { Suspense, lazy } from "react";
import { useStore } from "@/store";

const SplatViewer = lazy(() => import("./SplatViewer"));

export default function GenerateResult() {
  const { state } = useStore();

  if (!state.splatUrl) return null;

  return (
    <div className="flex flex-col gap-4">
      <Suspense fallback={<div className="w-full h-80 rounded-md bg-muted animate-pulse flex items-center justify-center text-muted-foreground text-sm">Loading viewer...</div>}>
        <SplatViewer url={state.splatUrl} />
      </Suspense>
      <a
        href={state.splatUrl}
        download={state.splatUrl.split("/").pop() || "scene.ply"}
        className="text-primary underline break-all text-sm text-left"
      >
        Download Splat File
      </a>
    </div>
  );
}
