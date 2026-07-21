import { generateOtp, storeOtp, canSendOtp } from '../_utils/otpStore.js';
import { sendOtpEmail } from '../_utils/mailer.js';
import { supabaseAdmin } from '../_utils/supabaseAdmin.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    try {
        const { email, purpose } = req.body;
        if (!email || !email.includes('@')) {
            return res.status(400).json({ success: false, error: 'Valid email is required' });
        }
        if (!canSendOtp(email)) {
            return res.status(429).json({ success: false, error: 'Please wait before requesting another code' });
        }

        // For signup: check if user already exists
        if (purpose === 'signup') {
            const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
            if (!listError && users) {
                const existing = users.find(u => u.email?.toLowerCase() === email.toLowerCase());
                if (existing) {
                    return res.status(409).json({
                        success: false,
                        error: 'An account with this email already exists. Please go to Sign In to log in.',
                        code: 'EMAIL_EXISTS',
                    });
                }
            }
        }

        const otp = generateOtp();
        storeOtp(email, otp);
        const result = await sendOtpEmail(email, otp);

        if (!result.success) {
            return res.status(500).json({ success: false, error: 'Failed to send verification email.' });
        }

        return res.json({ success: true });
    } catch (error) {
        console.error('Send OTP error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
}
