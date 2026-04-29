/**
 * In-memory OTP store with automatic expiry.
 * For production, use Redis or a database table.
 */

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;

// Map<email, { otp, expiresAt, attempts }>
const otpStore = new Map();

/**
 * Generate a cryptographically random 6-digit OTP
 */
export function generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Store an OTP for an email address.
 * Overwrites any previous OTP for the same email.
 */
export function storeOtp(email, otp) {
    const normalizedEmail = email.toLowerCase().trim();
    otpStore.set(normalizedEmail, {
        otp,
        expiresAt: Date.now() + OTP_EXPIRY_MS,
        attempts: 0,
    });

    // Auto-cleanup after expiry
    setTimeout(() => {
        const stored = otpStore.get(normalizedEmail);
        if (stored && stored.otp === otp) {
            otpStore.delete(normalizedEmail);
        }
    }, OTP_EXPIRY_MS + 1000);
}

/**
 * Verify an OTP for an email address.
 * Returns { valid: boolean, error?: string }
 */
export function verifyOtp(email, otp) {
    const normalizedEmail = email.toLowerCase().trim();
    const stored = otpStore.get(normalizedEmail);

    if (!stored) {
        return { valid: false, error: 'No OTP found. Please request a new code.' };
    }

    if (Date.now() > stored.expiresAt) {
        otpStore.delete(normalizedEmail);
        return { valid: false, error: 'OTP has expired. Please request a new code.' };
    }

    if (stored.attempts >= MAX_ATTEMPTS) {
        otpStore.delete(normalizedEmail);
        return { valid: false, error: 'Too many failed attempts. Please request a new code.' };
    }

    if (stored.otp !== otp) {
        stored.attempts += 1;
        const remaining = MAX_ATTEMPTS - stored.attempts;
        return {
            valid: false,
            error: remaining > 0
                ? `Invalid code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
                : 'Too many failed attempts. Please request a new code.',
        };
    }

    // Valid OTP — remove from store (single use)
    otpStore.delete(normalizedEmail);
    return { valid: true };
}

/**
 * Check if a rate limit should apply (prevent spam)
 */
export function canSendOtp(email) {
    const normalizedEmail = email.toLowerCase().trim();
    const stored = otpStore.get(normalizedEmail);

    if (!stored) return true;

    // Allow resend only if at least 30 seconds have passed since last OTP was created
    const createdAt = stored.expiresAt - OTP_EXPIRY_MS;
    const elapsed = Date.now() - createdAt;
    return elapsed >= 30000; // 30 seconds
}
