import express, { type NextFunction, type Request, type Response } from 'express';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, weekStartMs } from './db.ts';

// Deliberately NOT process.env.PORT — dev tools often set that for the web
// server, and the API must stay on the port the Vite proxy points at.
const PORT = Number(process.env.POISE_API_PORT ?? 3001);
const app = express();
app.use(express.json());

interface UserRow {
  id: number;
  username: string;
  display_name: string;
  pass_hash: string;
  salt: string;
  total_xp: number;
  total_reps: number;
}

// ---------- auth helpers ----------

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 32).toString('hex');
}

function issueToken(userId: number): string {
  const token = randomBytes(24).toString('hex');
  db.prepare('INSERT INTO tokens (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    Date.now(),
  );
  return token;
}

function userForToken(req: Request): UserRow | null {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  return (
    (db
      .prepare(
        `SELECT u.* FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.token = ?`,
      )
      .get(token) as UserRow | undefined) ?? null
  );
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = userForToken(req);
  if (!user) {
    res.status(401).json({ error: 'Not logged in' });
    return;
  }
  res.locals.user = user;
  next();
}

// ---------- serialization ----------

function crewOf(userId: number) {
  const crew = db
    .prepare(
      `SELECT c.id, c.name, c.code FROM crew_members m JOIN crews c ON c.id = m.crew_id WHERE m.user_id = ?`,
    )
    .get(userId) as { id: number; name: string; code: string } | undefined;
  return crew ?? null;
}

function publicUser(u: UserRow) {
  return {
    username: u.username,
    displayName: u.display_name,
    totalXp: u.total_xp,
    totalReps: u.total_reps,
    crew: crewOf(u.id),
  };
}

// ---------- auth routes ----------

