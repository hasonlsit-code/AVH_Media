import { EventEmitter } from "node:events";

export interface RealtimeEvent {
  type:
    | "posts_updated"
    | "message_created"
    | "room_read"
    | "wishes_updated"
    | "notifications_updated"
    | "users_updated"
    | "channels_updated"
    | "presence_updated"
    | "music_updated"
    | "support_updated";
  payload?: unknown;
  timestamp: string;
}

declare global {
  var __avmEmitter: EventEmitter | undefined;
  var __avmOnlineCounts: Map<string, number> | undefined;
}

function getEmitter(): EventEmitter {
  if (!globalThis.__avmEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalThis.__avmEmitter = emitter;
  }
  return globalThis.__avmEmitter;
}

function getOnlineMap(): Map<string, number> {
  if (!globalThis.__avmOnlineCounts) {
    globalThis.__avmOnlineCounts = new Map<string, number>();
  }
  return globalThis.__avmOnlineCounts;
}

export function getOnlineUserIds(): Set<string> {
  const map = getOnlineMap();
  const ids = new Set<string>();
  for (const [uid, count] of map.entries()) {
    if (count > 0) ids.add(uid);
  }
  return ids;
}

export function registerOnlineUser(userId: string): () => void {
  const map = getOnlineMap();
  map.set(userId, (map.get(userId) || 0) + 1);
  broadcastRealtime("presence_updated", {
    onlineUserIds: Array.from(getOnlineUserIds()),
  });

  return () => {
    const cur = map.get(userId) || 0;
    if (cur <= 1) {
      map.delete(userId);
    } else {
      map.set(userId, cur - 1);
    }
    broadcastRealtime("presence_updated", {
      onlineUserIds: Array.from(getOnlineUserIds()),
    });
  };
}

export function broadcastRealtime(
  type: RealtimeEvent["type"],
  payload?: unknown
) {
  const evt: RealtimeEvent = {
    type,
    payload,
    timestamp: new Date().toISOString(),
  };
  getEmitter().emit("event", evt);
}

export function subscribeRealtime(
  listener: (event: RealtimeEvent) => void
): () => void {
  const emitter = getEmitter();
  emitter.on("event", listener);
  return () => {
    emitter.off("event", listener);
  };
}
