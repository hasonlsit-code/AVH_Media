import { dbAll } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import {
  getOnlineUserIds,
  registerOnlineUser,
  subscribeRealtime,
} from "@/server/realtime";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Lấy danh sách admin IDs để lọc ẩn trạng thái hoạt động của Admin đối với user thường
  const adminRows =
    user.role === "admin"
      ? []
      : await dbAll<{ id: string }>("SELECT id FROM users WHERE role = 'admin'");
  const hiddenAdminIds = new Set(adminRows.map((a) => a.id));

  const filterPresence = (ids: string[]) =>
    user.role === "admin" ? ids : ids.filter((id) => !hiddenAdminIds.has(id));

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      const unregisterOnline = registerOnlineUser(user.id);
      send({
        type: "presence_updated",
        payload: {
          onlineUserIds: filterPresence(Array.from(getOnlineUserIds())),
        },
        timestamp: new Date().toISOString(),
      });

      const unsubscribe = subscribeRealtime((event) => {
        if (
          event.type === "presence_updated" &&
          event.payload &&
          typeof event.payload === "object" &&
          "onlineUserIds" in event.payload
        ) {
          const rawIds = (event.payload as { onlineUserIds: string[] })
            .onlineUserIds;
          send({
            ...event,
            payload: { onlineUserIds: filterPresence(rawIds) },
          });
          return;
        }
        send(event);
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 25000);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        unregisterOnline();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
