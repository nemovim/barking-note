import express from 'express';
import threadController from '../controllers/thread.js';

const router = express.Router();

// router.get('/', (req, res) => {
//     console.log('!!!')
//     res.redirect('/012345678901234567890123');
// });

router.get('/read/:id', threadController.readAllThreads);

router.post('/write', threadController.writeNewThread);

export default router;