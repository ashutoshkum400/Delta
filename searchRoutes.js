// server/searchRoutes.js – Express router handling user search and relationship actions
const express = require('express');
const router = express.Router();

// Helper: safe LIKE pattern (escape % and _)
function escapeLike(str) {
  return str.replace(/[\\%_]/g, '\\$&');
}

/**
 * GET /api/search?q=...&limit=10
 * Returns an array of user objects matching the query.
 * Searches first_name, last_name, email, location, and interests (JSON array).
 */
router.get('/search', async (req, res) => {
  const db = req.db;
  const q = (req.query.q || '').trim();
  const limit = parseInt(req.query.limit, 10) || 10;
  if (!q) return res.json([]);

  // Build a parameterised query using named placeholders
  const likePattern = `%${escapeLike(q)}%`;
  const sql = `
    SELECT id, first_name, last_name, email, location, bio, interests, dob, last_active, device_type
    FROM users
    WHERE first_name LIKE :pat
       OR last_name LIKE :pat
       OR CONCAT(first_name, ' ', last_name) LIKE :pat
       OR email LIKE :pat
       OR location LIKE :pat
       OR JSON_SEARCH(interests, 'one', :plain) IS NOT NULL
    LIMIT :lim
  `;
  try {
    const [rows] = await db.execute(sql, { pat: likePattern, plain: q, lim: limit });
    // Parse interests JSON if stored as string
    const users = rows.map(u => {
      let interests = u.interests;
      if (typeof interests === 'string') {
        try { interests = JSON.parse(interests); } catch (_) { interests = []; }
      }
      return { ...u, interests };
    });
    res.json(users);
  } catch (err) {
    console.error('Search error', err);
    res.status(500).json({ error: 'search_failed' });
  }
});

/**
 * POST /api/users/sync
 * Upserts a browser-created account into MySQL so it is searchable cross-device.
 */
router.post('/users/sync', async (req, res) => {
  const db = req.db;
  const user = req.body || {};

  if (!user.email || !user.firstName) return res.status(400).json({ error: 'missing_params' });

  const sql = `
    INSERT INTO users
      (first_name, last_name, email, location, bio, interests, dob, last_active, device_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      first_name = VALUES(first_name),
      last_name = VALUES(last_name),
      location = VALUES(location),
      bio = VALUES(bio),
      interests = VALUES(interests),
      dob = VALUES(dob),
      last_active = VALUES(last_active),
      device_type = VALUES(device_type),
      updated_at = CURRENT_TIMESTAMP
  `;

  try {
    await db.execute(sql, [
      user.firstName,
      user.lastName || '',
      user.email,
      user.location || '',
      user.bio || '',
      JSON.stringify(user.interests || []),
      user.dob || null,
      Number(user.lastActive || Date.now()),
      user.device?.type || 'web',
    ]);

    res.json({ ok: true });
  } catch (err) {
    console.error('User sync error', err);
    res.status(500).json({ error: 'user_sync_failed' });
  }
});

/**
 * POST /api/friend
 * Body: { targetId: number }
 * Creates a pending friend request.
 */
