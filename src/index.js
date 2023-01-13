import dotenv from 'dotenv';

dotenv.config();
const { PORT, MONGO_URI } = process.env;

import express from 'express';

const app = express();
app.use(express.json());
app.use(express.static('./client/public'));

import cors from 'cors';

app.use(cors());

import mongoose from 'mongoose';

mongoose.connect(MONGO_URI).then(() => {
    console.log('[MONGODB IS CONNECTED]');
});

import threadRouter from './routes/thread.js';

app.use('/thread', threadRouter);

app.listen(PORT, () => {
    console.log('[Start Server] : ' + PORT)
});