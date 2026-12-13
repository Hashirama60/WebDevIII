const EventEmitter = require('events');

/**
 * Central application EventEmitter for decoupled domain logging,
 * security auditing, and real-time notification bridging.
 */
class AppEventEmitter extends EventEmitter {}

const appEvents = new AppEventEmitter();

appEvents.on('user:registered', ({ id, username, role }) => {
  console.log(`[event] user:registered -> ${username} (${id}) [role=${role}]`);
});

appEvents.on('user:loggedIn', ({ id, username }) => {
  console.log(`[event] user:loggedIn -> ${username} (${id})`);
});

appEvents.on('auth:unauthorized', ({ reason, path, method }) => {
  console.warn(`[event] auth:unauthorized -> ${method} ${path} (${reason})`);
});

appEvents.on('note:created', ({ noteId, owner, title }) => {
  console.log(`[event] note:created -> "${title}" (${noteId}) by ${owner}`);
});

appEvents.on('note:updated', ({ noteId, actor }) => {
  console.log(`[event] note:updated -> ${noteId} by ${actor}`);
});

appEvents.on('note:deleted', ({ noteId, actor }) => {
  console.log(`[event] note:deleted -> ${noteId} by ${actor}`);
});

appEvents.on('chat:joined', ({ socketId, username, room }) => {
  console.log(`${username || socketId} joined room ${room}`);
});

appEvents.on('chat:message', ({ room, sender, message }) => {
  console.log(`[${room}] ${sender}: ${message}`);
});

module.exports = appEvents;
