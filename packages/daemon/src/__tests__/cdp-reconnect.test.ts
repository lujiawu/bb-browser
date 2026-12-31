/**
 * CdpConnection auto-reconnect tests — fake CDP WebSocket server, no Chrome.
 *
 * Verifies that an unexpected browser-level WebSocket closure reconnects with
 * bounded backoff and re-attaches existing page targets, while an intentional
 * disconnect() stops reconnecting.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import { CdpConnection } from "../cdp-connection.js";
import { TabStateManager } from "../tab-state.js";

// Local ws.d.ts only declares the client class; load WebSocketServer via CJS require.
const require = createRequire(import.meta.url);
interface FakeSocket {
  close(code?: number, reason?: string): void;
  send(data: string): void;
  on(event: string, listener: (raw: unknown) => void): void;
}
interface FakeWss {
  on(event: "connection", listener: (ws: FakeSocket) => void): void;
  close(cb: () => void): void;
}
const { WebSocketServer } = require("ws") as {
  WebSocketServer: new (options: { server: Server; path: string }) => FakeWss;
};

const PAGE_TARGET = {
  targetId: "FAKEPAGE000000000000000000000001",
  type: "page",
  title: "Fake",
  url: "about:blank",
};

async function waitFor(
  predicate: () => boolean,
  timeoutMs: number,
  label: string,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

describe("CdpConnection WebSocket auto-reconnect", () => {
  it("reconnects after unexpected close and re-attaches page targets", { timeout: 15000 }, async () => {
    let httpServer: Server | null = null;
    let wss: FakeWss | null = null;
    let connections = 0;
    let activeClient: FakeSocket | null = null;

    httpServer = createServer((req, res) => {
      if (req.url === "/json/version") {
        const port = (httpServer!.address() as { port: number }).port;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          Browser: "FakeChrome/0.0",
          webSocketDebuggerUrl: `ws://127.0.0.1:${port}/devtools/browser/fake`,
        }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) => httpServer!.listen(0, "127.0.0.1", resolve));
    const port = (httpServer.address() as { port: number }).port;
    wss = new WebSocketServer({ server: httpServer, path: "/devtools/browser/fake" });
    wss.on("connection", (ws) => {
      connections++;
      activeClient = ws;
      ws.on("message", (raw: unknown) => {
        const msg = JSON.parse(raw!.toString()) as Record<string, unknown>;
        if (typeof msg.id !== "number") return;
        if (msg.method === "Target.getTargets") {
          ws.send(JSON.stringify({ id: msg.id, result: { targetInfos: [PAGE_TARGET] } }));
        } else if (msg.method === "Target.attachToTarget") {
          ws.send(JSON.stringify({ id: msg.id, result: { sessionId: "sess-1" } }));
          ws.send(JSON.stringify({
            method: "Target.attachedToTarget",
            params: { sessionId: "sess-1", targetInfo: PAGE_TARGET },
          }));
        } else if (typeof msg.sessionId === "string") {
          ws.send(JSON.stringify({ id: msg.id, sessionId: msg.sessionId, result: {} }));
        } else {
          ws.send(JSON.stringify({ id: msg.id, result: {} }));
        }
      });
    });

    const tabManager = new TabStateManager();
    const cdp = new CdpConnection("127.0.0.1", port, tabManager);
    try {
      await cdp.connect();
      assert.equal(cdp.connected, true);
      assert.equal(connections, 1);
      assert.equal(tabManager.tabCount, 1);
      assert.equal(cdp.hasSession(PAGE_TARGET.targetId), true);

      // Simulate a transient CDP WebSocket drop from the Chrome side only.
      activeClient!.close(1011, "transient");
      await waitFor(() => !cdp.connected, 2000, "disconnect");
      await waitFor(() => cdp.connected && connections >= 2, 6000, "auto-reconnect");
      assert.equal(connections, 2);
      assert.equal(tabManager.tabCount, 1);
      assert.equal(cdp.hasSession(PAGE_TARGET.targetId), true, "page target should re-attach");

      // Intentional shutdown must not schedule further reconnect attempts.
      cdp.disconnect();
      assert.equal(cdp.connected, false);
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal(connections, 2, "disconnect should stop reconnect attempts");
    } finally {
      cdp.disconnect();
      await new Promise<void>((resolve) => wss!.close(() => resolve()));
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
    }
  });
});
