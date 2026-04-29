import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../services/supabaseClient';
import { Lock, Eye, EyeOff, TrendingUp, ShieldCheck, Sparkles, CheckCircle } from 'lucide-react';

const FLOATING_ICONS = ['₿', 'Ξ', '◈', '₮', '◆', '▲', '●', '◎'];

export default function ResetPasswordPage() {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isReady, setIsReady] = useState(false);
    const [verifying, setVerifying] = useState(true);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    // On mount: extract token_hash from URL and verify it to establish a session
    useEffect(() => {
        const verifyToken = async () => {
            const tokenHash = searchParams.get('token_hash');
            const type = searchParams.get('type');

            if (tokenHash && type === 'recovery') {
                try {
                    const { data, error: verifyError } = await supabase.auth.verifyOtp({
                        token_hash: tokenHash,
                        type: 'recovery',
                    });

                    if (verifyError) {
                        console.error('Recovery verify error:', verifyError.message);
                        setError('This reset link is invalid or has expired. Please request a new one.');
                        setVerifying(false);
                        return;
                    }

                    if (data?.session) {
                        setIsReady(true);
                    } else {
                        setError('Could not establish a session. Please request a new reset link.');
                    }
                } catch (err) {
                    console.error('Token verification failed:', err);
                    setError('Something went wrong. Please request a new reset link.');
                }
            } else {
                // No token in URL — check if user arrived via Supabase redirect (hash fragments)
                const { data: { session } } = await supabase.auth.getSession();
                if (session) {
                    setIsReady(true);
                } else {
                    setError('No valid reset link found. Please request a password reset from the login page.');
                }
            }
            setVerifying(false);
        };

        verifyToken();
    }, [searchParams]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!password || password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        setIsSubmitting(true);

        const { error: updateError } = await supabase.auth.updateUser({
            password,
        });

        if (updateError) {
            setError(updateError.message);
            setIsSubmitting(false);
            return;
        }

        setSuccess(true);
        setIsSubmitting(false);

        // Sign out and redirect to login after 3 seconds
        setTimeout(async () => {
            await supabase.auth.signOut();
            navigate('/login', { replace: true });
        }, 3000);
    };

    const particles = FLOATING_ICONS.map((icon, i) => ({
        icon, delay: i * 1.5, duration: 12 + Math.random() * 8,
        left: 5 + (i * 12) + Math.random() * 8, size: 16 + Math.random() * 20,
    }));

    return (
        <div className="login-page">
            {/* Animated background */}
            <div className="login-bg">
                <div className="login-gradient-orb login-orb-1" />
                <div className="login-gradient-orb login-orb-2" />
                <div className="login-gradient-orb login-orb-3" />
                {particles.map((p, i) => (
                    <div key={i} className="login-particle" style={{
                        left: `${p.left}%`, animationDelay: `${p.delay}s`,
                        animationDuration: `${p.duration}s`, fontSize: `${p.size}px`,
                    }}>{p.icon}</div>
                ))}
            </div>

            <div className="login-container">
                <div className="login-card animate-fadeIn">
                    {/* Header */}
                    <div className="login-header">
                        <div className="login-logo">
                            <div className="login-logo-icon">
                                {success
                                    ? <CheckCircle className="w-7 h-7 text-white" />
                                    : <Lock className="w-7 h-7 text-white" />}
                            </div>
                            <div>
                                <h1 className="login-title">
                                    {success ? 'Password Updated!' : 'Reset Password'}
                                </h1>
                                <p className="login-subtitle">
                                    {success
                                        ? 'Redirecting to login...'
                                        : 'Create a new secure password'}
                                </p>
                            </div>
                        </div>
                        <div className="login-badge">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Secure</span>
                        </div>
                    </div>

                    {success ? (
                        <div className="login-success animate-fadeIn" style={{ textAlign: 'center', padding: '20px 0' }}>
                            <ShieldCheck className="w-5 h-5" style={{ margin: '0 auto 8px' }} />
                            <span>Your password has been updated successfully. Redirecting to login...</span>
                        </div>
                    ) : verifying ? (
                        <div style={{ textAlign: 'center', padding: '40px 0' }}>
                            <div className="login-spinner" style={{ margin: '0 auto 16px' }} />
                            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '14px' }}>
                                Verifying your reset link...
                            </p>
                        </div>
                    ) : error && !isReady ? (
                        <div style={{ textAlign: 'center', padding: '20px 0' }}>
                            <div className="login-error animate-fadeIn" style={{ marginBottom: '20px' }}>
                                <span>{error}</span>
                            </div>
                            <button onClick={() => navigate('/login', { replace: true })}
                                className="login-submit" style={{ marginTop: '8px' }}>
                                ← Back to Login
                            </button>
                        </div>
                    ) : isReady ? (
                        <form onSubmit={handleSubmit} className="login-form">
                            {error && (
                                <div className="login-error animate-fadeIn"><span>{error}</span></div>
                            )}

                            <div className="login-field">
                                <label className="login-label">New Password</label>
                                <div className="login-input-wrapper">
                                    <Lock className="login-input-icon" />
                                    <input
                                        id="reset-password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        className="login-input"
                                        autoComplete="new-password"
                                        autoFocus
                                    />
                                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                                        className="login-password-toggle">
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div className="login-field">
                                <label className="login-label">Confirm Password</label>
                                <div className="login-input-wrapper">
                                    <Lock className="login-input-icon" />
                                    <input
                                        id="reset-confirm-password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        placeholder="••••••••"
                                        className="login-input"
                                        autoComplete="new-password"
                                    />
                                </div>
                            </div>

                            {/* Password strength indicator */}
                            {password && (
                                <div className="password-strength animate-fadeIn">
                                    <div className="password-strength-bar">
                                        <div className={`password-strength-fill ${
                                            password.length >= 12 ? 'strong' :
                                            password.length >= 8 ? 'medium' : 'weak'
                                        }`} style={{
                                            width: password.length >= 12 ? '100%' :
                                                   password.length >= 8 ? '66%' : '33%'
                                        }} />
                                    </div>
                                    <span className={`password-strength-text ${
                                        password.length >= 12 ? 'strong' :
                                        password.length >= 8 ? 'medium' : 'weak'
                                    }`}>
                                        {password.length >= 12 ? 'Strong' :
                                         password.length >= 8 ? 'Medium' : 'Weak'}
                                    </span>
                                </div>
                            )}

                            <button type="submit" disabled={isSubmitting}
                                className="login-submit" id="reset-submit-btn">
                                {isSubmitting ? <div className="login-spinner" /> : (
                                    <>
                                        Update Password
                                        <ShieldCheck className="w-4 h-4" />
                                    </>
                                )}
                            </button>
                        </form>
                    ) : null}

                    <div className="login-demo">
                        <span className="login-demo-label">Secured by</span>
                        <span className="login-demo-value">Supabase Auth + Gmail OTP</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
