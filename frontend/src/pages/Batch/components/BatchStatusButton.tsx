import { useStore } from "@/store";
import type { JobStatus } from "@/store";

const statusConfig: Record<JobStatus, { label: string; className: string } | null> = {
  idle: null,
  submitted: { label: "Batch Submitted", className: "bg-blue-500 hover:bg-blue-600 text-white" },
  processing: { label: "Processing Batch...", className: "bg-blue-500 hover:bg-blue-600 text-white animate-pulse" },
  failed: { label: "Batch Failed", className: "bg-red-500 hover:bg-red-600 text-white" },
  completed: { label: "Batch Completed", className: "bg-green-500 hover:bg-green-600 text-white" },
};

export default function BatchStatusButton() {
  const { state } = useStore();

  const config = statusConfig[state.batchStatus];
  if (!config) return null;

  return (
    <button
      className={`w-full rounded-md px-4 py-2 text-sm font-medium transition-colors ${config.className}`}
      disabled
    >
      {config.label}
    </button>
  );
}
