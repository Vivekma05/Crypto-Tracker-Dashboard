import { supabaseAdmin } from '../_utils/supabaseAdmin.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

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

        return res.json({ success: true });
    } catch (error) {
        console.error('Confirm-email error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
}
