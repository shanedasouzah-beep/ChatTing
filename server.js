const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = path.join(__dirname, "data.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const DEFAULT_DATA = {
  rooms: {
    general: [
      {
        id: "msg-welcome-1",
        author: "System",
        text: "Welcome to ChatTing Online! Messages sync in real time across connected users.",
        timestamp: Date.now() - 120000,
        reactions: { "👋": 1 },
      },
    ],
    random: [],
    "dev-notes": [],
    "design-critique": [
      {
        id: "msg-design-1",
        author: "System",
        text: "Drop UI ideas and feedback here!",
        timestamp: Date.now() - 90000,
        reactions: {},
      },
    ],
    "vip-lounge": [
      {
        id: "msg-vip-1",
        author: "System",
        text: "You unlocked the private VIP lounge!",
        timestamp: Date.now() - 45000,
        reactions: { "🔒": 1 },
      },
    ],
  },
  roomMeta: {
    general: { isPrivate: false, passwordHash: "", description: "Main public chatroom", defaultJoined: true },
    random: { isPrivate: false, passwordHash: "", description: "Off-topic & casual chat", defaultJoined: true },
    "dev-notes": { isPrivate: false, passwordHash: "", description: "Snippets and debugging notes", defaultJoined: true },
    "design-critique": { isPrivate: false, passwordHash: "", description: "UI/UX feedback and mockups", defaultJoined: false },
    "vip-lounge": { isPrivate: true, passwordHash: hashPassword("secret"), description: "Password-locked room (demo password: secret)", defaultJoined: false },
  },
  reports: [],
};

