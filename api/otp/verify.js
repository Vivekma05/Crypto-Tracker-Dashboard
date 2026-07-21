import { verifyOtp } from '../_utils/otpStore.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    try {
        const { email, otp } = req.body;
        if (!email || !otp) {
            return res.status(400).json({ success: false, error: 'Email and OTP are required' });
        }

        const result = verifyOtp(email, otp);
        if (!result.valid) {
            return res.status(400).json({ success: false, error: result.error });
        }

        return res.json({ success: true });
    } catch (error) {
        console.error('Verify OTP error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
}
