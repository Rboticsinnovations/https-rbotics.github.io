// Must be the first import so .env is loaded before any module reads process.env.
import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { connectDB } from './config/db';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import shopRoutes from './routes/shopRoutes';
import { HttpError } from './utils/input';

const app = express();

// FRONTEND_URL may list several origins, comma-separated (e.g. "https://www.rbotics.in,https://rbotics.in").
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.use(cookieParser());

// Connect DB
connectDB();

// Routes
app.use('/api/auth', express.json(), authRoutes);
app.use('/api/users', express.json(), userRoutes);

app.get('/api/health', (req, res) => {
    res.json({ status: 'API is running successfully' });
});

app.use('/api', shopRoutes);

// Express 5 sends errors from async handlers here.
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ success: false, message: err.message });
    if (err?.type === 'entity.too.large') return res.status(413).json({ success: false, message: 'The photos are too large' });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'Invalid request' });
    if (err?.code === 11000) return res.status(409).json({ success: false, message: 'This already exists' });
    console.error(`${req.method} ${req.path} failed:`, err);
    res.status(500).json({ success: false, message: 'Something went wrong on our side. Please try again.' });
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
