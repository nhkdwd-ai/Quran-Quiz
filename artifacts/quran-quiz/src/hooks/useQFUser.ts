import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface QFUser {
  sub: string;
  name?: string;
  email?: string;
  picture?: string;
}

interface MeResponse {
  user: QFUser | null;
  hasCredentials: boolean;
}

async function fetchMe(): Promise<MeResponse> {
  const res = await fetch("/api/auth/me", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch user");
  return res.json();
}

export function useQFUser() {
  return useQuery<MeResponse>({
    queryKey: ["qf-user"],
    queryFn: fetchMe,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useQFLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["qf-user"] });
      qc.invalidateQueries({ queryKey: ["qf-streak"] });
    },
  });
}

export function useQFStreak() {
  const { data: me } = useQFUser();
  return useQuery({
    queryKey: ["qf-streak"],
    queryFn: async () => {
      const res = await fetch("/api/user/streaks", { credentials: "include" });
      if (!res.ok) return null;
      const json = await res.json();
      const active = json?.data?.find((s: any) => s.status === "ACTIVE");
      return active ? active.days as number : 0;
    },
    enabled: !!me?.user,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export async function recordReadingSession(chapterNumber: number, verseNumber: number) {
  try {
    await fetch("/api/user/reading-session", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterNumber, verseNumber }),
    });
  } catch {
    // Fire-and-forget — don't block gameplay
  }
}

export async function recordActivityDay(seconds: number, ranges: string) {
  try {
    await fetch("/api/user/activity-day", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seconds, ranges }),
    });
  } catch {
    // Fire-and-forget — don't block gameplay
  }
}
