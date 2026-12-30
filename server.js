import express from "express";
import http from "node:http";
import { ExpressPeerServer } from "peer";
import { WebSocketServer } from "ws";
const app = express(),
  server = http.createServer(app);
const signal = new WebSocketServer({ noServer: true }),
  relay = new WebSocketServer({ noServer: true, maxPayload: 65536 });
const waiting = new Map();
app.use(
  "/signal",
  ExpressPeerServer(server, { path: "/", createWebSocketServer: () => signal }),
);
server.on("upgrade", (req, socket, head) => {
  const path = req.url.split("?")[0];
  let service =
    path === "/signal/peerjs"
      ? signal
      : /^\/relay\/[a-zA-Z0-9-]{22,80}$/.test(path)
        ? relay
        : null;
  if (!service) return socket.destroy();
  service.handleUpgrade(req, socket, head, (ws) =>
    service.emit("connection", ws, req),
  );
});
relay.on("connection", (ws, req) => {
  const key = req.url;
  ws.on("error", () => ws.terminate());
  let mate = waiting.get(key);
  if (!mate) {
    waiting.set(key, ws);
    let timer = setTimeout(() => ws.close(), 15000);
    ws.once("close", () => {
      clearTimeout(timer);
      if (waiting.get(key) === ws) waiting.delete(key);
    });
    ws.start = () => clearTimeout(timer);
    return;
  }
  waiting.delete(key);
  mate.start();
  function pair(a, b) {
    a.on("message", (data) => {
      if (b.readyState === 1 && b.bufferedAmount < 256000)
        b.send(data, { binary: false });
    });
    a.on("close", () => b.close());
    a.send("paired");
  }
  pair(ws, mate);
  pair(mate, ws);
});
app.get("/", (req, res) => res.redirect("/Tacticals.html?local=1"));
app.use("/scenes", express.static("docs/scenes"));
app.use("/assets", express.static("docs/assets"));
app.use("/surfaces", express.static("docs/surfaces"));
app.use(express.static("dist"));
server.listen(Number(process.env.PORT || 8090), () =>
  console.log("Tacticals • http://localhost:" + (process.env.PORT || 8090)),
);
