import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axios from "axios";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useUser } from "./UserContext";

const API_URL =
  import.meta.env.VITE_API_URL || "https://testboard-266r.onrender.com/api";

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface AppNotification {
  id: string;
  to: string;
  type: string;
  message: string;
  read: boolean;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export interface EntityUpdatePayload {
  module: string;
  action: string;
  entityId?: string;
  data?: any;
  actorId?: string;
  timestamp?: string;
}

type EntityUpdateListener = (payload: EntityUpdatePayload) => void;

interface WebSocketContextType {
  connectionStatus: ConnectionStatus;
  isConnected: boolean;
  onlineUsers: string[];
  notifications: AppNotification[];
  unreadCount: number;
  isLoadingNotifications: boolean;
  lastEntityUpdate: EntityUpdatePayload | null;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  subscribe: (
    modules: string | string[],
    listener: EntityUpdateListener
  ) => () => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(
  undefined
);

function getToken(): string | null {
  return (
    sessionStorage.getItem("jwt_token") ||
    localStorage.getItem("jwt_token_backup")
  );
}

function buildWebSocketUrl(token: string): string {
  const explicitWsUrl = import.meta.env.VITE_WS_URL;
  if (explicitWsUrl) {
    const separator = explicitWsUrl.includes("?") ? "&" : "?";
    return `${explicitWsUrl}${separator}token=${encodeURIComponent(token)}`;
  }

  try {
    const parsed = new URL(API_URL, window.location.origin);
    parsed.protocol = parsed.protocol === "https:" ? "wss:" : "ws:";
    parsed.pathname = "/ws";
    parsed.search = `?token=${encodeURIComponent(token)}`;
    return parsed.toString();
  } catch {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
  }
}

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useUser();
  const navigate = useNavigate();

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [lastEntityUpdate, setLastEntityUpdate] =
    useState<EntityUpdatePayload | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const listenersRef = useRef<
    Map<string, Set<EntityUpdateListener>>
  >(new Map());

  const fetchNotifications = useCallback(async () => {
    const token = getToken();
    if (!token || !user?.id) return;

    setIsLoadingNotifications(true);
    try {
      const response = await axios.get<AppNotification[]>(
        `${API_URL}/notifications`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (Array.isArray(response.data)) {
        setNotifications(response.data);
      }
    } catch (error) {
      console.warn("Failed to fetch notifications:", error);
    } finally {
      setIsLoadingNotifications(false);
    }
  }, [user?.id]);

  const markAsRead = useCallback(async (id: string) => {
    const token = getToken();
    if (!token) return;

    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );

    try {
      await axios.put(
        `${API_URL}/notifications/${id}/read`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (error) {
      console.warn("Failed to mark notification as read:", error);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    try {
      await axios.put(
        `${API_URL}/notifications/read-all`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (error) {
      console.warn("Failed to mark all notifications as read:", error);
    }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    const token = getToken();
    if (!token) return;

    setNotifications((prev) => prev.filter((n) => n.id !== id));

    try {
      await axios.delete(`${API_URL}/notifications/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      console.warn("Failed to delete notification:", error);
    }
  }, []);

  const subscribe = useCallback(
    (modules: string | string[], listener: EntityUpdateListener) => {
      const moduleList = Array.isArray(modules) ? modules : [modules];
      moduleList.forEach((mod) => {
        let set = listenersRef.current.get(mod);
        if (!set) {
          set = new Set();
          listenersRef.current.set(mod, set);
        }
        set.add(listener);
      });

      return () => {
        moduleList.forEach((mod) => {
          const set = listenersRef.current.get(mod);
          if (!set) return;
          set.delete(listener);
          if (set.size === 0) {
            listenersRef.current.delete(mod);
          }
        });
      };
    },
    []
  );

  const dispatchEntityUpdate = useCallback((payload: EntityUpdatePayload) => {
    setLastEntityUpdate(payload);

    const specificListeners = listenersRef.current.get(payload.module);
    const wildcardListeners = listenersRef.current.get("*");

    specificListeners?.forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        console.error("Realtime listener error:", err);
      }
    });

    wildcardListeners?.forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        console.error("Realtime wildcard listener error:", err);
      }
    });

    window.dispatchEvent(
      new CustomEvent("erp:realtime", { detail: payload })
    );
  }, []);

  useEffect(() => {
    const clearTimers = () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
    };

    if (!isAuthenticated || !user?.id) {
      intentionalCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close(1000, "Logged out");
        wsRef.current = null;
      }
      setConnectionStatus("disconnected");
      setNotifications([]);
      setOnlineUsers([]);
      return;
    }

    intentionalCloseRef.current = false;
    void fetchNotifications();

    const connect = () => {
      const token = getToken();
      if (!token || intentionalCloseRef.current) return;

      // Close previous socket if still lingering
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore close error
        }
        wsRef.current = null;
      }

      setConnectionStatus(
        reconnectAttemptRef.current > 0 ? "reconnecting" : "connecting"
      );

      const wsUrl = buildWebSocketUrl(token);
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        reconnectAttemptRef.current = 0;
        setConnectionStatus("connected");

        if (pingIntervalRef.current) {
          clearInterval(pingIntervalRef.current);
        }
        pingIntervalRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: "ping" }));
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          switch (msg.type) {
            case "connection:established":
              if (Array.isArray(msg.payload?.onlineUsers)) {
                setOnlineUsers(msg.payload.onlineUsers);
              }
              break;

            case "presence:update":
              if (msg.payload?.userId) {
                setOnlineUsers((prev) => {
                  const next = new Set(prev);
                  if (msg.payload.status === "online") {
                    next.add(msg.payload.userId);
                  } else {
                    next.delete(msg.payload.userId);
                  }
                  return Array.from(next);
                });
              }
              break;

            case "notification:new": {
              const incoming: AppNotification = msg.payload;
              if (!incoming?.id) break;
              setNotifications((prev) => {
                if (prev.some((n) => n.id === incoming.id)) return prev;
                return [incoming, ...prev];
              });
              toast.info(incoming.message, {
                description: `Notification • ${incoming.type.replace(/_/g, " ")}`,
                action: {
                  label: "View",
                  onClick: () => navigate("/notifications"),
                },
              });
              break;
            }

            case "notification:read":
              if (msg.payload?.id) {
                setNotifications((prev) =>
                  prev.map((n) =>
                    n.id === msg.payload.id ? { ...n, read: true } : n
                  )
                );
              }
              break;

            case "notification:read_all":
              setNotifications((prev) =>
                prev.map((n) => ({ ...n, read: true }))
              );
              break;

            case "notification:deleted":
              if (msg.payload?.id) {
                setNotifications((prev) =>
                  prev.filter((n) => n.id !== msg.payload.id)
                );
              }
              break;

            case "entity:updated":
              if (msg.payload?.module) {
                dispatchEntityUpdate({
                  ...msg.payload,
                  timestamp: msg.timestamp,
                });
              }
              break;

            case "session:idle_warning":
              window.dispatchEvent(
                new CustomEvent("erp:session-idle-warning", {
                  detail: msg.payload,
                })
              );
              break;

            case "session:expired":
              window.dispatchEvent(
                new CustomEvent("erp:session-expired", {
                  detail: msg.payload,
                })
              );
              break;

            case "session:settings_updated":
              window.dispatchEvent(
                new CustomEvent("erp:session-settings-updated", {
                  detail: msg.payload,
                })
              );
              break;

            default:
              break;
          }
        } catch (err) {
          console.warn("Failed to parse WebSocket message:", err);
        }
      };

      socket.onclose = (event) => {
        clearTimers();
        wsRef.current = null;

        if (intentionalCloseRef.current || event.code === 4001) {
          setConnectionStatus("disconnected");
          return;
        }

        // Exponential backoff up to 30s
        const attempt = reconnectAttemptRef.current;
        const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
        reconnectAttemptRef.current += 1;
        setConnectionStatus("reconnecting");

        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      };

      socket.onerror = () => {
        // onclose will handle reconnection
      };
    };

    connect();

    return () => {
      intentionalCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close(1000, "Component unmounted");
        wsRef.current = null;
      }
    };
  }, [isAuthenticated, user?.id, fetchNotifications, dispatchEntityUpdate, navigate]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: WebSocketContextType = {
    connectionStatus,
    isConnected: connectionStatus === "connected",
    onlineUsers,
    notifications,
    unreadCount,
    isLoadingNotifications,
    lastEntityUpdate,
    refreshNotifications: fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    subscribe,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error("useWebSocket must be used within a WebSocketProvider");
  }
  return ctx;
}

/**
 * Subscribe to real-time updates for one or more ERP modules (debounced).
 */
export function useRealtimeEvent(
  modules: string | string[],
  onUpdate: EntityUpdateListener,
  debounceMs = 400
) {
  const { subscribe } = useWebSocket();
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;

  const modulesKey = Array.isArray(modules) ? modules.join(",") : modules;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const moduleList = modulesKey.split(",").filter(Boolean);

    const unsubscribe = subscribe(moduleList, (payload) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        callbackRef.current(payload);
      }, debounceMs);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [modulesKey, debounceMs, subscribe]);
}
