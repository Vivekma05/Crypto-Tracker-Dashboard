/**
 * In-memory OTP store with automatic expiry.
 * NOTE: On Vercel serverless, each function invocation may run in a different
 * container, so in-memory state is NOT shared across requests. For production,
 * use a database (e.g., Supabase table) or Redis.
 * 
 * This works for basic usage because Vercel tends to reuse warm containers
 * for short periods, but OTPs may be lost if the container is recycled.
 */

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;

// Map<email, { otp, expiresAt, attempts }>
const otpStore = new Map();

export function generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

export function storeOtp(email, otp) {
    const normalizedEmail = email.toLowerCase().trim();
    otpStore.set(normalizedEmail, {
        otp,
        expiresAt: Date.now() + OTP_EXPIRY_MS,
        attempts: 0,
    });

    setTimeout(() => {
        const stored = otpStore.get(normalizedEmail);
        if (stored && stored.otp === otp) {
            otpStore.delete(normalizedEmail);
        }
    }, OTP_EXPIRY_MS + 1000);
}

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

    otpStore.delete(normalizedEmail);
    return { valid: true };
}

export function canSendOtp(email) {
    const normalizedEmail = email.toLowerCase().trim();
    const stored = otpStore.get(normalizedEmail);

    if (!stored) return true;

    const createdAt = stored.expiresAt - OTP_EXPIRY_MS;
    const elapsed = Date.now() - createdAt;
    return elapsed >= 30000;
}
