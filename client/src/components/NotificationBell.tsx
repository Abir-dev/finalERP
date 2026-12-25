import { Bell, CheckCheck, Circle, ExternalLink, Info, Clock, MailWarning, Check, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useWebSocket } from "@/contexts/WebSocketContext";
import { useState } from "react";

function getNotificationIcon(type: string, read: boolean) {
  const muted = read ? "text-muted-foreground" : "";
  switch (type) {
    case "task":
      return <Clock className={`h-4 w-4 ${muted || "text-amber-500"}`} />;
    case "material":
    case "material-request":
    case "material-request-approved":
    case "material_request":
    case "material_request_approved":
      return <Package className={`h-4 w-4 ${muted || "text-blue-500"}`} />;
    case "invoice":
    case "payment":
    case "design":
      return <Check className={`h-4 w-4 ${muted || "text-green-500"}`} />;
    case "system":
    case "material_request_rejected":
    case "payment-removed":
      return <MailWarning className={`h-4 w-4 ${muted || "text-red-500"}`} />;
    default:
      return <Info className={`h-4 w-4 ${muted || "text-blue-500"}`} />;
  }
}

export function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    connectionStatus,
    markAsRead,
    markAllAsRead,
  } = useWebSocket();

  const statusConfig = {
    connected: {
      color: "text-emerald-500 fill-emerald-500",
      label: "Live",
      tooltip: "Real-time updates connected",
    },
    connecting: {
      color: "text-amber-500 fill-amber-500 animate-pulse",
      label: "Connecting",
      tooltip: "Connecting to real-time updates...",
    },
    reconnecting: {
      color: "text-amber-500 fill-amber-500 animate-pulse",
      label: "Reconnecting",
      tooltip: "Reconnecting to real-time server...",
    },
    disconnected: {
      color: "text-slate-400 fill-slate-400",
      label: "Offline",
      tooltip: "Real-time connection offline",
    },
  }[connectionStatus];

  const recentNotifications = notifications.slice(0, 12);

  return (
    <div className="flex items-center gap-2">
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/60 text-xs font-medium text-muted-foreground select-none">
            <Circle className={`h-2 w-2 ${statusConfig.color}`} />
            <span className="hidden sm:inline">{statusConfig.label}</span>
          </div>
        </TooltipTrigger>
        <TooltipContent>{statusConfig.tooltip}</TooltipContent>
      </Tooltip>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Open notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center leading-none">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 sm:w-96 p-0">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm">Notifications</span>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {unreadCount} new
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => void markAllAsRead()}
              >
                <CheckCheck className="mr-1 h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>

          <ScrollArea className="h-80">
            {recentNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center p-4 text-muted-foreground">
                <Bell className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-sm font-medium">No notifications yet</p>
                <p className="text-xs">
                  Real-time alerts and updates will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y">
                {recentNotifications.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => {
                      if (!notification.read) {
                        void markAsRead(notification.id);
                      }
                    }}
                    className={`w-full text-left flex items-start gap-3 p-3 hover:bg-muted/60 transition-colors ${
                      notification.read ? "opacity-75" : "bg-muted/40"
                    }`}
                  >
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                      {getNotificationIcon(notification.type, notification.read)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          {notification.type.replace(/[-_]/g, " ")}
                        </span>
                        {!notification.read && (
                          <span className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-sm leading-snug break-words mt-0.5">
                        {notification.message}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {notification.createdAt
                          ? formatDistanceToNow(
                              new Date(notification.createdAt),
                              { addSuffix: true }
                            )
                          : "Just now"}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>

          <div className="p-2 border-t bg-muted/20">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-center text-xs"
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
            >
              View all notifications
              <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
