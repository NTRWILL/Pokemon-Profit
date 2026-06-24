import express from 'express';
import { listCards, createCard, updateCard, deleteCard } from '../controllers/cardController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/', listCards);
router.post('/', createCard);
router.put('/:cardId', updateCard);
router.delete('/:cardId', deleteCard);

export default router;
