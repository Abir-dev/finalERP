import { Server as HttpServer, IncomingMessage } from 'http';
import { WebSocketServer, WebSocket, RawData } from 'ws';
import * as jwt from 'jsonwebtoken';
import { URL } from 'url';
import prisma from '../config/prisma';
import logger from '../logger/logger';
import { JWT_SECRET } from '../config/jwt';
import { redisStore } from '../config/redis';

export interface WSMessage<T = any> {
  type: string;
  payload?: T;
  timestamp?: string;
}

interface AuthenticatedSocket extends WebSocket {
  userId: string;
  userRole: string;
  userName: string;
  sessionId?: string;
  isAlive: boolean;
  channels: Set<string>;
}

/**
 * Normalize role strings (e.g., Prisma's `client_manager` -> `client-manager`)
 */
function normalizeRole(role: string): string {
  return role.replace(/_/g, '-');
}

class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clientsByUser = new Map<string, Set<AuthenticatedSocket>>();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  /**
   * Attach a WebSocketServer to the existing HTTP server at `/ws`.
   */
  init(server: HttpServer): WebSocketServer {
    if (this.wss) {
      return this.wss;
    }

    this.wss = new WebSocketServer({
      server,
      path: '/ws',
    });

    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      void this.handleConnection(ws as AuthenticatedSocket, req);
    });

    this.wss.on('error', (err) => {
      logger.error('WebSocketServer error:', err);
    });

    // Heartbeat every 30s to clean up dead connections
    this.heartbeatInterval = setInterval(() => {
      if (!this.wss) return;
      this.wss.clients.forEach((client) => {
        const authSocket = client as AuthenticatedSocket;
        if (authSocket.isAlive === false) {
          this.unregisterSocket(authSocket);
          return authSocket.terminate();
        }
        authSocket.isAlive = false;
        authSocket.ping();
      });
    }, 30000);

    this.wss.on('close', () => {
      if (this.heartbeatInterval) {
        clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = null;
      }
    });

    logger.info('WebSocket server initialized on path /ws');
    return this.wss;
  }

  private extractToken(req: IncomingMessage): string | null {
    // 1. Query string: /ws?token=...
    if (req.url) {
      try {
        const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        const queryToken = parsedUrl.searchParams.get('token');
        if (queryToken) return queryToken;
      } catch {
        // Ignore URL parse error
      }
    }

    // 2. Authorization header: Bearer ...
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    // 3. Sec-WebSocket-Protocol: bearer, <token>
    const protocolHeader = req.headers['sec-websocket-protocol'];
    if (typeof protocolHeader === 'string') {
      const parts = protocolHeader.split(',').map((p) => p.trim());
      if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
        return parts[1];
      }
    }

    return null;
  }

  private async handleConnection(socket: AuthenticatedSocket, req: IncomingMessage): Promise<void> {
    const token = this.extractToken(req);
    if (!token) {
      socket.close(4001, 'Authentication token required');
      return;
    }

    let userId: string | null = null;
    let sessionId: string | undefined;
    try {
      const payload = jwt.verify(token, JWT_SECRET) as { id?: string; sid?: string };
      userId = payload?.id || null;
      sessionId = payload?.sid || undefined;
    } catch (err) {
      logger.warn('WebSocket JWT verification failed:', err instanceof Error ? err.message : err);
      socket.close(4001, 'Invalid or expired token');
      return;
    }

    if (!userId) {
      socket.close(4001, 'Invalid token payload');
      return;
    }

    if (sessionId) {
      const activeSession = await redisStore.get(`erp:session:${sessionId}`);
      if (!activeSession) {
        socket.close(4001, 'Session expired due to inactivity');
        return;
      }
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, role: true },
      });

      if (!user) {
        socket.close(4001, 'User not found');
        return;
      }

      socket.userId = user.id;
      socket.userName = user.name;
      socket.userRole = normalizeRole(String(user.role));
      socket.sessionId = sessionId;
      socket.isAlive = true;
      socket.channels = new Set<string>(['global', `user:${user.id}`, `role:${socket.userRole}`]);

      this.registerSocket(socket);

      // Acknowledge successful connection
      this.sendRaw(socket, {
        type: 'connection:established',
        payload: {
          userId: user.id,
          role: socket.userRole,
          onlineUsers: this.getOnlineUserIds(),
        },
        timestamp: new Date().toISOString(),
      });

      // Broadcast presence update
      this.broadcast(
        {
          type: 'presence:update',
          payload: {
            userId: user.id,
            status: 'online',
            onlineCount: this.clientsByUser.size,
          },
        },
        user.id
      );

      socket.on('pong', () => {
        socket.isAlive = true;
      });

      socket.on('message', (data) => {
        this.handleClientMessage(socket, data);
      });

      socket.on('close', () => {
        this.unregisterSocket(socket);
        if (!this.clientsByUser.has(socket.userId)) {
          this.broadcast(
            {
              type: 'presence:update',
              payload: {
                userId: socket.userId,
                status: 'offline',
                onlineCount: this.clientsByUser.size,
              },
            },
            socket.userId
          );
        }
      });

      socket.on('error', (err) => {
        logger.error(`WebSocket client error (user ${socket.userId}):`, err);
        this.unregisterSocket(socket);
      });
    } catch (error) {
      logger.error('WebSocket connection setup error:', error);
      socket.close(1011, 'Internal server error');
    }
  }

  private handleClientMessage(socket: AuthenticatedSocket, raw: RawData): void {
    try {
      const text = raw.toString();
      const msg = JSON.parse(text) as WSMessage;

      switch (msg.type) {
        case 'ping':
          socket.isAlive = true;
          this.sendRaw(socket, { type: 'pong', timestamp: new Date().toISOString() });
          break;
        case 'subscribe':
          if (typeof msg.payload?.channel === 'string') {
            socket.channels.add(msg.payload.channel);
            this.sendRaw(socket, {
              type: 'subscribed',
              payload: { channel: msg.payload.channel },
            });
          }
          break;
        case 'unsubscribe':
          if (typeof msg.payload?.channel === 'string') {
            socket.channels.delete(msg.payload.channel);
          }
          break;
        default:
          break;
      }
    } catch {
      // Ignore malformed client payloads
    }
  }

  private registerSocket(socket: AuthenticatedSocket): void {
    let userSockets = this.clientsByUser.get(socket.userId);
    if (!userSockets) {
      userSockets = new Set<AuthenticatedSocket>();
      this.clientsByUser.set(socket.userId, userSockets);
    }
    userSockets.add(socket);
    logger.info(
      `WebSocket connected: user=${socket.userId} role=${socket.userRole} (connections=${userSockets.size})`
    );
  }

  private unregisterSocket(socket: AuthenticatedSocket): void {
    if (!socket.userId) return;
    const userSockets = this.clientsByUser.get(socket.userId);
    if (!userSockets) return;

    userSockets.delete(socket);
    if (userSockets.size === 0) {
      this.clientsByUser.delete(socket.userId);
    }
  }

  private sendRaw(socket: WebSocket, message: WSMessage): void {
    if (socket.readyState === WebSocket.OPEN) {
      const envelope: WSMessage = {
        ...message,
        timestamp: message.timestamp || new Date().toISOString(),
      };
      socket.send(JSON.stringify(envelope));
    }
  }

  /**
   * Send a WebSocket message to all active tabs/devices of a specific user.
   */
  sendToUser(userId: string, message: WSMessage): void {
    const sockets = this.clientsByUser.get(userId);
    if (!sockets || sockets.size === 0) return;

    sockets.forEach((socket) => {
      this.sendRaw(socket, message);
    });
  }

  /**
   * Send a WebSocket message to multiple users (deduplicated).
   */
  sendToUsers(userIds: string[], message: WSMessage): void {
    const uniqueIds = new Set(userIds.filter(Boolean));
    uniqueIds.forEach((id) => this.sendToUser(id, message));
  }

  /**
   * Send a WebSocket message to all connected users matching any of the given roles.
   */
  sendToRole(roles: string | string[], message: WSMessage): void {
    const roleSet = new Set(
      (Array.isArray(roles) ? roles : [roles]).map((r) => normalizeRole(r))
    );

    this.clientsByUser.forEach((sockets) => {
      sockets.forEach((socket) => {
        if (roleSet.has(socket.userRole)) {
          this.sendRaw(socket, message);
        }
      });
    });
  }

  /**
   * Broadcast a WebSocket message to all authenticated clients.
   */
  broadcast(message: WSMessage, excludeUserId?: string): void {
    this.clientsByUser.forEach((sockets, userId) => {
      if (excludeUserId && userId === excludeUserId) return;
      sockets.forEach((socket) => {
        this.sendRaw(socket, message);
      });
    });
  }

  getOnlineUserIds(): string[] {
    return Array.from(this.clientsByUser.keys());
  }

  getConnectionCount(): number {
    let total = 0;
    this.clientsByUser.forEach((sockets) => {
      total += sockets.size;
    });
    return total;
  }
}

export const wsManager = new WebSocketManager();
