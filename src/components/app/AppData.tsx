"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { loadDays, loadProfile, type Days, type Me } from "@/lib/queries";

type Ctx = {
  me: Me | null;
  days: Days | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AppDataContext = createContext<Ctx | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [days, setDays] = useState<Days | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshMe = useCallback(async () => {
    setMe(await loadProfile(supabaseBrowser()));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const sb = supabaseBrowser();
      const m = await loadProfile(sb);
      if (!m) {
        router.replace("/login");
        return;
      }
      setMe(m);
      setDays(await loadDays(sb, m.profile.timezone));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void (async () => { await refresh(); })();
  }, [refresh]);

  // New users finish setup before anything else.
  useEffect(() => {
    if (!loading && me && !me.profile.onboarded_at && !path.startsWith("/app/onboarding")) {
      router.replace("/app/onboarding");
    }
  }, [loading, me, path, router]);

  return (
    <AppDataContext value={{ me, days, loading, error, refresh, refreshMe }}>
      {children}
    </AppDataContext>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside AppDataProvider");
  return ctx;
}
