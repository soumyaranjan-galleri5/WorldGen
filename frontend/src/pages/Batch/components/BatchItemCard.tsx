import { useStore, ActionTypes } from "@/store";
import { Button } from "@/components/ui/button";

interface BatchItemCardProps {
  index: number;
}

export default function BatchItemCard({ index }: BatchItemCardProps) {
  const { state, dispatch } = useStore();
  const item = state.batchItems[index];
  if (!item) return null;

  return (
    <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
      {/* Image thumbnail */}
      <div className="w-10 h-10 rounded border overflow-hidden shrink-0 bg-background">
        <img
          src={item.url}
          alt={`Item ${index + 1}`}
          className="object-cover w-full h-full"
          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.prompt}</p>
        <p className="text-xs text-muted-foreground truncate">{item.url}</p>
      </div>

      {/* Remove */}
      <Button
        variant="ghost"
        size="sm"
        className="shrink-0 text-muted-foreground hover:text-destructive"
        onClick={() => dispatch({ type: ActionTypes.REMOVE_BATCH_ITEM, payload: index })}
      >
        Remove
      </Button>
    </div>
  );
}
