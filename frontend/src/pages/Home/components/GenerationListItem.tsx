import { Link } from "react-router-dom";
import type { GenerationItem } from "@/store";

interface GenerationListItemProps {
  item: GenerationItem;
}

const statusColors: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  processing: "bg-blue-500/10 text-blue-500",
  done: "bg-green-500/10 text-green-500",
  failed: "bg-red-500/10 text-red-500",
};

export default function GenerationListItem({ item }: GenerationListItemProps) {
  const date = new Date(item.created_at);
  const timeAgo = getTimeAgo(date);

  return (
    <Link to={`/item/${item.item_id}`} className="block">
      <div className="flex items-center gap-4 p-4 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer">
        {/* Thumbnail */}
        <div className="w-12 h-12 rounded-md border bg-muted overflow-hidden shrink-0 flex items-center justify-center">
          {item.splat_url ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-green-500">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {item.item_id}
          </p>
          <p className="text-xs text-muted-foreground">{timeAgo}</p>
        </div>

        {/* Status badge */}
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full shrink-0 ${statusColors[item.status] ?? statusColors.pending}`}>
          {item.status}
        </span>

        {/* Arrow */}
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground shrink-0">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </div>
    </Link>
  );
}

function getTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
