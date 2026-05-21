// server/index.js – Express server with MySQL (raw driver) and Socket.IO
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');
const mysql = require('mysql2/promise');
const { loadEnv } = require('./env');

loadEnv();

// Load env vars if present (e.g., DB_HOST, DB_USER, DB_PASSWORD, DB_NAME)
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'delta',
  // Enable named placeholders for safer queries
  namedPlaceholders: true,
};

async function createDbPool() {
  const pool = await mysql.createPool(DB_CONFIG);
  // Verify connection
  await pool.query('SELECT 1');
  console.log('✔ MySQL connection established');
  return pool;
}

(async () => {
  const app = express();
  const server = http.createServer(app);
  const frontendRoot = path.join(__dirname, '..');
  const allowedOrigin = process.env.CORS_ORIGIN || '*';
  const io = new Server(server, {
    cors: { origin: allowedOrigin, methods: ['GET', 'POST'] },
  });

  // Middleware
  app.use(cors({ origin: allowedOrigin }));
  app.use(express.json());
  app.use(express.static(frontendRoot));

  // Attach DB pool to request for route handlers
  let dbPool = null;
  try {
    dbPool = await createDbPool();
  } catch (err) {
    console.error('MySQL connection failed. Static site will still run, but API search needs DB env vars.', err.message);
  }

  app.use((req, res, next) => {
    req.db = dbPool;
    next();
  });

  // Load API routes (search, friend, follow, like)
  const searchRoutes = require('./searchRoutes');
  app.use('/api', (req, res, next) => {
    if (!req.db) return res.status(503).json({ error: 'database_unavailable' });
    next();
  });
  app.use('/api', searchRoutes);

  // Simple health check
  app.get('/health', (req, res) => res.send('OK'));

  app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(frontendRoot, 'dashboard.html'));
  });

  // Socket.IO events – broadcast relationship changes
  io.on('connection', (socket) => {
    console.log('🔗 client connected', socket.id);
    // Join a room per user email (sent by client after login)
    socket.on('join', (email) => {
      socket.join(email);
    });
    socket.on('disconnect', () => {
      console.log('❌ client disconnected', socket.id);
    });
  });

  // Make the io instance available to routes via app.locals
  app.locals.io = io;

  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`🚀 API server listening on http://localhost:${PORT}`);
  });
})();
