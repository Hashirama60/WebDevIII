const jwt = require('jsonwebtoken');
const appEvents = require('../events/appEvents');
const { extractTokenFromHeaders } = require('../middleware/authMiddleware');

let eventBridgeRegistered = false;

/**
 * Extracts a JWT from Socket.IO handshake auth or HTTP headers/cookies.
 */
function extractSocketToken(socket) {
  if (socket.handshake.auth && typeof socket.handshake.auth.token === 'string') {
    const raw = socket.handshake.auth.token.trim();
    if (raw) return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw;
  }
  return extractTokenFromHeaders(socket.handshake.headers);
}

/**
 * Attaches authentication, room management, and real-time chat handlers to Socket.IO.
 */
function initChatSocket(io) {
  io.use((socket, next) => {
    const token = extractSocketToken(socket);
    const requireAuth = process.env.SOCKET_AUTH_REQUIRED === 'true';

    if (!token) {
      if (requireAuth) {
        return next(new Error('Authentication error: No token provided'));
      }
      return next();
    }

    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      return next();
    } catch {
      if (requireAuth) {
        return next(new Error('Authentication error: Invalid token'));
      }
      return next();
    }
  });

  if (!eventBridgeRegistered) {
    eventBridgeRegistered = true;

    const forwardNoteEvent = (type) => (payload) => {
      if (payload && payload.owner) {
        io.to(`user:${payload.owner}`).emit('note:event', {
          type,
          ...payload,
          timestamp: new Date().toISOString(),
        });
      }
    };

    appEvents.on('note:created', forwardNoteEvent('note:created'));
    appEvents.on('note:updated', forwardNoteEvent('note:updated'));
    appEvents.on('note:deleted', forwardNoteEvent('note:deleted'));
  }

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    if (socket.user && socket.user.id) {
      socket.join(`user:${socket.user.id}`);
    }

    const handleJoinRoom = (payload) => {
      const room =
        typeof payload === 'string'
          ? payload.trim() || 'general'
          : (payload?.room || 'general').trim();
      const username = socket.user?.username || payload?.username;

      socket.join(room);
      appEvents.emit('chat:joined', {
        socketId: socket.id,
        username,
        room,
      });

      const displayName = username || socket.id;
      socket.to(room).emit('systemMessage', {
        room,
        message: `${displayName} joined room ${room}`,
        timestamp: new Date().toISOString(),
      });
    };

    const handleChatMessage = (payload) => {
      const room = (typeof payload === 'object' && payload?.room ? payload.room : 'general').trim();
      const rawMessage = typeof payload === 'string' ? payload : payload?.message;
      const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';

      if (!message) return;

      const sender =
        socket.user?.username ||
        (typeof payload === 'object' && payload?.username ? String(payload.username).trim() : '') ||
        socket.id;

      appEvents.emit('chat:message', { room, sender, message });

      io.to(room).emit('chatMessage', {
        room,
        sender,
        message,
        socketId: socket.id,
        timestamp: new Date().toISOString(),
      });
    };

    socket.on('joinRoom', handleJoinRoom);
    socket.on('join_room', handleJoinRoom);
    socket.on('chatMessage', handleChatMessage);
    socket.on('message', handleChatMessage);

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
    });
  });
}

module.exports = initChatSocket;
