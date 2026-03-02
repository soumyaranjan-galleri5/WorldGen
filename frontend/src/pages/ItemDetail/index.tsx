import { useEffect, useState, Suspense, lazy } from "react";
import { useParams, Link } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getItem } from "@/services/api";
import ItemStatusBadge from "./components/ItemStatusBadge";

const SplatViewer = lazy(() => import("@/pages/Generate/components/SplatViewer"));

interface ItemData {
  item_id: string;
  job_id: string;
  index: number;
  status: string;
  splat_url: string | null;
  error: string | null;
  created_at: string;
}

export default function ItemDetail() {
  const { itemId } = useParams<{ itemId: string }>();
  const [item, setItem] = useState<ItemData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!itemId) return;

    const fetchItem = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getItem(itemId);
        setItem(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load item");
      } finally {
        setLoading(false);
      }
    };
    fetchItem();
  }, [itemId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="flex flex-col items-center gap-4 py-12">
        <p className="text-destructive">{error ?? "Item not found"}</p>
        <Link to="/">
          <Button variant="outline">Back to Home</Button>
        </Link>
      </div>
    );
  }

  const date = new Date(item.created_at);

  return (
    <div className="py-8 px-2">
      <div className="flex items-center gap-4 mb-8">
        <Link to="/">
          <Button variant="ghost" size="sm">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold truncate">Generation {item.item_id}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left - Details */}
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Status</span>
              <ItemStatusBadge status={item.status} />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Item ID</span>
              <span className="text-sm font-mono">{item.item_id}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Job ID</span>
              <span className="text-sm font-mono">{item.job_id}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Created</span>
              <span className="text-sm">{date.toLocaleString()}</span>
            </div>

            {item.splat_url && (
              <div className="flex flex-col gap-1 border-t pt-4">
                <span className="text-sm text-muted-foreground">Output URL</span>
                <a
                  href={item.splat_url}
                  className="text-primary underline break-all text-sm"
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.splat_url}
                </a>
              </div>
            )}

            {item.error && (
              <div className="border-t pt-4">
                <p className="text-destructive text-sm">{item.error}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right - 3D Viewer */}
        <Card>
          <CardHeader>
            <CardTitle>3D Scene</CardTitle>
          </CardHeader>
          <CardContent>
            {(item.status === "done" || item.status === "completed") && item.splat_url ? (
              <Suspense fallback={<div className="w-full h-80 rounded-md bg-muted animate-pulse flex items-center justify-center text-muted-foreground text-sm">Loading viewer...</div>}>
                <SplatViewer url={item.splat_url} />
              </Suspense>
            ) : item.status === "processing" ? (
              <div className="flex flex-col items-center justify-center h-64 gap-3">
                <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-muted-foreground text-sm">Processing...</p>
              </div>
            ) : item.status === "failed" ? (
              <div className="flex items-center justify-center h-64 text-destructive text-sm">
                Generation failed
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
                Waiting for generation to start
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
