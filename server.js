const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 5 * 1024 * 1024 // 5MB, enough for small file/image sharing
});

app.use(express.static(path.join(__dirname, 'public')));

// In-memory data (no DB needed for this project — swap for MySQL/Mongo later if required)
const users = {};           // socket.id -> { username, room }
const roomHistory = {};     // roomName -> [ { from, text, time, type } ]
const privateHistory = {};  // "userA|userB" (sorted) -> [ messages ]

function pairKey(a, b) {
  return [a, b].sort().join('|');
}

function getOnlineUsersInRoom(room) {
  return Object.values(users)
    .filter(u => u.room === room)
    .map(u => u.username);
}

function getAllOnlineUsers() {
  return Object.values(users).map(u => u.username);
}

io.on('connection', (socket) => {

  // ---- Account creation / login (username-only, no password store needed for this scope) ----
  socket.on('login', (username) => {
    username = String(username || '').trim();
    if (!username) {
      socket.emit('login error', 'Username cannot be empty.');
      return;
    }
    const taken = Object.values(users).some(u => u.username === username);
    if (taken) {
      socket.emit('login error', 'That username is already online. Pick another.');
      return;
    }
    users[socket.id] = { username, room: null };
    socket.emit('login success', username);
    io.emit('presence update', getAllOnlineUsers());
  });

  // ---- Join or create a room ----
  socket.on('join room', (room) => {
    const user = users[socket.id];
    if (!user) return;

    // leave previous room if any
    if (user.room) {
      socket.leave(user.room);
      io.to(user.room).emit('system message', `${user.username} left the room.`);
      io.to(user.room).emit('presence update room', getOnlineUsersInRoom(user.room));
    }

    room = String(room || '').trim();
    if (!room) return;

    user.room = room;
    socket.join(room);
    if (!roomHistory[room]) roomHistory[room] = [];

    socket.emit('room joined', { room, history: roomHistory[room] });
    io.to(room).emit('system message', `${user.username} joined the room.`);
    io.to(room).emit('presence update room', getOnlineUsersInRoom(room));
  });

  // ---- Room chat message (text or file) ----
  socket.on('chat message', (payload) => {
    const user = users[socket.id];
    if (!user || !user.room) return;

    const msg = {
      from: user.username,
      text: payload.text || null,
      file: payload.file || null,      // { name, data (base64), mime }
      time: new Date().toISOString(),
      type: payload.file ? 'file' : 'text'
    };

    roomHistory[user.room].push(msg);
    if (roomHistory[user.room].length > 200) roomHistory[user.room].shift(); // cap history

    io.to(user.room).emit('chat message', msg);
  });

  // ---- Private (1:1) message ----
  socket.on('private message', (payload) => {
    const user = users[socket.id];
    if (!user) return;
    const toUsername = payload.to;
    const targetEntry = Object.entries(users).find(([, u]) => u.username === toUsername);
    if (!targetEntry) {
      socket.emit('system message', `${toUsername} is not online.`);
      return;
    }
    const [targetSocketId] = targetEntry;
    const key = pairKey(user.username, toUsername);
    if (!privateHistory[key]) privateHistory[key] = [];

    const msg = {
      from: user.username,
      to: toUsername,
      text: payload.text || null,
      file: payload.file || null,
      time: new Date().toISOString(),
      type: payload.file ? 'file' : 'text'
    };
    privateHistory[key].push(msg);
    if (privateHistory[key].length > 200) privateHistory[key].shift();

    io.to(targetSocketId).emit('private message', msg);
    socket.emit('private message', msg); // echo back to sender
  });

  // ---- Fetch private history when opening a DM thread ----
  socket.on('get private history', (otherUser) => {
    const user = users[socket.id];
    if (!user) return;
    const key = pairKey(user.username, otherUser);
    socket.emit('private history', { with: otherUser, history: privateHistory[key] || [] });
  });

  // ---- Typing indicator (nice-to-have, cheap to add) ----
  socket.on('typing', () => {
    const user = users[socket.id];
    if (!user || !user.room) return;
    socket.to(user.room).emit('typing', user.username);
  });

  socket.on('disconnect', () => {
    const user = users[socket.id];
    if (!user) return;
    if (user.room) {
      io.to(user.room).emit('system message', `${user.username} disconnected.`);
    }
    delete users[socket.id];
    io.emit('presence update', getAllOnlineUsers());
    if (user.room) io.to(user.room).emit('presence update room', getOnlineUsersInRoom(user.room));
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Chat server running on http://localhost:${PORT}`));
