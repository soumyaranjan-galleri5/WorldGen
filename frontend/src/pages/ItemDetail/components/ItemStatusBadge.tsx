interface ItemStatusBadgeProps {
  status: string;
}

const statusConfig: Record<string, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-muted text-muted-foreground" },
  processing: { label: "Processing", className: "bg-blue-500 text-white animate-pulse" },
  done: { label: "Completed", className: "bg-green-500 text-white" },
  failed: { label: "Failed", className: "bg-red-500 text-white" },
};

export default function ItemStatusBadge({ status }: ItemStatusBadgeProps) {
  const config = statusConfig[status] ?? statusConfig.pending;

  return (
    <span className={`inline-block rounded-md px-4 py-2 text-sm font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}
