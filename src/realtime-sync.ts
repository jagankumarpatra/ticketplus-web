import { io, type Socket } from "socket.io-client";

/** Rejoins desired rooms and reloads HTTP state on initial connection and every reconnect. */
export function createRealtimeSync(options: {
  url: string; token: string; eventId?: string; roomCode?: string;
  resync: () => Promise<void>; onError: (error: unknown) => void;
}): Socket {
  const socket = io(options.url, { auth: { token: options.token }, autoConnect: false });
  socket.on("connect", () => {
    void (async () => {
      if (options.eventId) {
        const result = await socket.timeout(5000).emitWithAck("join:event", { eventId: options.eventId });
        if (!result?.ok) throw new Error("Could not join event room");
      }
      if (options.roomCode) {
        const result = await socket.timeout(5000).emitWithAck("join:split", { roomCode: options.roomCode });
        if (!result?.ok) throw new Error("Could not join split room");
      }
      await options.resync();
    })().catch(options.onError);
  });
  socket.on("connect_error", options.onError);
  socket.connect();
  return socket;
}
