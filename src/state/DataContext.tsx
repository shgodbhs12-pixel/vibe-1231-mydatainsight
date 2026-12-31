import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";
import { loadPersistedSession, restoreDataState, savePersistedSession } from "../lib/storage";
import { dataReducer, initialDataState, type DataAction, type DataState } from "./dataReducer";

type DataContextValue = {
  state: DataState;
  dispatch: Dispatch<DataAction>;
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(dataReducer, initialDataState);
  const [hydrated, setHydrated] = useState(false);
  const lastStorageError = useRef("");
  const value = useMemo(() => ({ state, dispatch }), [state]);

  useEffect(() => {
    let cancelled = false;
    void loadPersistedSession().then((session) => {
      if (cancelled) return;
      if (session) {
        dispatch({ type: "RESTORE_SESSION", state: restoreDataState(session, initialDataState) });
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void savePersistedSession(state).then((result) => {
      if (!result.ok && lastStorageError.current !== result.message) {
        lastStorageError.current = result.message;
        dispatch({ type: "STORAGE_FAILURE", message: result.message });
      }
      if (result.ok) {
        lastStorageError.current = "";
      }
    });
  }, [hydrated, state]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error("useData는 DataProvider 안에서만 사용할 수 있습니다.");
  }
  return context;
}
