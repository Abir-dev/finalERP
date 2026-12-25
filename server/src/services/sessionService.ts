import prisma from '../config/prisma';
import { redisStore } from '../config/redis';
import logger from '../logger/logger';
import { emitEntityUpdate } from '../websocket/realtimeEvents';
import { wsManager } from '../websocket/wsServer';

export type SessionLiveState = 'active' | 'idle_prompt';
export type UserLivePresence = 'online' | 'idle' | 'offline';

export interface SessionRecord {
  sid: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  loginAt: number;
  lastActivityAt: number;
  state: SessionLiveState;
  promptShownAt?: number;
}

export interface SessionSettings {
  idleTimeoutSeconds: number;
  promptTimeoutSeconds: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface UserLiveStatus {
  liveStatus: UserLivePresence;
  lastActivityAt: string | null;
  activeSessions: number;
}

const SESSION_KEY_PREFIX = 'erp:session:';
const USER_SESSIONS_KEY_PREFIX = 'erp:user_sessions:';
const ACTIVE_SESSIONS_SET_KEY = 'erp:active_sessions';
const SETTINGS_KEY = 'erp:settings:session';

const DEFAULT_SETTINGS: SessionSettings = {
  idleTimeoutSeconds: Number(process.env.SESSION_IDLE_TIMEOUT_SECONDS || 900), // 15 min
  promptTimeoutSeconds: Number(process.env.SESSION_PROMPT_TIMEOUT_SECONDS || 30), // 30 sec
  updatedAt: new Date().toISOString(),
};

class SessionService {
  private monitorInterval: NodeJS.Timeout | null = null;
  private cachedSettings: SessionSettings = { ...DEFAULT_SETTINGS };
  private isSweeping = false;

  private sessionKey(sid: string): string {
    return `${SESSION_KEY_PREFIX}${sid}`;
  }

  private userSessionsKey(userId: string): string {
    return `${USER_SESSIONS_KEY_PREFIX}${userId}`;
  }

  private getSessionTtlSeconds(settings: SessionSettings): number {
    // Keep Redis TTL slightly longer than idle+prompt so the sweeper can emit events & update DB on expiry
    return Math.max(30, settings.idleTimeoutSeconds + settings.promptTimeoutSeconds + 60);
  }

  async getSettings(): Promise<SessionSettings> {
    const raw = await redisStore.get(SETTINGS_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SessionSettings;
        if (
          typeof parsed.idleTimeoutSeconds === 'number' &&
          typeof parsed.promptTimeoutSeconds === 'number'
        ) {
          this.cachedSettings = parsed;
          return parsed;
        }
      } catch {
        // Ignore malformed JSON
      }
    }
    return this.cachedSettings;
  }

  async updateSettings(input: {
    idleTimeoutSeconds: number;
    promptTimeoutSeconds: number;
    updatedBy?: string;
  }): Promise<SessionSettings> {
    const idleTimeoutSeconds = Math.max(10, Math.min(86400, Math.round(input.idleTimeoutSeconds)));
    const promptTimeoutSeconds = Math.max(5, Math.min(600, Math.round(input.promptTimeoutSeconds)));

    const nextSettings: SessionSettings = {
      idleTimeoutSeconds,
      promptTimeoutSeconds,
      updatedAt: new Date().toISOString(),
      updatedBy: input.updatedBy,
    };

    this.cachedSettings = nextSettings;
    await redisStore.set(SETTINGS_KEY, JSON.stringify(nextSettings));

    // Broadcast updated timeout settings to all connected clients immediately
    wsManager.broadcast({
      type: 'session:settings_updated',
      payload: nextSettings,
    });

    // Refresh TTLs for active sessions to align with the new policy
    const ttl = this.getSessionTtlSeconds(nextSettings);
    const activeSids = await redisStore.smembers(ACTIVE_SESSIONS_SET_KEY);
    await Promise.all(activeSids.map((sid) => redisStore.expire(this.sessionKey(sid), ttl)));

    return nextSettings;
  }

  async createSession(
    sid: string,
    user: { id: string; email: string; name: string; role: string }
  ): Promise<SessionRecord> {
    const settings = await this.getSettings();
    const now = Date.now();
    const record: SessionRecord = {
      sid,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: String(user.role).replace(/_/g, '-'),
      loginAt: now,
      lastActivityAt: now,
      state: 'active',
    };

    const ttl = this.getSessionTtlSeconds(settings);
    await redisStore.set(this.sessionKey(sid), JSON.stringify(record), ttl);
    await redisStore.sadd(this.userSessionsKey(user.id), sid);
    await redisStore.sadd(ACTIVE_SESSIONS_SET_KEY, sid);

    const statusSummary = await this.getUserLiveStatus(user.id);
    emitEntityUpdate('users', 'status_changed', {
      entityId: user.id,
      data: {
        userId: user.id,
        status: 'active',
        ...statusSummary,
      },
      actorId: user.id,
    });

    return record;
  }

