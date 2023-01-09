import express from 'express';
import threadController from '../controllers/thread.js';

const router = express.Router();

router.get('/load/:id', threadController.loadAllThreads);

export default router;