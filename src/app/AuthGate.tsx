import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { dataAdapter, type AuthUser } from '../lib/data';
import { startOutboxProcessor } from '../lib/outbox';
import { useSettings } from '../lib/queries/settings';
import { useDraftStore } from '../features/capture/useDraft';

interface AuthContextValue {
  user: AuthUser | null;
  authError: string | null;
  retrySignIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authError: null,
  retrySignIn: async () => {},
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

const TEXT_SIZE_PX: Record<'normal' | 'large' | 'xlarge', string> = {
  normal: '18px',
  large: '20px',
  xlarge: '24px',
};

function TextSizeSync() {
  const { data: settings } = useSettings();
  useEffect(() => {
    const px = TEXT_SIZE_PX[settings?.text_size ?? 'normal'];
    document.documentElement.style.setProperty('--text-base', px);
  }, [settings?.text_size]);
  return null;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const hydrateDraft = useDraftStore((s) => s.hydrate);

  const runSessionCheck = useCallback(async () => {
    setAuthError(null);
    try {
      const res = await dataAdapter.ensureSession();
      setUser(res.user);
      if (res.error) setAuthError(res.error);
      if (res.user) {
        void dataAdapter.purgeStaleDeletedEntries(60_000);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to connect');
    }
  }, []);

  useEffect(() => {
    void hydrateDraft();
    void runSessionCheck();
    const stopOutbox = startOutboxProcessor();
    return () => {
      stopOutbox();
    };
  }, [hydrateDraft, runSessionCheck]);

  const signOut = async () => {
    await dataAdapter.signOut();
    setUser(null);
    await runSessionCheck();
  };

  return (
    <AuthContext.Provider value={{ user, authError, retrySignIn: runSessionCheck, signOut }}>
      <TextSizeSync />
      {authError ? (
        <div
          role="status"
          className="border-b border-[var(--rule)] bg-[var(--surface)] px-4 py-2 text-[0.9rem] text-[var(--ink)]"
        >
          <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-2">
            <span>Notes are saving locally ({authError}).</span>
            <button
              type="button"
              onClick={() => void runSessionCheck()}
              className="min-h-[48px] rounded-[8px] border border-[var(--ink)] bg-[var(--paper)] px-3 font-medium cursor-pointer"
            >
              Retry sign-in
            </button>
          </div>
        </div>
      ) : null}
      {children}
    </AuthContext.Provider>
  );
}
