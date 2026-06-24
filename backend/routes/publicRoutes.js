import express from 'express';
import { listPublicUsers } from '../controllers/publicController.js';

const router = express.Router();

router.get('/', listPublicUsers);

export default router;
