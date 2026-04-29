import { Router } from 'express';
import { generateOtp, storeOtp, verifyOtp, canSendOtp } from '../services/otpStore.js';
import { sendOtpEmail, sendPasswordResetEmail } from '../services/mailer.js';
import { supabaseAdmin } from '../services/supabaseAdmin.js';

const router = Router();

/**
 * POST /api/otp/send
 * Body: { email: string, purpose?: 'login' | 'signup' }
 */
router.post('/send', async (req, res) => {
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

        console.log(`✅ OTP sent to ${email} (${purpose || 'general'})`);
        return res.json({ success: true });
    } catch (error) {
        console.error('Send OTP error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

/**
 * POST /api/otp/verify
 * Verifies OTP only (used for signup flow).
 */
router.post('/verify', async (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) {
            return res.status(400).json({ success: false, error: 'Email and OTP are required' });
        }

        const result = verifyOtp(email, otp);
        if (!result.valid) {
            return res.status(400).json({ success: false, error: result.error });
        }

        console.log(`✅ OTP verified for ${email}`);
        return res.json({ success: true });
    } catch (error) {
        console.error('Verify OTP error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

/**
 * POST /api/otp/verify-login
 * Verifies OTP then generates a Supabase magic link token for session creation.
 */
router.post('/verify-login', async (req, res) => {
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

        console.log(`✅ OTP login verified for ${email}`);
        return res.json({ success: true, token_hash: data.properties.hashed_token });
    } catch (error) {
        console.error('Verify-login error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

/**
 * POST /api/otp/confirm-email
 * Body: { userId: string }
 * Confirms user's email via admin API (since we already verified via our OTP).
 */
router.post('/confirm-email', async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ success: false, error: 'User ID is required' });
        }

        const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
            email_confirm: true,
        });

        if (error) {
            console.error('confirm-email error:', error.message);
            return res.status(500).json({ success: false, error: 'Failed to confirm email.' });
        }

        console.log(`✅ Email confirmed for user ${userId}`);
        return res.json({ success: true });
    } catch (error) {
        console.error('Confirm-email error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

/**
 * POST /api/otp/forgot-password
 * Body: { email: string }
 * Generates a Supabase recovery link and sends it via Gmail SMTP.
 */
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email || !email.includes('@')) {
            return res.status(400).json({ success: false, error: 'Valid email is required' });
        }

        // Check if user exists
        const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        if (listError) {
            return res.status(500).json({ success: false, error: 'Server error. Please try again.' });
        }
        const existing = users.find(u => u.email?.toLowerCase() === email.toLowerCase());
        if (!existing) {
            // Don't reveal if email exists — just say "sent" for security
            return res.json({ success: true });
        }

        // Generate recovery link via admin API
        const { data, error } = await supabaseAdmin.auth.admin.generateLink({
            type: 'recovery',
            email,
        });

        if (error) {
            console.error('generateLink recovery error:', error.message);
            return res.status(500).json({ success: false, error: 'Failed to generate reset link.' });
        }

        // Build a custom reset link with token_hash so our frontend can verify directly
        const appUrl = process.env.APP_URL || 'http://localhost:5173';
        const tokenHash = data.properties.hashed_token;
        const resetLink = `${appUrl}/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`;
        const emailResult = await sendPasswordResetEmail(email, resetLink);

        if (!emailResult.success) {
            return res.status(500).json({ success: false, error: 'Failed to send reset email.' });
        }

        console.log(`✅ Password reset link sent to ${email}`);
        return res.json({ success: true });
    } catch (error) {
        console.error('Forgot-password error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

export default router;
