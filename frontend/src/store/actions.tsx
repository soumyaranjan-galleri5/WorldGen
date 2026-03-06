export const ActionTypes = {
  // Generation
  SET_URL: "SET_URL",
  SET_PROMPT: "SET_PROMPT",
  SET_MODE: "SET_MODE",
  SET_RESOLUTION: "SET_RESOLUTION",

  // Job state
  SET_LOADING: "SET_LOADING",
  SET_ERROR: "SET_ERROR",
  CLEAR_ERROR: "CLEAR_ERROR",

  // Results
  SET_RESULT: "SET_RESULT",
  SET_JOB: "SET_JOB",
  SET_JOB_STATUS: "SET_JOB_STATUS",
  CLEAR_RESULT: "CLEAR_RESULT",

  // Generations list
  SET_GENERATIONS: "SET_GENERATIONS",
  SET_GENERATIONS_LOADING: "SET_GENERATIONS_LOADING",

  // Batch
  ADD_BATCH_ITEM: "ADD_BATCH_ITEM",
  REMOVE_BATCH_ITEM: "REMOVE_BATCH_ITEM",
  CLEAR_BATCH: "CLEAR_BATCH",
  SET_BATCH_JOB: "SET_BATCH_JOB",
  SET_BATCH_STATUS: "SET_BATCH_STATUS",
  SET_BATCH_ITEM_RESULT: "SET_BATCH_ITEM_RESULT",
} as const;

export type Action =
  | { type: typeof ActionTypes.SET_URL; payload: string }
  | { type: typeof ActionTypes.SET_PROMPT; payload: string }
  | { type: typeof ActionTypes.SET_MODE; payload: string }
  | { type: typeof ActionTypes.SET_RESOLUTION; payload: string }
  | { type: typeof ActionTypes.SET_LOADING; payload: boolean }
  | { type: typeof ActionTypes.SET_ERROR; payload: string }
  | { type: typeof ActionTypes.CLEAR_ERROR }
  | { type: typeof ActionTypes.SET_RESULT; payload: string }
  | { type: typeof ActionTypes.SET_JOB; payload: Job }
  | { type: typeof ActionTypes.SET_JOB_STATUS; payload: JobStatus }
  | { type: typeof ActionTypes.CLEAR_RESULT }
  | { type: typeof ActionTypes.SET_GENERATIONS; payload: GenerationItem[] }
  | { type: typeof ActionTypes.SET_GENERATIONS_LOADING; payload: boolean }
  | { type: typeof ActionTypes.ADD_BATCH_ITEM; payload: BatchItem }
  | { type: typeof ActionTypes.REMOVE_BATCH_ITEM; payload: number }
  | { type: typeof ActionTypes.CLEAR_BATCH }
  | { type: typeof ActionTypes.SET_BATCH_JOB; payload: Job }
  | { type: typeof ActionTypes.SET_BATCH_STATUS; payload: JobStatus }
  | { type: typeof ActionTypes.SET_BATCH_ITEM_RESULT; payload: { index: number; status: string; splatUrl?: string } };

export interface BatchItem {
  url: string;
  prompt: string;
  mode: string;
}

export type JobStatus = "idle" | "submitted" | "processing" | "completed" | "failed";

export interface GenerationItem {
  item_id: string;
  job_id: string;
  index: number;
  status: string;
  splat_url: string | null;
  error: string | null;
  created_at: string;
}

export interface Job {
  jobId: string;
  status: string;
  items: Record<number, { status: string; splatUrl?: string }>;
}
