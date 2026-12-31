import {
  createContext,
  useContext,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from "react";
import { dataReducer, initialDataState, type DataAction, type DataState } from "./dataReducer";

type DataContextValue = {
  state: DataState;
  dispatch: Dispatch<DataAction>;
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(dataReducer, initialDataState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error("useData는 DataProvider 안에서만 사용할 수 있습니다.");
  }
  return context;
}
