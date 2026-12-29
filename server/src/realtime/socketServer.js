const { Server } = require('socket.io');
const env = require('../config/env');
const { resolveContextFromToken } = require('../integration/auth.adapter');
const { isTenantActive } = require('../integration/tenant.adapter');

let ioInstance = null;
// Map<tenantId, Map<userId, number>>
const onlineUsersByTenant = new Map();

function parseCookieHeader(cookieHeader, cookieName) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === cookieName) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function getOnlineUserIds(tenantId) {
  const tenantMap = onlineUsersByTenant.get(String(tenantId));
  if (!tenantMap) return [];
  return [...tenantMap.keys()];
}

function incrementOnline(tenantId, userId) {
  const tid = String(tenantId);
  const uid = String(userId);
  if (!onlineUsersByTenant.has(tid)) {
    onlineUsersByTenant.set(tid, new Map());
  }
  const map = onlineUsersByTenant.get(tid);
  map.set(uid, (map.get(uid) || 0) + 1);
}

function decrementOnline(tenantId, userId) {
  const tid = String(tenantId);
  const uid = String(userId);
  const map = onlineUsersByTenant.get(tid);
  if (!map) return;
  const next = (map.get(uid) || 0) - 1;
  if (next <= 0) {
    map.delete(uid);
  } else {
    map.set(uid, next);
  }
  if (map.size === 0) {
    onlineUsersByTenant.delete(tid);
  }
}

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigin,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookieToken = parseCookieHeader(socket.handshake.headers?.cookie, env.cookieName);
      const authToken = socket.handshake.auth?.token;
      const headerAuth = socket.handshake.headers?.authorization;
      const bearerToken =
        typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')
          ? headerAuth.slice(7).trim()
          : null;

      const token = cookieToken || authToken || bearerToken;
      if (!token) {
        return next(new Error('UNAUTHENTICATED'));
      }

      const ctx = await resolveContextFromToken(token);
      if (!ctx) {
        return next(new Error('INVALID_SESSION'));
      }

      const active = await isTenantActive(ctx.tenantId);
      if (!active) {
        return next(new Error('TENANT_SUSPENDED'));
      }

      socket.data.user = ctx;
      return next();
    } catch {
      return next(new Error('INVALID_SESSION'));
    }
  });

  io.on('connection', (socket) => {
    const { tenantId, userId, name } = socket.data.user;
    const room = `tenant:${tenantId}`;

    // Join ONLY the verified tenant room; ignore any client-supplied tenant/room
    socket.join(room);
    incrementOnline(tenantId, userId);

    io.to(room).emit('presence:update', {
      onlineUserIds: getOnlineUserIds(tenantId),
      userId,
      name,
      status: 'online',
    });

    socket.on('disconnect', () => {
      decrementOnline(tenantId, userId);
      io.to(room).emit('presence:update', {
        onlineUserIds: getOnlineUserIds(tenantId),
        userId,
        name,
        status: 'offline',
      });
    });
  });

  ioInstance = io;
  return io;
}

function getIO() {
  return ioInstance;
}

function emitTenantEvent(tenantId, event, payload) {
  if (!ioInstance || !tenantId) return;
  ioInstance.to(`tenant:${String(tenantId)}`).emit(event, {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  initSocketServer,
  getIO,
  emitTenantEvent,
  getOnlineUserIds,
};
