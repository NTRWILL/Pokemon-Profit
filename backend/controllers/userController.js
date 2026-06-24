import { getDb } from '../database/index.js';

export async function getProfile(req, res) {
  const db = getDb();
  const user = db.prepare('SELECT id, username, inflationRate FROM users WHERE id = ?').get(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'Usuario nao encontrado.' });
  }

  return res.json(user);
}

export async function updateProfile(req, res) {
  const { inflationRate } = req.body;
  const updatedRate = Number(inflationRate);
  if (Number.isNaN(updatedRate)) {
    return res.status(400).json({ message: 'Taxa de inflacao invalida.' });
  }

  const db = getDb();
  const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(req.userId);
  if (!user) {
    return res.status(404).json({ message: 'Usuario nao encontrado.' });
  }

  db.prepare('UPDATE users SET inflationRate = ?, updatedAt = ? WHERE id = ?').run(updatedRate, new Date().toISOString(), req.userId);

  return res.json({ id: user.id, username: user.username, inflationRate: updatedRate });
}
