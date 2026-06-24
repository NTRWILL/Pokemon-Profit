import { getDb } from '../database/index.js';

export async function authMiddleware(req, res, next) {
  const userId = req.header('x-user-id');
  if (!userId) {
    return res.status(401).json({ message: 'Usuario nao autenticado.' });
  }

  const db = getDb();
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(401).json({ message: 'Usuario nao encontrado.' });
  }

  req.userId = userId;
  next();
}