app.post('/api/auth/signup', (req, res) => {
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const displayName = String(req.body?.displayName ?? '').trim() || username;

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–20 characters: letters, numbers, _' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
    res.status(409).json({ error: 'That username is taken' });
    return;
  }

  const salt = randomBytes(16).toString('hex');
  const info = db
    .prepare(
      `INSERT INTO users (username, display_name, pass_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(username, displayName.slice(0, 30), hashPassword(password, salt), salt, Date.now());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid) as UserRow;
  res.json({ token: issueToken(user.id), user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as
    | UserRow
    | undefined;
  if (!user) {
    res.status(401).json({ error: 'Wrong username or password' });
    return;
  }
  const expected = Buffer.from(user.pass_hash, 'hex');
  const actual = Buffer.from(hashPassword(password, user.salt), 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    res.status(401).json({ error: 'Wrong username or password' });
    return;
  }
  res.json({ token: issueToken(user.id), user: publicUser(user) });
});

app.get('/api/me', requireAuth, (_req, res) => {
  res.json({ user: publicUser(res.locals.user as UserRow) });
});

// ---------- progress sync ----------

app.post('/api/sessions', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const reps = Math.max(0, Math.floor(Number(req.body?.reps ?? 0)));
  const xp = Math.max(0, Math.floor(Number(req.body?.xp ?? 0)));
  const avgForm = Math.min(100, Math.max(0, Math.floor(Number(req.body?.avgForm ?? 0))));
  const exerciseId = String(req.body?.exerciseId ?? 'unknown').slice(0, 30);
  if (reps === 0 && xp === 0) {
    res.status(400).json({ error: 'Empty session' });
    return;
  }

  db.prepare(
    `INSERT INTO sessions (user_id, exercise_id, reps, xp, avg_form, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(user.id, exerciseId, reps, xp, avgForm, Date.now());
  db.prepare('UPDATE users SET total_xp = total_xp + ?, total_reps = total_reps + ? WHERE id = ?').run(
    xp,
    reps,
    user.id,
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRow;
  res.json({ user: publicUser(updated) });
});

/**
 * One-time import of pre-account local progress: lifts server totals up to the
 * local values (never down), so offline XP isn't lost when signing up.
 */
app.post('/api/sync-local', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const xp = Math.max(0, Math.floor(Number(req.body?.xp ?? 0)));
  const reps = Math.max(0, Math.floor(Number(req.body?.reps ?? 0)));
  db.prepare(
    'UPDATE users SET total_xp = MAX(total_xp, ?), total_reps = MAX(total_reps, ?) WHERE id = ?',
  ).run(xp, reps, user.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRow;
  res.json({ user: publicUser(updated) });
});

// ---------- leaderboards ----------

app.get('/api/leaderboard', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const scope = req.query.scope === 'crew' ? 'crew' : 'global';
  const period = req.query.period === 'all' ? 'all' : 'week';

  let crewFilter = '';
  const params: unknown[] = [];
  if (scope === 'crew') {
    const crew = crewOf(user.id);
    if (!crew) {
      res.json({ rows: [] });
      return;
    }
    crewFilter = 'JOIN crew_members m ON m.user_id = u.id AND m.crew_id = ?';
    params.push(crew.id);
  }

  let rows: Array<{ username: string; displayName: string; xp: number }>;
  if (period === 'week') {
    rows = db
      .prepare(
        `SELECT u.username, u.display_name AS displayName, COALESCE(SUM(s.xp), 0) AS xp
         FROM users u ${crewFilter}
         LEFT JOIN sessions s ON s.user_id = u.id AND s.created_at >= ?
         GROUP BY u.id
         HAVING xp > 0 OR ? = 'crew'
         ORDER BY xp DESC, u.username
         LIMIT 50`,
      )
      .all(...params, weekStartMs(), scope) as typeof rows;
  } else {
    rows = db
      .prepare(
        `SELECT u.username, u.display_name AS displayName, u.total_xp AS xp
         FROM users u ${crewFilter}
         WHERE u.total_xp > 0 OR ? = 'crew'
         ORDER BY u.total_xp DESC, u.username
         LIMIT 50`,
      )
      .all(...params, scope) as typeof rows;
  }

  res.json({
    rows: rows.map((r, i) => ({ ...r, rank: i + 1, you: r.username === user.username })),
  });
});

// ---------- crews ----------

function crewWithMembers(crewId: number) {
  const crew = db.prepare('SELECT id, name, code FROM crews WHERE id = ?').get(crewId) as {
    id: number;
    name: string;
    code: string;
  };
  const members = db
    .prepare(
      `SELECT u.username, u.display_name AS displayName, u.total_xp AS totalXp,
              COALESCE((SELECT SUM(s.xp) FROM sessions s WHERE s.user_id = u.id AND s.created_at >= ?), 0) AS weeklyXp
       FROM crew_members m JOIN users u ON u.id = m.user_id
       WHERE m.crew_id = ?
       ORDER BY weeklyXp DESC, u.username`,
    )
    .all(weekStartMs(), crewId);
  return { ...crew, members };
}

app.post('/api/crews', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const name = String(req.body?.name ?? '').trim().slice(0, 30);
  if (name.length < 2) {
    res.status(400).json({ error: 'Crew name must be at least 2 characters' });
    return;
  }
  const code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
  const info = db
    .prepare('INSERT INTO crews (name, code, created_at) VALUES (?, ?, ?)')
    .run(name, code, Date.now());
  db.prepare('DELETE FROM crew_members WHERE user_id = ?').run(user.id);
  db.prepare('INSERT INTO crew_members (crew_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    info.lastInsertRowid,
    user.id,
    Date.now(),
  );
  res.json({ crew: crewWithMembers(Number(info.lastInsertRowid)) });
});

app.post('/api/crews/join', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const code = String(req.body?.code ?? '').trim().toUpperCase();
  const crew = db.prepare('SELECT id FROM crews WHERE code = ?').get(code) as
    | { id: number }
    | undefined;
  if (!crew) {
    res.status(404).json({ error: 'No crew found with that code' });
    return;
  }
  db.prepare('DELETE FROM crew_members WHERE user_id = ?').run(user.id);
  db.prepare('INSERT INTO crew_members (crew_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    crew.id,
    user.id,
    Date.now(),
  );
  res.json({ crew: crewWithMembers(crew.id) });
});

app.post('/api/crews/leave', requireAuth, (_req, res) => {
  const user = res.locals.user as UserRow;
  db.prepare('DELETE FROM crew_members WHERE user_id = ?').run(user.id);
  res.json({ ok: true });
});

app.get('/api/crews/me', requireAuth, (_req, res) => {
  const user = res.locals.user as UserRow;
  const crew = crewOf(user.id);
  res.json({ crew: crew ? crewWithMembers(crew.id) : null });
});

app.listen(PORT, () => {
  console.log(`Poise API listening on http://localhost:${PORT}`);
});
