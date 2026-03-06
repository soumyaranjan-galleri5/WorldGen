import { ActionTypes, type Action, type JobStatus, type GenerationItem } from "./actions";

export interface AppState {
  // Generation inputs
  url: string;
  prompt: string;
  mode: string;
  resolution: string;

  // Job state
  loading: boolean;
  error: string | null;

  // Single result
  jobStatus: JobStatus;
  splatUrl: string | null;

  // Generations list
  generations: GenerationItem[];
  generationsLoading: boolean;

  // Batch
  batchStatus: JobStatus;
  batchItems: { url: string; prompt: string; mode: string }[];
  batchResults: Record<number, { status: string; splatUrl?: string }>;
  job: { jobId: string; status: string; items: Record<number, { status: string; splatUrl?: string }> } | null;
}

export const initialState: AppState = {
  url: "",
  prompt: "",
  mode: "t2s",
  resolution: "1600",
  loading: false,
  error: null,
  jobStatus: "idle",
  splatUrl: null,
  generations: [],
  generationsLoading: false,
  batchStatus: "idle",
  batchItems: [],
  batchResults: {},
  job: null,
};

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case ActionTypes.SET_URL:
      return { ...state, url: action.payload };
    case ActionTypes.SET_PROMPT:
      return { ...state, prompt: action.payload };
    case ActionTypes.SET_MODE:
      return { ...state, mode: action.payload };
    case ActionTypes.SET_RESOLUTION:
      return { ...state, resolution: action.payload };
    case ActionTypes.SET_LOADING:
      return { ...state, loading: action.payload };
    case ActionTypes.SET_ERROR:
      return { ...state, error: action.payload, loading: false, jobStatus: "failed" };
    case ActionTypes.CLEAR_ERROR:
      return { ...state, error: null };
    case ActionTypes.SET_RESULT:
      return { ...state, splatUrl: action.payload, loading: false, jobStatus: "completed" };
    case ActionTypes.SET_JOB_STATUS:
      return { ...state, jobStatus: action.payload };
    case ActionTypes.SET_JOB:
      return { ...state, job: action.payload };
    case ActionTypes.CLEAR_RESULT:
      return { ...state, splatUrl: null };
    case ActionTypes.SET_GENERATIONS:
      return { ...state, generations: action.payload, generationsLoading: false };
    case ActionTypes.SET_GENERATIONS_LOADING:
      return { ...state, generationsLoading: action.payload };
    case ActionTypes.ADD_BATCH_ITEM:
      return { ...state, batchItems: [...state.batchItems, action.payload] };
    case ActionTypes.REMOVE_BATCH_ITEM:
      return { ...state, batchItems: state.batchItems.filter((_, i) => i !== action.payload) };
    case ActionTypes.CLEAR_BATCH:
      return { ...state, batchItems: [] };
    case ActionTypes.SET_BATCH_JOB:
      return { ...state, job: action.payload };
    case ActionTypes.SET_BATCH_STATUS:
      return { ...state, batchStatus: action.payload };
    case ActionTypes.SET_BATCH_ITEM_RESULT:
      return {
        ...state,
        batchResults: {
          ...state.batchResults,
          [action.payload.index]: { status: action.payload.status, splatUrl: action.payload.splatUrl },
        },
      };
    default:
      return state;
  }
}
