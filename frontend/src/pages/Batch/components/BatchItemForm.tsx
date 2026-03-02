import { useState, useRef, type DragEvent } from "react";
import { useStore, ActionTypes } from "@/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { uploadImage } from "@/services/api";

export default function BatchItemForm() {
  const { state, dispatch } = useStore();
  const [prompt, setPrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const url = await uploadImage(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith("image/")) {
      setError("Please drop an image file");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("File too large. Maximum size is 10 MB");
      return;
    }
    uploadFile(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  const handleUrlUpload = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setError("Please enter a valid HTTP(S) URL");
        return;
      }
    } catch {
      setError("Please enter a valid URL");
      return;
    }
    setError(null);
    setImageUrl(trimmed);
    setUrlInput("");
  };

  const addItem = () => {
    if (!imageUrl || !prompt) return;
    dispatch({
      type: ActionTypes.ADD_BATCH_ITEM,
      payload: { url: imageUrl, prompt, mode: state.mode },
    });
    setPrompt("");
    setImageUrl("");
    setError(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Prompt */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium">Prompt</label>
        <Textarea
          placeholder="Describe the 3D scene..."
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
      </div>

      {/* Drag & Drop */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium">Upload Image</label>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`
            flex flex-col items-center justify-center gap-2
            rounded-lg border-2 border-dashed p-6 cursor-pointer transition-colors
            ${dragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/50"}
          `}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <p className="text-xs text-muted-foreground">
            {uploading ? "Uploading..." : "Drag & drop or click to browse"}
          </p>
          <input ref={inputRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleFileSelect} />
        </div>
      </div>

      {/* URL Input */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium">Or paste image URL</label>
        <div className="flex gap-2">
          <Input
            placeholder="https://example.com/image.jpg"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleUrlUpload(); } }}
            className="flex-1"
          />
          <Button variant="secondary" size="sm" onClick={handleUrlUpload} disabled={!urlInput.trim()}>
            Set
          </Button>
        </div>
      </div>

      {/* Preview thumbnail */}
      {imageUrl && (
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded border overflow-hidden shrink-0">
            <img src={imageUrl} alt="Preview" className="object-cover w-full h-full" />
          </div>
          <span className="text-xs text-muted-foreground truncate flex-1">{imageUrl}</span>
        </div>
      )}

      {error && <p className="text-destructive text-sm">{error}</p>}

      <Button onClick={addItem} disabled={!imageUrl || !prompt || uploading}>
        Add to Batch
      </Button>
    </div>
  );
}
