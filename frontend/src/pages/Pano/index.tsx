import { useStore, ActionTypes } from "@/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { panoToScene } from "@/services/api";
import ImageDropZone from "@/pages/Generate/components/ImageDropZone";
import ImageUrlInput from "@/pages/Generate/components/ImageUrlInput";
import ImagePreview from "@/pages/Generate/components/ImagePreview";
import JobStatusButton from "@/pages/Generate/components/JobStatusButton";
import GenerateResult from "@/pages/Generate/components/GenerateResult";

export default function Pano() {
  const { state, dispatch } = useStore();

  const handleGenerate = async () => {
    dispatch({ type: ActionTypes.SET_LOADING, payload: true });
    dispatch({ type: ActionTypes.CLEAR_ERROR });
    dispatch({ type: ActionTypes.SET_JOB_STATUS, payload: "submitted" });

    try {
      await panoToScene(state.url, (event) => {
        if (event.status === "failed") {
          dispatch({ type: ActionTypes.SET_ERROR, payload: event.error || "Generation failed" });
        } else if (event.status === "done" && event.splat_url) {
          dispatch({ type: ActionTypes.SET_RESULT, payload: event.splat_url });
        } else if (event.status === "generating" || event.status === "loading_model") {
          dispatch({ type: ActionTypes.SET_JOB_STATUS, payload: "processing" });
        }
      });
    } catch (err) {
      dispatch({ type: ActionTypes.SET_ERROR, payload: err instanceof Error ? err.message : "Request failed" });
    }
  };

  return (
    <div className="py-8 px-2">
      <h1 className="text-3xl font-bold mb-8 text-center">Panorama to Scene</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Side - Inputs */}
        <Card className="relative">
          <CardHeader>
            <CardTitle>Input</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <p className="text-sm text-muted-foreground">
              Upload a 360° equirectangular panorama image (2:1 aspect ratio).
            </p>

            <div className="border-t pt-4">
              <ImageDropZone />
              <div className="mt-3">
                <ImagePreview />
              </div>
            </div>

            <div className="border-t pt-4">
              <ImageUrlInput />
            </div>

            <Button
              size="lg"
              onClick={handleGenerate}
              disabled={state.loading || !state.url}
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