function hashPassword(pw) {
  return pw ? crypto.createHash("sha256").update(pw).digest("hex") : "";
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const initial = structuredClone(DEFAULT_DATA);
      saveData(initial);
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return {
      rooms: parsed.rooms || structuredClone(DEFAULT_DATA.rooms),
      roomMeta: parsed.roomMeta || structuredClone(DEFAULT_DATA.roomMeta),
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

const db = loadData();
const OWNER_PASSCODE_HASH = hashPassword("GoobyShane");
const sseClients = new Map(); // res -> { clientId, username }
const kickedClientIds = new Set();

function getActiveUsers() {
  const byId = new Map();
  for (const client of sseClients.values()) {
    if (client.clientId) {
      byId.set(client.clientId, {
        clientId: client.clientId,
        username: client.username || "Anonymous",
      });
    }
  }
  return Array.from(byId.values());
}

function getPublicRoomList() {
  return Object.keys(db.rooms).map((name) => {
    const meta = db.roomMeta[name] || {};
    return {
      name,
      isPrivate: Boolean(meta.isPrivate),
      description: meta.description || "",
      defaultJoined: Boolean(meta.defaultJoined),
      messageCount: (db.rooms[name] || []).length,
    };
  });
}

function broadcast(event, payload) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients.keys()) {
    res.write(frame);
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 3 * 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === "/" ? "/index.html" : reqPath;
  const fullPath = path.join(__dirname, path.normalize(safePath));
  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  // SSE stream
  if (req.method === "GET" && pathname === "/events") {
    const clientId = String(url.searchParams.get("clientId") || `anon-${Date.now()}`).slice(0, 64);
    const username = String(url.searchParams.get("username") || "Anonymous").trim().slice(0, 32) || "Anonymous";

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    if (kickedClientIds.has(clientId)) {
      res.write(`event: kicked\ndata: ${JSON.stringify({ reason: "You have been kicked by the owner." })}\n\n`);
      res.end();
      return;
    }

    sseClients.set(res, { clientId, username });
    const users = getActiveUsers();
    res.write(`event: connected\ndata: ${JSON.stringify({ onlineCount: users.length, users })}\n\n`);
    broadcast("presence", { onlineCount: users.length, users });

    const keepAlive = setInterval(() => {
      res.write(": ping\n\n");
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
      const remaining = getActiveUsers();
      broadcast("presence", { onlineCount: remaining.length, users: remaining });
    });
    return;
  }

  // API Routes
  try {
    if (req.method === "GET" && pathname === "/api/rooms") {
      const users = getActiveUsers();
      sendJson(res, 200, { rooms: getPublicRoomList(), onlineCount: users.length, users });
      return;
    }

    if (req.method === "POST" && pathname === "/api/presence") {
      const { clientId, username } = await readBody(req);
      const cleanName = String(username || "Anonymous").trim().slice(0, 32) || "Anonymous";
      for (const client of sseClients.values()) {
        if (client.clientId === clientId) {
          client.username = cleanName;
        }
      }
      const users = getActiveUsers();
      broadcast("presence", { onlineCount: users.length, users });
      sendJson(res, 200, { ok: true, users });
      return;
    }

    if (req.method === "POST" && pathname === "/api/reports") {
      const {
        reporter = "Anonymous",
        reportedAuthor = "Unknown",
        room = "general",
        messageId = "",
        messageText = "",
        reason = "Other",
        details = "",
      } = await readBody(req);

      const report = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        reporter: String(reporter).trim().slice(0, 32) || "Anonymous",
        reportedAuthor: String(reportedAuthor).trim().slice(0, 32) || "Unknown",
        room: String(room).trim(),
        messageId: String(messageId),
        messageText: String(messageText).slice(0, 500),
        reason: String(reason).trim().slice(0, 64) || "Other",
        details: String(details).trim().slice(0, 500),
        timestamp: Date.now(),
      };
      db.reports.unshift(report);
      saveData(db);
      broadcast("report_created", { report });
      return sendJson(res, 201, { ok: true, report });
    }

    if (req.method === "POST" && pathname === "/api/owner/verify") {
      const { passcode = "" } = await readBody(req);
      if (hashPassword(String(passcode)) !== OWNER_PASSCODE_HASH) {
        return sendJson(res, 403, { error: "Incorrect owner passcode." });
      }
      return sendJson(res, 200, {
        ok: true,
        users: getActiveUsers(),
        reports: db.reports,
        logs: db.rooms,
      });
    }

    if (req.method === "POST" && pathname === "/api/owner/logs") {
      const { passcode = "" } = await readBody(req);
      if (hashPassword(String(passcode)) !== OWNER_PASSCODE_HASH) {
        return sendJson(res, 403, { error: "Incorrect owner passcode." });
      }
      return sendJson(res, 200, {
        ok: true,
        reports: db.reports,
        logs: db.rooms,
      });
    }

    if (req.method === "POST" && pathname === "/api/owner/reports/dismiss") {
      const { passcode = "", reportId = "" } = await readBody(req);
      if (hashPassword(String(passcode)) !== OWNER_PASSCODE_HASH) {
        return sendJson(res, 403, { error: "Incorrect owner passcode." });
      }
      db.reports = reportId ? db.reports.filter((r) => r.id !== reportId) : [];
      saveData(db);
      return sendJson(res, 200, { ok: true, reports: db.reports });
    }

    if (req.method === "POST" && pathname === "/api/owner/kick") {
      const { passcode = "", targetClientId = "" } = await readBody(req);
      if (hashPassword(String(passcode)) !== OWNER_PASSCODE_HASH) {
        return sendJson(res, 403, { error: "Incorrect owner passcode." });
      }
      if (!targetClientId) {
        return sendJson(res, 400, { error: "Missing target user." });
      }

      kickedClientIds.add(targetClientId);
      let kickedCount = 0;
      for (const [clientRes, info] of Array.from(sseClients.entries())) {
        if (info.clientId === targetClientId) {
          clientRes.write(`event: kicked\ndata: ${JSON.stringify({ reason: "You have been kicked off the site by the owner." })}\n\n`);
          clientRes.end();
          sseClients.delete(clientRes);
          kickedCount++;
        }
      }

      const users = getActiveUsers();
      broadcast("presence", { onlineCount: users.length, users });
      return sendJson(res, 200, { ok: true, kickedCount, users });
    }

    if (req.method === "POST" && pathname === "/api/rooms") {
      const { name, description = "", isPrivate = false, password = "" } = await readBody(req);
      const slug = String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_ ]/g, "")
        .replace(/\s+/g, "-");

      if (!slug) return sendJson(res, 400, { error: "Please enter a valid room name." });
      if (db.rooms[slug]) return sendJson(res, 409, { error: `Room "${slug}" already exists.` });
      if (isPrivate && !String(password).trim()) {
        return sendJson(res, 400, { error: "Password is required for a private room." });
      }

      db.rooms[slug] = [];
      db.roomMeta[slug] = {
        isPrivate: Boolean(isPrivate),
        passwordHash: isPrivate ? hashPassword(String(password)) : "",
        description: String(description).trim(),
        defaultJoined: false,
      };
      saveData(db);
      broadcast("rooms_updated", { rooms: getPublicRoomList() });
      sendJson(res, 201, { room: slug });
      return;
    }

    const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)(?:\/(join|messages|clear))?(?:\/([^/]+)\/react)?$/);
    if (roomMatch) {
      const roomName = decodeURIComponent(roomMatch[1]);
      const action = roomMatch[2];
      const msgId = roomMatch[3] ? decodeURIComponent(roomMatch[3]) : null;

      if (!db.rooms[roomName]) {
        return sendJson(res, 404, { error: "Room not found." });
      }
      const meta = db.roomMeta[roomName] || {};

      // GET /api/rooms/:name/messages
      if (req.method === "GET" && action === "messages") {
        const providedPw = req.headers["x-room-password"] || "";
        if (meta.isPrivate && hashPassword(String(providedPw)) !== meta.passwordHash) {
          return sendJson(res, 403, { error: "Room is password-locked." });
        }
        return sendJson(res, 200, { messages: db.rooms[roomName] });
      }

      // POST /api/rooms/:name/join
      if (req.method === "POST" && action === "join") {
        const { password = "" } = await readBody(req);
        if (meta.isPrivate && hashPassword(String(password)) !== meta.passwordHash) {
          return sendJson(res, 403, { error: "Incorrect password." });
        }
        return sendJson(res, 200, { ok: true, messages: db.rooms[roomName] });
      }

      // POST /api/rooms/:name/messages
      if (req.method === "POST" && action === "messages") {
        const { author, authorAvatar = null, text = "", replyTo = null, attachment = null } = await readBody(req);
        const cleanAuthor = String(author || "Anonymous").trim().slice(0, 32) || "Anonymous";
        const cleanText = String(text).trim();
        if (!cleanText && !attachment) {
          return sendJson(res, 400, { error: "Message cannot be empty." });
        }

        let safeAvatar = null;
        if (authorAvatar && typeof authorAvatar === "object") {
          if (authorAvatar.type === "emoji" && typeof authorAvatar.value === "string") {
            safeAvatar = {
              type: "emoji",
              value: authorAvatar.value.slice(0, 8),
              bg: typeof authorAvatar.bg === "string" ? authorAvatar.bg.slice(0, 32) : "#3b82f6",
            };
          } else if (
            authorAvatar.type === "image" &&
            typeof authorAvatar.dataUrl === "string" &&
            authorAvatar.dataUrl.startsWith("data:image/") &&
            authorAvatar.dataUrl.length <= 200000
          ) {
            safeAvatar = { type: "image", dataUrl: authorAvatar.dataUrl };
          }
        }

        const msg = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          author: cleanAuthor,
          authorAvatar: safeAvatar,
          text: cleanText,
          timestamp: Date.now(),
          reactions: {},
          replyTo,
          attachment,
        };
        db.rooms[roomName].push(msg);
        saveData(db);
        broadcast("message_created", { room: roomName, message: msg, rooms: getPublicRoomList() });
        return sendJson(res, 201, { message: msg });
      }

      // POST /api/rooms/:name/clear
      if (req.method === "POST" && action === "clear") {
        db.rooms[roomName] = [];
        saveData(db);
        broadcast("room_cleared", { room: roomName, rooms: getPublicRoomList() });
        return sendJson(res, 200, { ok: true });
      }
    }

    // DELETE /api/rooms/:name/messages/:id
    const deleteMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/messages\/([^/]+)$/);
    if (req.method === "DELETE" && deleteMatch) {
      const roomName = decodeURIComponent(deleteMatch[1]);
      const msgId = decodeURIComponent(deleteMatch[2]);
      if (!db.rooms[roomName]) return sendJson(res, 404, { error: "Room not found." });

      db.rooms[roomName] = db.rooms[roomName].filter((m) => m.id !== msgId);
      saveData(db);
      broadcast("message_deleted", { room: roomName, msgId, rooms: getPublicRoomList() });
      return sendJson(res, 200, { ok: true });
    }

    // POST /api/rooms/:name/messages/:id/react
    const reactMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/messages\/([^/]+)\/react$/);
    if (req.method === "POST" && reactMatch) {
      const roomName = decodeURIComponent(reactMatch[1]);
      const msgId = decodeURIComponent(reactMatch[2]);
      const { emoji = "👍" } = await readBody(req);
      const msg = (db.rooms[roomName] || []).find((m) => m.id === msgId);
      if (!msg) return sendJson(res, 404, { error: "Message not found." });

      msg.reactions = msg.reactions || {};
      msg.reactions[emoji] = (msg.reactions[emoji] || 0) + 1;
      saveData(db);
      broadcast("message_updated", { room: roomName, message: msg });
      return sendJson(res, 200, { message: msg });
    }
  } catch (err) {
    return sendJson(res, 400, { error: err.message || "Bad request" });
  }

  // Static files
  if (req.method === "GET") {
    serveStatic(pathname, res);
    return;
  }

  res.writeHead(405);
  res.end("Method Not Allowed");
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`ChatTing online server running at http://localhost:${PORT}`);
  });
}

module.exports = { server };
