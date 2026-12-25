import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Info,
  MailWarning,
  Package,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import {
  AppNotification,
  useWebSocket,
} from "@/contexts/WebSocketContext";

const getIcon = (type: string, read: boolean) => {
  switch (type) {
    case "project":
    case "tender":
    case "bid":
      return (
        <Info
          className={`h-5 w-5 ${
            read ? "text-muted-foreground" : "text-blue-500"
          }`}
        />
      );
    case "task":
      return (
        <Clock
          className={`h-5 w-5 ${
            read ? "text-muted-foreground" : "text-amber-500"
          }`}
        />
      );
    case "design":
    case "invoice":
    case "payment":
      return (
        <CheckCheck
          className={`h-5 w-5 ${
            read ? "text-muted-foreground" : "text-green-500"
          }`}
        />
      );
    case "material":
    case "material-request":
    case "material-request-approved":
    case "material_request":
    case "material_request_approved":
      return (
        <Package
          className={`h-5 w-5 ${
            read ? "text-muted-foreground" : "text-blue-500"
          }`}
        />
      );
    case "system":
    case "material_request_rejected":
    case "payment-removed":
      return (
        <MailWarning
          className={`h-5 w-5 ${
            read ? "text-muted-foreground" : "text-red-500"
          }`}
        />
      );
    default:
      return (
        <Info
          className={`h-5 w-5 ${
            read ? "text-muted-foreground" : "text-blue-500"
          }`}
        />
      );
  }
};

function NotificationRow({
  notification,
  onMarkRead,
  onDelete,
}: {
  notification: AppNotification;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div
      className={`flex gap-3 p-3 border-b last:border-0 transition-colors ${
        notification.read ? "" : "bg-muted/50"
      }`}
    >
      <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
        {getIcon(notification.type, notification.read)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[11px] uppercase">
                {notification.type.replace(/[-_]/g, " ")}
              </Badge>
              {!notification.read && (
                <span className="h-2 w-2 rounded-full bg-blue-500" />
              )}
            </div>
            <p className="text-sm font-medium leading-snug">
              {notification.message}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!notification.read && (
              <Button
                variant="ghost"
                size="icon"
                title="Mark as read"
                onClick={() => onMarkRead(notification.id)}
              >
                <Check className="h-4 w-4 text-green-600" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              title="Delete notification"
              onClick={() => onDelete(notification.id)}
            >
              <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {notification.createdAt
            ? formatDistanceToNow(new Date(notification.createdAt), {
                addSuffix: true,
              })
            : "Just now"}
        </p>
      </div>
    </div>
  );
}

const Notifications = () => {
  const {
    notifications,
    unreadCount,
    isConnected,
    isLoadingNotifications,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useWebSocket();

  const unreadList = notifications.filter((n) => !n.read);
  const readList = notifications.filter((n) => n.read);

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
            <Badge variant={isConnected ? "default" : "secondary"}>
              {isConnected ? "Live" : "Reconnecting"}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            Real-time system alerts, approvals, and workflow updates
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => void refreshNotifications()}
            disabled={isLoadingNotifications}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${
                isLoadingNotifications ? "animate-spin" : ""
              }`}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={() => void markAllAsRead()}
            disabled={unreadCount === 0}
          >
            <CheckCheck className="mr-2 h-4 w-4" />
            Mark All as Read
          </Button>
        </div>
      </div>

      <Card>
        <Tabs defaultValue="all" className="w-full">
          <CardHeader>
            <div className="flex items-center justify-between mb-2">
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Your Notifications
                <Badge>{unreadCount}</Badge>
              </CardTitle>
            </div>

            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="all">
                All ({notifications.length})
              </TabsTrigger>
              <TabsTrigger value="unread">
                Unread ({unreadList.length})
              </TabsTrigger>
              <TabsTrigger value="read">Read ({readList.length})</TabsTrigger>
            </TabsList>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[460px]">
              <TabsContent value="all" className="m-0">
                {notifications.length === 0 ? (
                  <div className="text-center py-16 text-muted-foreground">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      onMarkRead={(id) => void markAsRead(id)}
                      onDelete={(id) => void deleteNotification(id)}
                    />
                  ))
                )}
              </TabsContent>

              <TabsContent value="unread" className="m-0">
                {unreadList.length === 0 ? (
                  <div className="text-center py-16 text-muted-foreground">
                    You're all caught up!
                  </div>
                ) : (
                  unreadList.map((notification) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      onMarkRead={(id) => void markAsRead(id)}
                      onDelete={(id) => void deleteNotification(id)}
                    />
                  ))
                )}
              </TabsContent>

              <TabsContent value="read" className="m-0">
                {readList.length === 0 ? (
                  <div className="text-center py-16 text-muted-foreground">
                    No read notifications.
                  </div>
                ) : (
                  readList.map((notification) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      onMarkRead={(id) => void markAsRead(id)}
                      onDelete={(id) => void deleteNotification(id)}
                    />
                  ))
                )}
              </TabsContent>
            </ScrollArea>
          </CardContent>
        </Tabs>
      </Card>
    </div>
  );
};

export default Notifications;
