/** The app info context and its hook; the provider that fills it is `AppInfoProvider.tsx`. */
import { createContext, useContext } from 'react';
import type { AppInfo } from '@/api/types';

export interface AppInfoState {
  info: AppInfo | null;
  error: string | null;
  loading: boolean;
}

export const AppInfoContext = createContext<AppInfoState>({ info: null, error: null, loading: true });

/** Config values and the signed-in user, loaded once per page load by `AppInfoProvider`. */
export function useAppInfo(): AppInfoState {
  return useContext(AppInfoContext);
}
