import { createServer } from "node:http";
import { Server } from "socket.io";
import { expect, it, vi } from "vitest";
import { createRealtimeSync } from "../src/realtime-sync.js";

it("rejoins rooms and reloads HTTP state after reconnect", async () => {
  let available = 5, observed = 0;
  const http = createServer((_req, res) => res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ available })));
  const io = new Server(http);
  io.on("connection", (socket) => socket.on("join:event", (_value, ack) => ack({ ok: true })));
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const address = http.address(); if (!address || typeof address === "string") throw new Error("No address");
  const resync = vi.fn(async () => { observed = (await (await fetch(`http://127.0.0.1:${address.port}/state`)).json() as { available: number }).available; }), onError = vi.fn();
  const socket = createRealtimeSync({ url: `http://127.0.0.1:${address.port}`, token: "token", eventId: "event", resync, onError });
  try {
    await vi.waitFor(() => expect(resync).toHaveBeenCalledTimes(1), { timeout: 15000 });
    await vi.waitFor(() => expect(observed).toBe(5), { timeout: 15000 });
    available = 3;
    socket.disconnect(); socket.connect();
    await vi.waitFor(() => expect(resync).toHaveBeenCalledTimes(2), { timeout: 15000 });
    await vi.waitFor(() => expect(observed).toBe(3), { timeout: 15000 });
    expect(onError).not.toHaveBeenCalled();
  } finally { socket.disconnect(); await new Promise<void>((resolve) => io.close(() => resolve())); }
}, 30000);