  async getSession(sid: string): Promise<SessionRecord | null> {
    if (!sid) return null;
    const raw = await redisStore.get(this.sessionKey(sid));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SessionRecord;
    } catch {
      return null;
    }
  }

  async touchSession(
    sid: string,
    options?: { confirmActive?: boolean }
  ): Promise<SessionRecord | null> {
    const session = await this.getSession(sid);
    if (!session) return null;

    const settings = await this.getSettings();
    const now = Date.now();

    // If the session is already in idle_prompt and this was NOT an explicit "Yes, I'm here" confirmation,
    // ignore passive touches so the modal doesn't get dismissed accidentally.
    if (session.state === 'idle_prompt' && !options?.confirmActive) {
      return session;
    }

    const wasIdlePrompt = session.state === 'idle_prompt';
    const updated: SessionRecord = {
      ...session,
      lastActivityAt: now,
      state: 'active',
    };
    delete updated.promptShownAt;

    const ttl = this.getSessionTtlSeconds(settings);
    await redisStore.set(this.sessionKey(sid), JSON.stringify(updated), ttl);

    if (wasIdlePrompt || options?.confirmActive) {
      const statusSummary = await this.getUserLiveStatus(session.userId);
      emitEntityUpdate('users', 'status_changed', {
        entityId: session.userId,
        data: {
          userId: session.userId,
          status: 'active',
          ...statusSummary,
        },
        actorId: session.userId,
      });
    }

    return updated;
  }

  async markSessionIdlePrompt(sid: string): Promise<SessionRecord | null> {
    const session = await this.getSession(sid);
    if (!session || session.state === 'idle_prompt') return session;

    const settings = await this.getSettings();
    const now = Date.now();
    const updated: SessionRecord = {
      ...session,
      state: 'idle_prompt',
      promptShownAt: now,
    };

    const ttl = this.getSessionTtlSeconds(settings);
    await redisStore.set(this.sessionKey(sid), JSON.stringify(updated), ttl);

    wsManager.sendToUser(session.userId, {
      type: 'session:idle_warning',
      payload: {
        sid: session.sid,
        promptTimeoutSeconds: settings.promptTimeoutSeconds,
        expiresAt: new Date(now + settings.promptTimeoutSeconds * 1000).toISOString(),
      },
    });

    const statusSummary = await this.getUserLiveStatus(session.userId);
    emitEntityUpdate('users', 'status_changed', {
      entityId: session.userId,
      data: {
        userId: session.userId,
        status: 'active',
        ...statusSummary,
      },
    });

    return updated;
  }

  async destroySession(
    sid: string,
    reason: 'logout' | 'inactivity' | 'admin_force_logout' = 'logout'
  ): Promise<void> {
    if (!sid) return;

    const existing = await this.getSession(sid);
    await redisStore.del(this.sessionKey(sid));
    await redisStore.srem(ACTIVE_SESSIONS_SET_KEY, sid);

    if (!existing) return;

    await redisStore.srem(this.userSessionsKey(existing.userId), sid);
    const remaining = await this.getActiveSessionsForUser(existing.userId);

    if (remaining.length === 0) {
      try {
        await prisma.user.update({
          where: { id: existing.userId },
          data: { status: 'inactive' },
        });
      } catch (err) {
        logger.warn(`Failed to set user ${existing.userId} inactive on session destroy:`, err);
      }
    }

    wsManager.sendToUser(existing.userId, {
      type: 'session:expired',
      payload: {
        sid,
        reason,
      },
    });

    const statusSummary = await this.getUserLiveStatus(existing.userId);
    emitEntityUpdate('users', 'status_changed', {
      entityId: existing.userId,
      data: {
        userId: existing.userId,
        status: remaining.length > 0 ? 'active' : 'inactive',
        reason,
        ...statusSummary,
      },
    });
  }

  async destroyAllUserSessions(
    userId: string,
    reason: 'logout' | 'inactivity' | 'admin_force_logout' = 'admin_force_logout'
  ): Promise<number> {
    const sids = await redisStore.smembers(this.userSessionsKey(userId));
    for (const sid of sids) {
      await redisStore.del(this.sessionKey(sid));
      await redisStore.srem(ACTIVE_SESSIONS_SET_KEY, sid);
    }
    await redisStore.del(this.userSessionsKey(userId));

    try {
      await prisma.user.update({
        where: { id: userId },
        data: { status: 'inactive' },
      });
    } catch (err) {
      logger.warn(`Failed to update user ${userId} status during force logout:`, err);
    }

    wsManager.sendToUser(userId, {
      type: 'session:expired',
      payload: {
        userId,
        reason,
      },
    });

    emitEntityUpdate('users', 'status_changed', {
      entityId: userId,
      data: {
        userId,
        status: 'inactive',
        liveStatus: 'offline',
        lastActivityAt: null,
        activeSessions: 0,
        reason,
      },
    });

    return sids.length;
  }

  async getActiveSessionsForUser(userId: string): Promise<SessionRecord[]> {
    const sids = await redisStore.smembers(this.userSessionsKey(userId));
    const sessions: SessionRecord[] = [];
    for (const sid of sids) {
      const session = await this.getSession(sid);
      if (session) {
        sessions.push(session);
      } else {
        await redisStore.srem(this.userSessionsKey(userId), sid);
        await redisStore.srem(ACTIVE_SESSIONS_SET_KEY, sid);
      }
    }
    return sessions;
  }

  async getUserLiveStatus(userId: string): Promise<UserLiveStatus> {
    const sessions = await this.getActiveSessionsForUser(userId);
    if (sessions.length === 0) {
      return {
        liveStatus: 'offline',
        lastActivityAt: null,
        activeSessions: 0,
      };
    }

    const latestActivity = Math.max(...sessions.map((s) => s.lastActivityAt));
    const hasActive = sessions.some((s) => s.state === 'active');

    return {
      liveStatus: hasActive ? 'online' : 'idle',
      lastActivityAt: new Date(latestActivity).toISOString(),
      activeSessions: sessions.length,
    };
  }

  async getLiveUserStatusMap(): Promise<Map<string, UserLiveStatus>> {
    const result = new Map<string, UserLiveStatus>();
    const activeSids = await redisStore.smembers(ACTIVE_SESSIONS_SET_KEY);

    const grouped = new Map<string, SessionRecord[]>();
    for (const sid of activeSids) {
      const session = await this.getSession(sid);
      if (!session) {
        await redisStore.srem(ACTIVE_SESSIONS_SET_KEY, sid);
        continue;
      }
      const list = grouped.get(session.userId) || [];
      list.push(session);
      grouped.set(session.userId, list);
    }

    grouped.forEach((sessions, userId) => {
      const latestActivity = Math.max(...sessions.map((s) => s.lastActivityAt));
      const hasActive = sessions.some((s) => s.state === 'active');
      result.set(userId, {
        liveStatus: hasActive ? 'online' : 'idle',
        lastActivityAt: new Date(latestActivity).toISOString(),
        activeSessions: sessions.length,
      });
    });

    return result;
  }

  startMonitor(intervalMs = 2000): void {
    if (this.monitorInterval) return;

    this.monitorInterval = setInterval(() => {
      void this.sweepExpiredSessions();
    }, intervalMs);

    logger.info('Redis session inactivity monitor started');
  }

  stopMonitor(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
  }

  async sweepExpiredSessions(): Promise<void> {
    if (this.isSweeping) return;
    this.isSweeping = true;

    try {
      const settings = await this.getSettings();
      const sids = await redisStore.smembers(ACTIVE_SESSIONS_SET_KEY);
      if (sids.length === 0) return;

      const now = Date.now();
      const idleMs = settings.idleTimeoutSeconds * 1000;
      const promptMs = settings.promptTimeoutSeconds * 1000;

      for (const sid of sids) {
        const session = await this.getSession(sid);
        if (!session) {
          // Key expired in Redis; clean up set entry
          await redisStore.srem(ACTIVE_SESSIONS_SET_KEY, sid);
          continue;
        }

        if (session.state === 'idle_prompt') {
          const promptElapsed = now - (session.promptShownAt || session.lastActivityAt + idleMs);
          if (promptElapsed >= promptMs) {
            logger.info(`Session ${sid} (user ${session.email}) expired after idle confirmation timeout`);
            await this.destroySession(sid, 'inactivity');
          }
        } else {
          const idleElapsed = now - session.lastActivityAt;
          if (idleElapsed >= idleMs) {
            logger.info(`Session ${sid} (user ${session.email}) entered idle prompt state`);
            await this.markSessionIdlePrompt(sid);
          }
        }
      }
    } catch (err) {
      logger.warn('Error during session inactivity sweep:', err);
    } finally {
      this.isSweeping = false;
    }
  }
}

export const sessionService = new SessionService();
