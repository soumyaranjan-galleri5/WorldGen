import { useState } from "react";
import { useStore, ActionTypes } from "@/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default function ImageUrlInput() {
  const { state, dispatch } = useStore();
  const [urlValue, setUrlValue] = useState(state.url);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = () => {
    const trimmed = urlValue.trim();
    if (!trimmed) return;
    if (!isValidHttpUrl(trimmed)) {
      setError("Please enter a valid HTTP(S) URL");
      return;
    }
    setError(null);
    dispatch({ type: ActionTypes.SET_URL, payload: trimmed });
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium">Or paste image URL</label>
      <div className="flex gap-2">
        <Input
          placeholder="https://example.com/image.jpg"
          value={urlValue}
          onChange={(e) => setUrlValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleUpload(); } }}
          className="flex-1"
        />
        <Button variant="secondary" onClick={handleUpload} disabled={!urlValue.trim()}>
          Upload
        </Button>
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}
