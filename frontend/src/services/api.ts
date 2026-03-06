import { supabase, BUCKET_NAME, SUPABASE_PUBLIC_URL } from "@/lib/supabase";

const API_BASE = import.meta.env.DEV ? "/api" : (import.meta.env.VITE_API_URL || "");

interface StreamEvent {
  status: string;
  error?: string;
  splat_url?: string;
  job_id?: string;
  item_id?: string;
  index?: number;
  total?: number;
  results?: Array<{ index: number; item_id: string; splat_url: string }>;
}

// --- SSE stream parser (backend only) ---

async function parseSSEStream(
  res: Response,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  if (!res.body) throw new Error("No response body");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.trim()) {
        try {
          const event: StreamEvent = JSON.parse(line);
          onEvent(event);
        } catch {
          console.warn("Failed to parse SSE line:", line);
        }
      }
    }
  }
}

// --- Image upload (Supabase Storage) ---

const ALLOWED_EXTENSIONS = new Set(["png", "jpg", "jpeg"]);

export async function uploadImage(file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "png").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error("Unsupported image format. Allowed: PNG, JPG, JPEG");
  }
  const objectPath = `uploads/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(objectPath, file, { contentType: file.type });

  if (error) throw new Error(error.message);

  // Return the real Supabase public URL (not the proxy URL)
  return `${SUPABASE_PUBLIC_URL}/storage/v1/object/public/${BUCKET_NAME}/${objectPath}`;
}

// --- Single generation (backend SSE) ---

export async function generateScene(
  url: string,
  prompt: string,
  onEvent: (event: StreamEvent) => void,
  resolution?: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/generate_world/image-to-scene`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, prompt, mode: "i2s", resolution: resolution ? Number(resolution) : undefined }),
  });

  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  await parseSSEStream(res, onEvent);
}

// --- Pano generation (backend SSE) ---

export async function panoToScene(
  url: string,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  const res = await fetch(`${API_BASE}/generate_world/pano-to-scene`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  await parseSSEStream(res, onEvent);
}

// --- Batch generation (backend SSE) ---

export async function batchGenerateScene(
  items: Array<{ url: string; prompt: string; mode: string }>,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  const res = await fetch(`${API_BASE}/generate_world/batch/image-to-scene`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });

  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  await parseSSEStream(res, onEvent);
}

// --- Fetch generations list (Supabase direct) ---

export async function fetchGenerations() {
  const { data, error } = await supabase
    .from("items")
    .select("item_id, job_id, index, status, splat_url, error, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return data;
}

// --- Fetch single item (Supabase direct) ---

export async function getItem(itemId: string) {
  const { data, error } = await supabase
    .from("items")
    .select("item_id, job_id, index, status, splat_url, error, created_at")
    .eq("item_id", itemId)
    .single();

  if (error) throw new Error(error.message);
  return data;
}

// --- Fetch job (Supabase direct) ---

export async function getJob(jobId: string) {
  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("job_id, status, total, created_at")
    .eq("job_id", jobId)
    .single();

  if (jobError) throw new Error(jobError.message);

  const { data: items, error: itemsError } = await supabase
    .from("items")
    .select("item_id, index, status, splat_url, error")
    .eq("job_id", jobId)
    .order("index", { ascending: true });

  if (itemsError) throw new Error(itemsError.message);

  return { ...job, items };
}

export type { StreamEvent };
