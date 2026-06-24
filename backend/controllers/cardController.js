import { getDb } from '../database/index.js';
import crypto from 'crypto';

function calculateDays(startIso, endIso) {
  if (!startIso || !endIso) return 0;
  const start = new Date(startIso + 'T00:00:00');
  const end = new Date(endIso + 'T00:00:00');
  return Math.max(0, Math.round((end - start) / 86400000));
}

function inflationFactor(days, annualRatePercent) {
  const rate = (Number(annualRatePercent) || 0) / 100;
  return Math.pow(1 + rate, days / 365);
}

function buildCardResponse(card, user) {
  const purchase = Number(card.purchasePrice) || 0;
  const current = Number(card.currentPrice) || 0;
  const sale = Number(card.salePrice) || 0;
  const endDate = card.sold ? card.saleDate : new Date().toISOString().slice(0, 10);
  const days = calculateDays(card.purchaseDate, endDate);
  const factor = inflationFactor(days, user.inflationRate);
  const inflationAdjustedPurchase = purchase * factor;
  const nominalAppreciation = purchase > 0 ? (current - purchase) / purchase : 0;
  const realAppreciation = inflationAdjustedPurchase > 0 ? (current - inflationAdjustedPurchase) / inflationAdjustedPurchase : 0;
  const nominalProfit = card.sold ? sale - purchase : null;
  const realProfit = card.sold ? sale - inflationAdjustedPurchase : null;

  return {
    ...card,
    days,
    factor,
    nominalAppreciation,
    realAppreciation,
    nominalProfit,
    realProfit,
    public: !!card.public,
    sold: !!card.sold
  };
}

export async function listCards(req, res) {
  const db = getDb();
  const user = db.prepare('SELECT id, inflationRate FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ message: 'Usuario nao encontrado.' });

  const cards = db.prepare('SELECT * FROM cards WHERE userId = ? ORDER BY updatedAt DESC').all(req.userId);
  return res.json(cards.map((card) => buildCardResponse(card, user)));
}

export async function createCard(req, res) {
  const db = getDb();
  const user = db.prepare('SELECT id, inflationRate FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ message: 'Usuario nao encontrado.' });

  const { name, collection, purchaseDate, purchasePrice, currentPrice, public: isPublic, sold, saleDate, salePrice, image } = req.body;
  if (!name || !purchaseDate || purchasePrice == null || currentPrice == null) {
    return res.status(400).json({ message: 'Nome, data de compra, preco de compra e preco atual sao obrigatorios.' });
  }

  const card = {
    id: crypto.randomUUID(),
    userId: req.userId,
    name: String(name).trim(),
    collection: String(collection || '').trim(),
    purchaseDate,
    purchasePrice: Number(purchasePrice),
    currentPrice: Number(currentPrice),
    public: Boolean(isPublic) ? 1 : 0,
    sold: Boolean(sold) ? 1 : 0,
    saleDate: sold ? saleDate : '',
    salePrice: sold ? Number(salePrice) : 0,
    image: image || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.prepare(`
    INSERT INTO cards (id, userId, name, collection, purchaseDate, purchasePrice, currentPrice, public, sold, saleDate, salePrice, image, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(card.id, card.userId, card.name, card.collection, card.purchaseDate, card.purchasePrice, card.currentPrice, card.public, card.sold, card.saleDate, card.salePrice, card.image, card.createdAt, card.updatedAt);

  return res.status(201).json(buildCardResponse(card, user));
}

export async function updateCard(req, res) {
  const db = getDb();
  const user = db.prepare('SELECT id, inflationRate FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ message: 'Usuario nao encontrado.' });

  const card = db.prepare('SELECT * FROM cards WHERE id = ? AND userId = ?').get(req.params.cardId, req.userId);
  if (!card) return res.status(404).json({ message: 'Carta nao encontrada.' });

  const { name, collection, purchaseDate, purchasePrice, currentPrice, public: isPublic, sold, saleDate, salePrice, image } = req.body;
  if (!name || !purchaseDate || purchasePrice == null || currentPrice == null) {
    return res.status(400).json({ message: 'Nome, data de compra, preco de compra e preco atual sao obrigatorios.' });
  }

  const updatedCard = {
    ...card,
    name: String(name).trim(),
    collection: String(collection || '').trim(),
    purchaseDate,
    purchasePrice: Number(purchasePrice),
    currentPrice: Number(currentPrice),
    public: Boolean(isPublic) ? 1 : 0,
    sold: Boolean(sold) ? 1 : 0,
    saleDate: sold ? saleDate : '',
    salePrice: sold ? Number(salePrice) : 0,
    image: image || card.image,
    updatedAt: new Date().toISOString()
  };

  db.prepare(`
    UPDATE cards SET name = ?, collection = ?, purchaseDate = ?, purchasePrice = ?, currentPrice = ?, public = ?, sold = ?, saleDate = ?, salePrice = ?, image = ?, updatedAt = ?
    WHERE id = ? AND userId = ?
  `).run(updatedCard.name, updatedCard.collection, updatedCard.purchaseDate, updatedCard.purchasePrice, updatedCard.currentPrice, updatedCard.public, updatedCard.sold, updatedCard.saleDate, updatedCard.salePrice, updatedCard.image, updatedCard.updatedAt, updatedCard.id, req.userId);

  return res.json(buildCardResponse(updatedCard, user));
}

export async function deleteCard(req, res) {
  const db = getDb();
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ message: 'Usuario nao encontrado.' });

  db.prepare('DELETE FROM cards WHERE id = ? AND userId = ?').run(req.params.cardId, req.userId);
  return res.status(204).send();
}
