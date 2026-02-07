// server/index.js
// Express + Socket.IO signaling server for WebRTC

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"] } });

let broadcaster = null;

io.on('connection', (socket) => {
  function broadcastLog(message, data) {
    io.emit('server-log', { message, data });
  }

  console.log(`[CONNECT] Socket connected: ${socket.id}`);
  broadcastLog(`[CONNECT] Socket connected: ${socket.id}`);

  // Broadcaster registers itself
  socket.on('broadcaster', () => {
    broadcaster = socket.id;
    console.log(`[BROADCASTER] Registered: ${socket.id}`);
    broadcastLog(`[BROADCASTER] Registered: ${socket.id}`);
    socket.broadcast.emit('broadcaster');
  });

  // Viewer joins and notifies broadcaster
  socket.on('watcher', () => {
    console.log(`[WATCHER] Viewer joined: ${socket.id}`);
    broadcastLog(`[WATCHER] Viewer joined: ${socket.id}`);
    if (broadcaster) {
      console.log(`[WATCHER] Notifying broadcaster (${broadcaster}) of viewer: ${socket.id}`);
      broadcastLog(`[WATCHER] Notifying broadcaster (${broadcaster}) of viewer: ${socket.id}`);
      socket.to(broadcaster).emit('watcher', socket.id);
    }
  });

  // Relay WebRTC offer, answer, and ICE candidates
  socket.on('offer', (id, message) => {
    console.log(`[SIGNAL] Offer from ${socket.id} to ${id}`, message);
    broadcastLog(`[SIGNAL] Offer from ${socket.id} to ${id}`, message);
    socket.to(id).emit('offer', socket.id, message);
  });
  socket.on('answer', (id, message) => {
    console.log(`[SIGNAL] Answer from ${socket.id} to ${id}`, message);
    broadcastLog(`[SIGNAL] Answer from ${socket.id} to ${id}`, message);
    socket.to(id).emit('answer', socket.id, message);
  });
  socket.on('ice-candidate', (id, message) => {
    console.log(`[SIGNAL] ICE candidate from ${socket.id} to ${id}`, message);
    broadcastLog(`[SIGNAL] ICE candidate from ${socket.id} to ${id}`, message);
    socket.to(id).emit('ice-candidate', socket.id, message);
  });

  // Clean up on disconnect
  socket.on('disconnect', () => {
    if (socket.id === broadcaster) {
      broadcaster = null;
      console.log(`[DISCONNECT] Broadcaster disconnected: ${socket.id}`);
      broadcastLog(`[DISCONNECT] Broadcaster disconnected: ${socket.id}`);
    } else {
      console.log(`[DISCONNECT] Viewer disconnected: ${socket.id}`);
      broadcastLog(`[DISCONNECT] Viewer disconnected: ${socket.id}`);
    }
    socket.broadcast.emit('disconnectPeer', socket.id);
  });
});

server.listen(3001, () => console.log('Signaling server running on :3001')); 