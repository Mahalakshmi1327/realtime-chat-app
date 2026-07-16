# Real-Time Chat Application

A WebSocket-based chat app built with Node.js, Express, and Socket.io.

## Features implemented

**Core (required):**
- Create an account (username-based login, checks for duplicate online names)
- Join or create chat rooms
- Private 1:1 conversations (click any online user in the sidebar to DM)
- Real-time text messaging via WebSocket (Socket.io)

**Optional (also implemented):**
- Chat history — both room and private conversation history persist for the session and reload when you rejoin/reopen
- Notifications — browser notifications fire when a message arrives and the tab isn't focused
- User presence indicators — green dot next to every online user, plus a live "who's in this room" list
- Multimedia file sharing — attach a file (images render inline, other files show as a download link)
- Bonus: typing indicator in rooms

## How to run

```bash
npm install
node server.js
```

Then open `http://localhost:3000` in two or more browser tabs (or two browsers/devices on the same network) to simulate multiple users.

## How to use

1. Enter a username on the login screen.
2. Type a room name and click Join — if the room doesn't exist yet, it's created automatically.
3. Chat in real time with everyone in that room.
4. Click any name under "All online users" to open a private 1:1 chat instead.
5. Use the paperclip icon to attach a file/image.

## Architecture notes

- **Backend**: `server.js` — Express serves the static frontend, Socket.io handles all real-time events (`join room`, `chat message`, `private message`, `typing`, presence broadcasts).
- **Data storage**: in-memory (a plain JS object) for this scope. Swap `users`, `roomHistory`, and `privateHistory` for MySQL/MongoDB collections if persistence across server restarts is required — the socket event handlers wouldn't need to change, just the read/write calls.
- **Frontend**: single-page vanilla JS (`public/index.html`) — no build step, so it's easy to explain line-by-line in a viva/demo if asked.
- **File sharing**: files are sent as base64 over the socket connection (capped at 4MB client-side, 5MB server-side). Fine for a demo; a production version would upload to disk/S3 and send a URL instead.

## Talking points if asked to explain design choices

- WebSocket (via Socket.io) was chosen over polling because it keeps a persistent connection, so messages arrive instantly instead of on a polling interval.
- Socket.io was used instead of raw `ws` because it gives room support (`socket.join`/`io.to(room)`), automatic reconnection, and a JS client with no extra work — appropriate for a time-boxed project.
- In-memory storage keeps the project runnable with zero setup; the note above shows I know how to make it persistent if that's asked as a follow-up.
