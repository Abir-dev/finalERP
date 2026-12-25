import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Clock, LogOut, ShieldCheck } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useUser } from "@/contexts/UserContext";

const API_URL =
  import.meta.env.VITE_API_URL || "https://testboard-266r.onrender.com/api";

interface SessionSettings {
  idleTimeoutSeconds: number;
  promptTimeoutSeconds: number;
}

const DEFAULT_SETTINGS: SessionSettings = {
  idleTimeoutSeconds: 900,
  promptTimeoutSeconds: 30,
};

function getToken(): string | null {
  return (
    sessionStorage.getItem("jwt_token") ||
    localStorage.getItem("jwt_token_backup")
  );
}

export function IdleSessionMonitor() {
  const { user, isAuthenticated, logout } = useUser();

  const [settings, setSettings] = useState<SessionSettings>(DEFAULT_SETTINGS);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [isConfirming, setIsConfirming] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const lastHeartbeatSentRef = useRef<number>(0);
  const promptOpenRef = useRef<boolean>(false);
  const loggingOutRef = useRef<boolean>(false);
  const settingsRef = useRef<SessionSettings>(DEFAULT_SETTINGS);

  settingsRef.current = settings;
  promptOpenRef.current = isPromptOpen;

  const performAutoLogout = useCallback(
    async (message: string) => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      setIsPromptOpen(false);
      toast.warning(message);
      try {
        await logout();
      } catch {
        // Ignore logout errors during forced expiry
      } finally {
        loggingOutRef.current = false;
      }
    },
    [logout]
  );

  const sendHeartbeat = useCallback(
    async (confirmActive = false) => {
      const token = getToken();
      if (!token) return;
      try {
        const res = await axios.post(
          `${API_URL}/auth/heartbeat`,
          { confirmActive },
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 5000,
          }
        );
        if (res.data?.settings) {
          setSettings({
            idleTimeoutSeconds: res.data.settings.idleTimeoutSeconds,
            promptTimeoutSeconds: res.data.settings.promptTimeoutSeconds,
          });
        }
        lastHeartbeatSentRef.current = Date.now();
      } catch (err: any) {
        if (
          err?.response?.status === 401 &&
          err?.response?.data?.code === "SESSION_EXPIRED"
        ) {
          void performAutoLogout("Session expired due to inactivity.");
        }
      }
    },
    [performAutoLogout]
  );

  // Fetch initial session timeout policy when logged in
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setIsPromptOpen(false);
      return;
    }

    lastActivityRef.current = Date.now();
    loggingOutRef.current = false;

    const token = getToken();
    if (!token) return;

    axios
      .get<SessionSettings>(`${API_URL}/auth/session-settings`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (
          typeof res.data?.idleTimeoutSeconds === "number" &&
          typeof res.data?.promptTimeoutSeconds === "number"
        ) {
          setSettings({
            idleTimeoutSeconds: res.data.idleTimeoutSeconds,
            promptTimeoutSeconds: res.data.promptTimeoutSeconds,
          });
        }
      })
      .catch(() => {});
  }, [isAuthenticated, user?.id]);

  // Listen to WebSocket session events & cross-tab activity
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    const handleSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<SessionSettings>).detail;
      if (
        typeof detail?.idleTimeoutSeconds === "number" &&
        typeof detail?.promptTimeoutSeconds === "number"
      ) {
        setSettings({
          idleTimeoutSeconds: detail.idleTimeoutSeconds,
          promptTimeoutSeconds: detail.promptTimeoutSeconds,
        });
        toast.info(
          `Session timeout updated: ${detail.idleTimeoutSeconds}s idle / ${detail.promptTimeoutSeconds}s prompt`
        );
      }
    };

    const handleIdleWarning = (event: Event) => {
      const detail = (
        event as CustomEvent<{ promptTimeoutSeconds?: number }>
      ).detail;
      const countdown =
        detail?.promptTimeoutSeconds ?? settingsRef.current.promptTimeoutSeconds;
      if (!promptOpenRef.current) {
        setSecondsLeft(countdown);
        setIsPromptOpen(true);
      }
    };

    const handleSessionExpired = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string }>).detail;
      const reason = detail?.reason;
      const msg =
        reason === "admin_force_logout"
          ? "Your session was terminated by an administrator."
          : reason === "logout"
          ? "You have been logged out."
          : "You were logged out due to inactivity.";
      void performAutoLogout(msg);
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "erp_last_activity" && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts) && ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
          if (promptOpenRef.current) {
            setIsPromptOpen(false);
          }
        }
      }
    };

    window.addEventListener("erp:session-settings-updated", handleSettingsUpdated);
    window.addEventListener("erp:session-idle-warning", handleIdleWarning);
    window.addEventListener("erp:session-expired", handleSessionExpired);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener(
        "erp:session-settings-updated",
        handleSettingsUpdated
      );
      window.removeEventListener("erp:session-idle-warning", handleIdleWarning);
      window.removeEventListener("erp:session-expired", handleSessionExpired);
      window.removeEventListener("storage", handleStorage);
    };
  }, [isAuthenticated, user?.id, performAutoLogout]);

  // Track user interaction when the "Are you there?" modal is NOT open
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    const recordActivity = () => {
      if (promptOpenRef.current || loggingOutRef.current) return;

      const now = Date.now();
      lastActivityRef.current = now;
      try {
        localStorage.setItem("erp_last_activity", String(now));
      } catch {
        // Ignore storage errors
      }

      if (now - lastHeartbeatSentRef.current >= 5000) {
        lastHeartbeatSentRef.current = now;
        void sendHeartbeat(false);
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    events.forEach((evt) =>
      window.addEventListener(evt, recordActivity, { passive: true })
    );

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
    };
  }, [isAuthenticated, user?.id, sendHeartbeat]);

  // 1-second local idle & countdown ticker
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    const timer = setInterval(() => {
      if (loggingOutRef.current) return;

      if (promptOpenRef.current) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            void performAutoLogout("You were logged out due to inactivity.");
            return 0;
          }
          return prev - 1;
        });
        return;
      }

      const elapsedMs = Date.now() - lastActivityRef.current;
      if (elapsedMs >= settingsRef.current.idleTimeoutSeconds * 1000) {
        setSecondsLeft(settingsRef.current.promptTimeoutSeconds);
        setIsPromptOpen(true);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isAuthenticated, user?.id, performAutoLogout]);

  const handleConfirmStillHere = async () => {
    setIsConfirming(true);
    const now = Date.now();
    lastActivityRef.current = now;
    try {
      localStorage.setItem("erp_last_activity", String(now));
    } catch {
      // Ignore storage errors
    }
    await sendHeartbeat(true);
    setIsPromptOpen(false);
    setIsConfirming(false);
    toast.success("Session confirmed. Welcome back!");
  };

  const handleLogoutNow = () => {
    void performAutoLogout("Logged out.");
  };

  if (!isAuthenticated) return null;

  const progressValue =
    settings.promptTimeoutSeconds > 0
      ? Math.max(0, Math.min(100, (secondsLeft / settings.promptTimeoutSeconds) * 100))
      : 0;

  return (
    <AlertDialog open={isPromptOpen}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-10 w-10 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <AlertDialogTitle className="text-xl">
                Are you there?
              </AlertDialogTitle>
              <AlertDialogDescription>
                You have been inactive for a while.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <div className="space-y-3 py-2">
          <p className="text-sm text-muted-foreground">
            Click <span className="font-semibold text-foreground">"Yes, I&apos;m here"</span>{" "}
            within{" "}
            <span className="font-bold text-destructive tabular-nums">
              {secondsLeft}s
            </span>{" "}
            to stay signed in, otherwise you will be automatically logged out.
          </p>
          <Progress value={progressValue} className="h-2" />
        </div>

        <AlertDialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={handleLogoutNow}
            disabled={isConfirming}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Log Out
          </Button>
          <Button
            onClick={() => void handleConfirmStillHere()}
            disabled={isConfirming}
          >
            <ShieldCheck className="mr-2 h-4 w-4" />
            {isConfirming ? "Confirming..." : "Yes, I'm here"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
