import { useStore, ActionTypes } from "@/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { generateScene } from "@/services/api";
import PromptInput from "./components/PromptInput";
import ImageDropZone from "./components/ImageDropZone";
import ImageUrlInput from "./components/ImageUrlInput";
import ImagePreview from "./components/ImagePreview";
import JobStatusButton from "./components/JobStatusButton";
import GenerateResult from "./components/GenerateResult";

export default function Generate() {
  const { state, dispatch } = useStore();

  const handleGenerate = async () => {
    dispatch({ type: ActionTypes.SET_LOADING, payload: true });
    dispatch({ type: ActionTypes.CLEAR_ERROR });
    dispatch({ type: ActionTypes.SET_JOB_STATUS, payload: "submitted" });

    try {
      await generateScene(state.url, state.prompt, (event) => {
        if (event.status === "failed") {
          dispatch({ type: ActionTypes.SET_ERROR, payload: event.error || "Generation failed" });
        } else if (event.status === "done" && event.splat_url) {
          dispatch({ type: ActionTypes.SET_RESULT, payload: event.splat_url });
        } else if (event.status === "generating" || event.status === "loading_model") {
          dispatch({ type: ActionTypes.SET_JOB_STATUS, payload: "processing" });
        }
      }, state.resolution);
    } catch (err) {
      dispatch({ type: ActionTypes.SET_ERROR, payload: err instanceof Error ? err.message : "Request failed" });
    }
  };

  return (
    <div className="py-8 px-2">
      <h1 className="text-3xl font-bold mb-8 text-center">Image to Scene</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Side - Inputs */}
        <Card className="relative">
          <CardHeader>
            <CardTitle>Input</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <PromptInput />

            <div className="border-t pt-4">
              <ImageDropZone />
              <div className="mt-3">
                <ImagePreview />
              </div>
            </div>

            <div className="border-t pt-4">
              <ImageUrlInput />
            </div>

            <div className="border-t pt-4">
              <label className="block text-sm font-medium mb-2">Resolution</label>
              <select
                value={state.resolution}
                onChange={(e) => dispatch({ type: ActionTypes.SET_RESOLUTION, payload: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="512">512</option>
                <option value="768">768</option>
                <option value="1024">1024</option>
                <option value="1600">1600</option>
                <option value="2048">2048</option>
              </select>
            </div>

            <Button
              size="lg"
              onClick={handleGenerate}
              disabled={state.loading || !state.url || !state.prompt}
              className="w-full"
            >
              {state.loading ? "Generating..." : "Generate Scene"}
            </Button>

            {state.error && (
              <p className="text-destructive text-sm">{state.error}</p>
            )}
          </CardContent>
        </Card>

        {/* Right Side - Result */}
        <Card>
          <CardHeader>
            <CardTitle>Result</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <JobStatusButton />
            <GenerateResult />
            {!state.splatUrl && state.jobStatus === "idle" && (
              <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
                Your generated scene will appear here
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
