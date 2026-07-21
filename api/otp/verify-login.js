import { verifyOtp } from '../_utils/otpStore.js';
import { supabaseAdmin } from '../_utils/supabaseAdmin.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    try {
        const { email, otp } = req.body;
        if (!email || !otp) {
            return res.status(400).json({ success: false, error: 'Email and OTP are required' });
        }

        const otpResult = verifyOtp(email, otp);
        if (!otpResult.valid) {
            return res.status(400).json({ success: false, error: otpResult.error });
        }

        // Generate magic link token via admin API (no email sent)
        const { data, error } = await supabaseAdmin.auth.admin.generateLink({
            type: 'magiclink',
            email,
        });

        if (error) {
            console.error('generateLink error:', error.message);
            return res.status(500).json({ success: false, error: 'Failed to create login session.' });
        }

        return res.json({ success: true, token_hash: data.properties.hashed_token });
    } catch (error) {
        console.error('Verify-login error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
}
