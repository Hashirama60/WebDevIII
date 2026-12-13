const assert = require('assert');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const { app, server, io, startServer } = require('../server');
const User = require('../models/User');
const Note = require('../models/Note');
const appEvents = require('../events/appEvents');

function connectSocketRaw(port, token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`);
    const messages = [];
    let connected = false;

    ws.addEventListener('message', (event) => {
      const data = String(event.data);
      if (data.startsWith('0')) {
        const authPayload = token ? JSON.stringify({ token }) : '';
        ws.send(`40${authPayload}`);
      } else if (data.startsWith('40')) {
        connected = true;
        resolve({ ws, messages });
      } else if (data === '2') {
        ws.send('3');
      } else if (data.startsWith('42')) {
        const parsed = JSON.parse(data.slice(2));
        messages.push({ event: parsed[0], payload: parsed[1] });
      }
    });

    ws.addEventListener('error', (err) => {
      if (!connected) reject(err);
    });
  });
}

async function waitForMessage(messages, predicate, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = messages.find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error('Timed out waiting for Socket.IO message');
}

async function runTests() {
  process.env.PORT = process.env.TEST_PORT || '5055';
  const testDbUri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/secure_connect_test';
  process.env.MONGO_URI = testDbUri;

  const eventsSeen = [];
  const track = (name) => () => eventsSeen.push(name);
  appEvents.on('user:registered', track('user:registered'));
  appEvents.on('user:loggedIn', track('user:loggedIn'));
  appEvents.on('note:created', track('note:created'));
  appEvents.on('note:updated', track('note:updated'));
  appEvents.on('note:deleted', track('note:deleted'));
  appEvents.on('chat:joined', track('chat:joined'));
  appEvents.on('chat:message', track('chat:message'));

  await startServer();
  const baseUrl = `http://127.0.0.1:${process.env.PORT}`;

  try {
    await User.deleteMany({});
    await Note.deleteMany({});

    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);

    // 2. Unauthenticated notes request -> 403 {"message":"No token provided"}
    const unauthNotes = await fetch(`${baseUrl}/api/notes`);
    assert.strictEqual(unauthNotes.status, 403);
    const unauthBody = await unauthNotes.json();
    assert.strictEqual(unauthBody.message, 'No token provided');

    // 3. Signup user (victor)
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'victor',
        email: 'victor@example.com',
        password: '123456',
      }),
    });
    assert.strictEqual(signupRes.status, 201);
    const signupBody = await signupRes.json();
    assert.strictEqual(signupBody.message, 'User registered');
    assert.ok(signupBody.id);
    assert.strictEqual(signupBody.username, 'victor');
    assert.strictEqual(signupBody.email, 'victor@example.com');

    // 4. Login user & verify Cookie + Bearer token
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'victor@example.com', password: '123456' }),
    });
    assert.strictEqual(loginRes.status, 200);
    const setCookieHeader = loginRes.headers.get('set-cookie');
    assert.ok(setCookieHeader && setCookieHeader.includes('token='), 'Should set token cookie');
    const cookiePair = setCookieHeader.split(';')[0];
    const loginBody = await loginRes.json();
    assert.ok(loginBody.token);
    const victorToken = loginBody.token;

    // 5. Create notes using Cookie auth (matching Postman Fig 2)
    const note1Res = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
      body: JSON.stringify({
        title: 'My First Note',
        content: 'This is my first note of web dev -III',
      }),
    });
    assert.strictEqual(note1Res.status, 201);
    const note1 = await note1Res.json();
    assert.strictEqual(note1.title, 'My First Note');
    assert.strictEqual(note1.owner, signupBody.id);

    const note2Res = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${victorToken}` },
      body: JSON.stringify({
        title: 'My Second Note',
        content: 'This is my second note of web dev -III',
      }),
    });
    assert.strictEqual(note2Res.status, 201);

    // 6. List notes
    const listRes = await fetch(`${baseUrl}/api/notes`, {
      headers: { Cookie: cookiePair },
    });
    assert.strictEqual(listRes.status, 200);
    const notesList = await listRes.json();
    assert.strictEqual(notesList.length, 2);

    // 7. Update & Delete note
    const updateRes = await fetch(`${baseUrl}/api/notes/${note1._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${victorToken}` },
      body: JSON.stringify({ title: 'Updated Note' }),
    });
    assert.strictEqual(updateRes.status, 200);
    const updatedNote = await updateRes.json();
    assert.strictEqual(updatedNote.title, 'Updated Note');

    // 8. Second user cannot access victor's note or admin routes (RBAC + Ownership)
    await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'rohan', email: 'rohan@example.com', password: 'secret' }),
    });
    const rohanLogin = await (
      await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'rohan@example.com', password: 'secret' }),
      })
    ).json();

    const forbiddenNoteRes = await fetch(`${baseUrl}/api/notes/${note1._id}`, {
      headers: { Authorization: `Bearer ${rohanLogin.token}` },
    });
    assert.strictEqual(forbiddenNoteRes.status, 403);

    const forbiddenAdminRes = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${victorToken}` },
    });
    assert.strictEqual(forbiddenAdminRes.status, 403);

    // 9. Admin user can access admin routes
    await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        email: 'admin@example.com',
        password: 'adminpassword',
        adminSecret: process.env.ADMIN_SECRET,
      }),
    });
    const adminLogin = await (
      await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@example.com', password: 'adminpassword' }),
      })
    ).json();
    assert.strictEqual(adminLogin.user.role, 'admin');

    const adminUsersRes = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${adminLogin.token}` },
    });
    assert.strictEqual(adminUsersRes.status, 200);
    const adminUsers = await adminUsersRes.json();
    assert.strictEqual(adminUsers.length, 3);
    assert.strictEqual(adminUsers[0].password, undefined, 'Password must never be returned');

    // 10. Delete note
    const deleteRes = await fetch(`${baseUrl}/api/notes/${note1._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${victorToken}` },
    });
    assert.strictEqual(deleteRes.status, 200);

    // 11. Socket.IO Real-Time Chat verification
    const clientA = await connectSocketRaw(process.env.PORT, victorToken);
    const clientB = await connectSocketRaw(process.env.PORT, rohanLogin.token);

    clientA.ws.send(`42${JSON.stringify(['joinRoom', { room: 'general' }])}`);
    clientB.ws.send(`42${JSON.stringify(['joinRoom', { room: 'general' }])}`);

    await new Promise((r) => setTimeout(r, 100));

    clientA.ws.send(
      `42${JSON.stringify(['chatMessage', { room: 'general', message: 'Hey team, backend is ready' }])}`
    );

    const received = await waitForMessage(
      clientB.messages,
      (m) => m.event === 'chatMessage' && m.payload.message === 'Hey team, backend is ready'
    );
    assert.strictEqual(received.payload.sender, 'victor');
    assert.strictEqual(received.payload.room, 'general');

    clientA.ws.close();
    clientB.ws.close();

    // 12. Verify EventEmitter fired all key events
    for (const expectedEvent of [
      'user:registered',
      'user:loggedIn',
      'note:created',
      'note:updated',
      'note:deleted',
      'chat:joined',
      'chat:message',
    ]) {
      assert.ok(eventsSeen.includes(expectedEvent), `Missing EventEmitter event: ${expectedEvent}`);
    }

    console.log('\nALL VERIFICATION CHECKS PASSED');
  } finally {
    await User.deleteMany({});
    await Note.deleteMany({});
    io.close();
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
