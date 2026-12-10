import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createUser, findUserByEmail, findUserById } from './db.js';

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('JWT_SECRET must be set and contain at least 32 bytes.');
}

const app = express();
app.use(helmet());
app.use(express.json({ limit: '10kb' }));

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}
function validCredentials(email, password) {
  return email.length <= 254 && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)
    && typeof password === 'string' && password.length >= 12 && password.length <= 72;
}
function issueAccessToken(userId) {
  return jwt.sign({ typ: 'access' }, secret, {
    algorithm: 'HS256', subject: String(userId), expiresIn: '15m'
  });
}
function requireAuth(req, res, next) {
  const match = /^Bearer\\s+(.+)$/i.exec(req.get('authorization') || '');
  if (!match) return res.status(401).json({ error: 'Authentication required.' });
  try {
    const payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
    if (payload.typ !== 'access' || !/^\\d+$/.test(payload.sub || '')) {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
    req.auth = { userId: Number(payload.sub) };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

app.post('/api/auth/register', async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!validCredentials(email, password)) {
    return res.status(400).json({ error: 'Provide a valid email and a password of 12–72 characters.' });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = createUser.run(email, passwordHash);
    const user = { id: Number(result.lastInsertRowid), email };
    return res.status(201).json({ user, token: issueAccessToken(user.id) });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }
    return next(error);
  }
});
app.post('/api/auth/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const user = findUserByEmail.get(email);
  const passwordMatches = user && typeof password === 'string'
    ? await bcrypt.compare(password, user.password_hash) : false;
  if (!passwordMatches) return res.status(401).json({ error: 'Invalid email or password.' });
  return res.json({ user: { id: user.id, email: user.email }, token: issueAccessToken(user.id) });
});
app.get('/api/me', requireAuth, (req, res) => {
  const user = findUserById.get(req.auth.userId);
  if (!user) return res.status(401).json({ error: 'Invalid or expired token.' });
  return res.json({ user });
});
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error(error);
  return res.status(500).json({ error: 'Internal server error.' });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Auth demo listening on http://localhost:${port}`));
