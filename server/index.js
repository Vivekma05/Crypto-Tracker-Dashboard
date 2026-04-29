import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import otpRoutes from './routes/otp.js';

dotenv.config();

const app = express();
const PORT = process.env.OTP_SERVER_PORT || 3001;

// Middleware
app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:4173'],
    credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api/otp', otpRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🔐 OTP Server running on http://localhost:${PORT}`);
    console.log(`   └─ POST /api/otp/send    → Send OTP`);
    console.log(`   └─ POST /api/otp/verify  → Verify OTP\n`);
});
