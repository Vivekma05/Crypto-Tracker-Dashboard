import { sendPasswordResetEmail } from '../_utils/mailer.js';
import { supabaseAdmin } from '../_utils/supabaseAdmin.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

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
        // VERCEL_URL is injected by Vercel automatically
        const appUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL 
            ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` 
            : process.env.VERCEL_URL 
                ? `https://${process.env.VERCEL_URL}` 
                : 'http://localhost:5173';
                
        const tokenHash = data.properties.hashed_token;
        const resetLink = `${appUrl}/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`;
        const emailResult = await sendPasswordResetEmail(email, resetLink);

        if (!emailResult.success) {
            return res.status(500).json({ success: false, error: 'Failed to send reset email.' });
        }

        return res.json({ success: true });
    } catch (error) {
        console.error('Forgot-password error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
}
