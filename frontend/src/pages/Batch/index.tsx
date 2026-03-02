import { useStore, ActionTypes } from "@/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { batchGenerateScene } from "@/services/api";
import BatchItemForm from "./components/BatchItemForm";
import BatchItemCard from "./components/BatchItemCard";
import BatchStatusButton from "./components/BatchStatusButton";
import BatchResultItem from "./components/BatchResultItem";

export default function Batch() {
  const { state, dispatch } = useStore();

  const handleStartBatch = async () => {
    dispatch({ type: ActionTypes.SET_LOADING, payload: true });
    dispatch({ type: ActionTypes.CLEAR_ERROR });
    dispatch({ type: ActionTypes.SET_BATCH_STATUS, payload: "submitted" });

    try {
      await batchGenerateScene(state.batchItems, (event) => {
        if (event.status === "loading_model" && event.job_id) {
          dispatch({ type: ActionTypes.SET_BATCH_JOB, payload: { jobId: event.job_id, status: "loading", items: {} } });
        } else if (event.status === "processing") {
          dispatch({ type: ActionTypes.SET_BATCH_STATUS, payload: "processing" });
        } else if (event.status === "completed" && event.index !== undefined) {
          dispatch({ type: ActionTypes.SET_BATCH_ITEM_RESULT, payload: { index: event.index, status: "completed", splatUrl: event.splat_url } });
        } else if (event.status === "failed" && event.index !== undefined) {
          dispatch({ type: ActionTypes.SET_BATCH_ITEM_RESULT, payload: { index: event.index, status: "failed" } });
        } else if (event.status === "failed" && event.error) {
          dispatch({ type: ActionTypes.SET_ERROR, payload: event.error });
          dispatch({ type: ActionTypes.SET_BATCH_STATUS, payload: "failed" });
        } else if (event.status === "done") {
          dispatch({ type: ActionTypes.SET_BATCH_STATUS, payload: "completed" });
          dispatch({ type: ActionTypes.SET_LOADING, payload: false });
        }
      });
    } catch (err) {
      dispatch({ type: ActionTypes.SET_ERROR, payload: err instanceof Error ? err.message : "Batch request failed" });
      dispatch({ type: ActionTypes.SET_BATCH_STATUS, payload: "failed" });
    }
  };

  return (
    <div className="py-8 px-2">
      <h1 className="text-3xl font-bold mb-8 text-center">Batch Generation</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Side - Input & Queue */}
        <div className="flex flex-col gap-6">
          {/* Add new item form */}
          <Card>
            <CardHeader>
              <CardTitle>Add Item</CardTitle>
            </CardHeader>
            <CardContent>
              <BatchItemForm />
            </CardContent>
          </Card>

          {/* Queued items */}
          {state.batchItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Queue ({state.batchItems.length})</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {state.batchItems.map((_, i) => (
                  <BatchItemCard key={i} index={i} />
                ))}

                <div className="flex gap-2 mt-2">
                  <Button
                    size="lg"
                    onClick={handleStartBatch}
                    disabled={state.loading || state.batchItems.length === 0}
                    className="flex-1"
                  >
                    {state.loading ? "Processing..." : `Start Batch (${state.batchItems.length})`}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => dispatch({ type: ActionTypes.CLEAR_BATCH })}
                    disabled={state.loading}
                  >
                    Clear
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {state.error && (
            <p className="text-destructive text-sm">{state.error}</p>
          )}
        </div>

        {/* Right Side - Results */}
        <Card>
          <CardHeader>
            <CardTitle>Results</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <BatchStatusButton />

            {/* Per-item results */}
            {Object.keys(state.batchResults).length > 0 ? (
              <div className="flex flex-col gap-4">
                {Object.entries(state.batchResults).map(([idx, result]) => {
                  const i = Number(idx);
                  const item = state.batchItems[i];
                  return (
                    <BatchResultItem
                      key={i}
                      index={i}
                      prompt={item?.prompt ?? `Item ${i + 1}`}
                      status={result.status}
                      splatUrl={result.splatUrl}
                    />
                  );
                })}
              </div>
            ) : (
              state.batchStatus === "idle" && (
                <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
                  Add items and start a batch to see results here
                </div>
              )
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
