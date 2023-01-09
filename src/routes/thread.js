import express from 'express';
import threadController from '../controllers/thread.js';

const router = express.Router();

router.get('/read/:id', threadController.readAllThreads);

router.post('/write', threadController.writeNewThread);

export default router;