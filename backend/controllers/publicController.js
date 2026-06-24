import { getDb } from '../database/index.js';

export async function listPublicUsers(req, res) {
  const db = getDb();
  const users = db.prepare(`
    SELECT u.id, u.username, u.inflationRate,
      c.id AS cardId, c.name, c.collection, c.purchaseDate,
      c.purchasePrice, c.currentPrice, c.public, c.sold,
      c.saleDate, c.salePrice, c.image, c.createdAt, c.updatedAt
    FROM users u
    LEFT JOIN cards c ON u.id = c.userId
    WHERE c.public = 1
    ORDER BY u.username, c.updatedAt DESC
  `).all();

  const grouped = users.reduce((acc, row) => {
    if (!acc[row.id]) {
      acc[row.id] = { id: row.id, username: row.username, inflationRate: row.inflationRate, cards: [] };
    }
    if (row.cardId) {
      acc[row.id].cards.push({
        id: row.cardId,
        name: row.name,
        collection: row.collection,
        purchaseDate: row.purchaseDate,
        purchasePrice: row.purchasePrice,
        currentPrice: row.currentPrice,
        public: !!row.public,
        sold: !!row.sold,
        saleDate: row.saleDate,
        salePrice: row.salePrice,
        image: row.image,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt
      });
    }
    return acc;
  }, {});

  return res.json(Object.values(grouped));
}