router.post('/friend', async (req, res) => {
  const db = req.db;
  const io = req.app.locals.io;
  const { targetId } = req.body;
  const sender = req.body.senderId; // client should send its own id (or email)
  if (!targetId || !sender) return res.status(400).json({ error: 'missing_params' });

  const sql = `INSERT INTO relationships (follower_id, followed_id, status) VALUES (?, ?, 'pending')`;
  try {
    await db.execute(sql, [sender, targetId]);
    // Emit real‑time event to the target user (assume they join a room named by their email)
    const [rows] = await db.execute('SELECT email FROM users WHERE id = ?', [targetId]);
    if (rows.length) {
      const targetEmail = rows[0].email;
      io.to(targetEmail).emit('friendRequestReceived', { fromId: sender, toId: targetId });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Friend request error', err);
    res.status(500).json({ error: 'friend_failed' });
  }
});

/**
 * POST /api/follow
 * Body: { targetId: number }
 * Immediately creates a follow relationship (status = 'accepted').
 */
router.post('/follow', async (req, res) => {
  const db = req.db;
  const io = req.app.locals.io;
  const { targetId } = req.body;
  const follower = req.body.senderId;
  if (!targetId || !follower) return res.status(400).json({ error: 'missing_params' });

  const sql = `INSERT INTO relationships (follower_id, followed_id, status) VALUES (?, ?, 'accepted')`;
  try {
    await db.execute(sql, [follower, targetId]);
    const [rows] = await db.execute('SELECT email FROM users WHERE id = ?', [targetId]);
    if (rows.length) {
      const targetEmail = rows[0].email;
      io.to(targetEmail).emit('followAdded', { fromId: follower, toId: targetId });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Follow error', err);
    res.status(500).json({ error: 'follow_failed' });
  }
});

/**
 * POST /api/like
 * Body: { targetId: number }
 * Stores a like action (simple count) – optional table `likes`.
 */
router.post('/like', async (req, res) => {
  const db = req.db;
  const io = req.app.locals.io;
  const { targetId } = req.body;
  const liker = req.body.senderId;
  if (!targetId || !liker) return res.status(400).json({ error: 'missing_params' });

  const sql = `INSERT INTO likes (user_id, liked_user_id, created_at) VALUES (?, ?, NOW())`;
  try {
    await db.execute(sql, [liker, targetId]);
    const [rows] = await db.execute('SELECT email FROM users WHERE id = ?', [targetId]);
    if (rows.length) {
      const targetEmail = rows[0].email;
      io.to(targetEmail).emit('likeCountUpdated', { fromId: liker, toId: targetId });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Like error', err);
    res.status(500).json({ error: 'like_failed' });
  }
});

/**
 * GET /api/messages/:peerEmail?currentEmail=...
 * Returns one-to-one message history between the current user and peer.
 */
router.get('/messages/:peerEmail', async (req, res) => {
  const db = req.db;
  const currentEmail = (req.query.currentEmail || '').trim();
  const peerEmail = (req.params.peerEmail || '').trim();

  if (!currentEmail || !peerEmail) return res.status(400).json({ error: 'missing_params' });

  const sql = `
    SELECT
      COALESCE(client_id, CAST(id AS CHAR)) AS id,
      sender_email AS senderEmail,
      sender_name AS senderName,
      receiver_email AS receiverEmail,
      receiver_name AS receiverName,
      body,
      status,
      device_type AS deviceType,
      created_at AS createdAt,
      read_at AS readAt
    FROM messages
    WHERE (sender_email = ? AND receiver_email = ?)
       OR (sender_email = ? AND receiver_email = ?)
    ORDER BY created_at ASC
    LIMIT 200
  `;

  try {
    const [rows] = await db.execute(sql, [currentEmail, peerEmail, peerEmail, currentEmail]);
    res.json(rows.map(row => ({
      ...row,
      device: { type: row.deviceType || 'web' }
    })));
  } catch (err) {
    console.error('Message history error', err);
    res.status(500).json({ error: 'messages_failed' });
  }
});

/**
 * POST /api/messages
 * Saves a chat message and emits it to the receiver room in real time.
 */
router.post('/messages', async (req, res) => {
  const db = req.db;
  const io = req.app.locals.io;
  const {
    id,
    senderEmail,
    senderName,
    receiverEmail,
    receiverName,
    body,
    createdAt,
    device,
  } = req.body;

  if (!senderEmail || !receiverEmail || !body) return res.status(400).json({ error: 'missing_params' });

  const message = {
    id: id || `msg_${Date.now()}`,
    senderEmail,
    senderName: senderName || 'User',
    receiverEmail,
    receiverName: receiverName || 'User',
    body,
    status: 'sent',
    createdAt: Number(createdAt || Date.now()),
    readAt: null,
    device: { type: device?.type || 'web' },
  };

  const sql = `
    INSERT INTO messages
      (client_id, sender_email, sender_name, receiver_email, receiver_name, body, status, device_type, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'sent', ?, ?)
    ON DUPLICATE KEY UPDATE
      body = VALUES(body),
      status = VALUES(status)
  `;

  try {
    await db.execute(sql, [
      message.id,
      message.senderEmail,
      message.senderName,
      message.receiverEmail,
      message.receiverName,
      message.body,
      message.device.type,
      message.createdAt,
    ]);

    io.to(message.receiverEmail).emit('messageReceived', message);
    res.json({ ok: true, message });
  } catch (err) {
    console.error('Message save error', err);
    res.status(500).json({ error: 'message_failed' });
  }
});

module.exports = router;
