import { createContext, useContext, useReducer, type ReactNode } from "react";
import { appReducer, initialState, type AppState } from "./reducers";
import type { Action } from "./actions";

interface StoreContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  return (
    <StoreContext.Provider value={{ state, dispatch }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return context;
}

export { ActionTypes } from "./actions";
export type { AppState } from "./reducers";
export type { Action, BatchItem, Job, JobStatus, GenerationItem } from "./actions";
