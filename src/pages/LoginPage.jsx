import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    Eye, EyeOff, Mail, Lock, User, TrendingUp, ArrowRight,
    Sparkles, ShieldCheck, ArrowLeft, RefreshCw, KeyRound, MessageSquare
} from 'lucide-react';

const FLOATING_ICONS = ['₿', 'Ξ', '◈', '₮', '◆', '▲', '●', '◎'];
const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60;

function FloatingParticle({ icon, delay, duration, left, size }) {
    return (
        <div className="login-particle" style={{
            left: `${left}%`, animationDelay: `${delay}s`,
            animationDuration: `${duration}s`, fontSize: `${size}px`,
        }}>{icon}</div>
    );
}

function OtpInput({ value, onChange, disabled, autoSubmit }) {
    const inputRefs = useRef([]);

    const handleChange = (index, e) => {
        const val = e.target.value;
        if (!/^\d*$/.test(val)) return;
        const newOtp = value.split('');
        newOtp[index] = val.slice(-1);
        const joined = newOtp.join('');
        onChange(joined);
        if (val && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !value[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
            const newOtp = value.split('');
            newOtp[index - 1] = '';
            onChange(newOtp.join(''));
        }
        if (e.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
        if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
        onChange(pasted.padEnd(OTP_LENGTH, ''));
        inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
    };

    return (
        <div className="otp-input-group">
            {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                <input
                    key={i}
                    ref={(el) => (inputRefs.current[i] = el)}
                    type="text" inputMode="numeric" maxLength={1}
                    value={value[i] || ''}
                    onChange={(e) => handleChange(i, e)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    onPaste={i === 0 ? handlePaste : undefined}
                    disabled={disabled}
                    className={`otp-digit ${value[i] ? 'otp-digit-filled' : ''}`}
                    autoFocus={i === 0}
                    id={`otp-digit-${i}`}
                />
            ))}
        </div>
    );
}

export default function LoginPage() {
    // Mode: 'signin' | 'signup'
    const [mode, setMode] = useState('signin');
    // Login method: 'password' | 'otp'
    const [loginMethod, setLoginMethod] = useState('password');

    // Form fields
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // OTP state
    const [otpStep, setOtpStep] = useState(false);
    const [otp, setOtp] = useState('');
    const [resendCooldown, setResendCooldown] = useState(0);

    // UI state
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [forgotPassword, setForgotPassword] = useState(false);
    const [resetEmailSent, setResetEmailSent] = useState(false);

    // Pending signup data (stored when OTP is sent, used after verification)
    const [pendingSignup, setPendingSignup] = useState(null);

    const { loginWithPassword, loginWithOtp, sendOtp, verifyOtp, register, user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from?.pathname || '/';

    useEffect(() => {
        if (user) navigate(from, { replace: true });
    }, [user, navigate, from]);

    // Resend cooldown timer
    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => setResendCooldown(p => Math.max(0, p - 1)), 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    // Auto-submit OTP when all 6 digits are entered
    useEffect(() => {
        if (otp.length === OTP_LENGTH && otpStep && !isSubmitting) {
            handleOtpVerify();
        }
    }, [otp]);

    // ─── SIGN IN WITH PASSWORD ───────────────────────────────────────
    const handlePasswordLogin = async (e) => {
        e.preventDefault();
        setError(''); setSuccessMsg('');
        if (!email.trim() || !password) {
            setError('Please fill in all fields'); return;
        }
        setIsSubmitting(true);
        const result = await loginWithPassword(email.trim(), password);
        if (!result.success) setError(result.error);
        setIsSubmitting(false);
    };

    // ─── SIGN IN WITH OTP: Step 1 - Send OTP ────────────────────────
    const handleOtpSend = async (e) => {
        e.preventDefault();
        setError(''); setSuccessMsg('');
        if (!email.trim()) { setError('Please enter your email'); return; }
        setIsSubmitting(true);

        const result = await sendOtp(email.trim());
        if (result.success) {
            setOtpStep(true);
            setResendCooldown(RESEND_COOLDOWN);
            setSuccessMsg('A 6-digit code has been sent to your email');
        } else {
            setError(result.error);
        }
        setIsSubmitting(false);
    };

    // ─── SIGN IN WITH OTP: Step 2 - Verify OTP ──────────────────────
    const handleOtpLogin = async () => {
        setError(''); setSuccessMsg('');
        if (otp.length !== OTP_LENGTH) { setError('Enter the complete 6-digit code'); return; }
        setIsSubmitting(true);

        const result = await loginWithOtp(email.trim(), otp);
        if (!result.success) { setError(result.error); setOtp(''); }
        setIsSubmitting(false);
    };

    // ─── SIGN UP: Step 1 - Send OTP ─────────────────────────────────
    const handleSignupSendOtp = async (e) => {
        e.preventDefault();
        setError(''); setSuccessMsg('');
        if (!name.trim()) { setError('Name is required'); return; }
        if (!email.trim()) { setError('Email is required'); return; }
        if (!password || password.length < 6) {
            setError('Password must be at least 6 characters'); return;
        }
        setIsSubmitting(true);

        const result = await sendOtp(email.trim(), 'signup');
        if (result.success) {
            setPendingSignup({ name: name.trim(), email: email.trim(), password });
            setOtpStep(true);
            setResendCooldown(RESEND_COOLDOWN);
            setSuccessMsg('A verification code has been sent to your email');
        } else {
            setError(result.error);
        }
        setIsSubmitting(false);
    };

    // ─── SIGN UP: Step 2 - Verify OTP & Create Account ──────────────
    const handleSignupVerify = async () => {
        setError(''); setSuccessMsg('');
        if (otp.length !== OTP_LENGTH) { setError('Enter the complete 6-digit code'); return; }
        setIsSubmitting(true);

        const verifyResult = await verifyOtp(pendingSignup.email, otp);
        if (!verifyResult.success) {
            setError(verifyResult.error); setOtp('');
            setIsSubmitting(false); return;
        }

        const regResult = await register(pendingSignup.name, pendingSignup.email, pendingSignup.password);
        if (!regResult.success) {
            setError(regResult.error); setOtp('');
        }
        setPendingSignup(null);
        setIsSubmitting(false);
    };

    // ─── OTP VERIFY DISPATCHER ───────────────────────────────────────
    const handleOtpVerify = () => {
        if (mode === 'signin') handleOtpLogin();
        else handleSignupVerify();
    };

    // ─── RESEND OTP ──────────────────────────────────────────────────
    const handleResend = async () => {
        if (resendCooldown > 0) return;
        setError(''); setSuccessMsg('');
        setIsSubmitting(true);
        const result = await sendOtp(email.trim());
        if (result.success) {
            setResendCooldown(RESEND_COOLDOWN);
            setSuccessMsg('A new code has been sent');
            setOtp('');
        } else { setError(result.error); }
        setIsSubmitting(false);
    };

    // ─── BACK FROM OTP ───────────────────────────────────────────────
    const handleBackFromOtp = () => {
        setOtpStep(false); setOtp(''); setError(''); setSuccessMsg('');
        setResendCooldown(0); setPendingSignup(null);
    };

    // ─── FORGOT PASSWORD ─────────────────────────────────────────────
    const handleForgotPassword = async (e) => {
        e.preventDefault();
        setError(''); setSuccessMsg('');
        if (!email.trim()) { setError('Please enter your email address'); return; }
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/otp/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setError(data.error || 'Failed to send reset link');
            } else {
                setResetEmailSent(true);
                setSuccessMsg('Password reset link has been sent to your email');
            }
        } catch (err) {
            setError('Network error. Please try again.');
        }
        setIsSubmitting(false);
    };

    // ─── SWITCH MODE ─────────────────────────────────────────────────
    const switchMode = (newMode) => {
        setMode(newMode); setError(''); setSuccessMsg('');
        setEmail(''); setPassword(''); setName('');
        setOtpStep(false); setOtp(''); setPendingSignup(null);
        setResendCooldown(0); setLoginMethod('password');
        setForgotPassword(false); setResetEmailSent(false);
    };

    const particles = FLOATING_ICONS.map((icon, i) => ({
        icon, delay: i * 1.5, duration: 12 + Math.random() * 8,
        left: 5 + (i * 12) + Math.random() * 8, size: 16 + Math.random() * 20,
    }));

    // ─── OTP VERIFICATION SCREEN (shared for both sign-in & sign-up) ─
    const renderOtpScreen = () => (
        <div className="otp-section animate-fadeIn">
            <div className="otp-email-badge">
                <Mail className="w-4 h-4" />
                <span>{email}</span>
            </div>
            <div className="login-field">
                <label className="login-label" style={{ textAlign: 'center' }}>
                    Enter 6-digit verification code
                </label>
                <OtpInput value={otp} onChange={setOtp} disabled={isSubmitting} />
            </div>
            <button
                onClick={handleOtpVerify}
                disabled={isSubmitting || otp.length !== OTP_LENGTH}
                className="login-submit" id="otp-verify-btn"
            >
                {isSubmitting ? <div className="login-spinner" /> : (
                    <>
                        {mode === 'signin' ? 'Verify & Sign In' : 'Verify & Create Account'}
                        <ShieldCheck className="w-4 h-4" />
                    </>
                )}
            </button>
            <div className="otp-actions">
                <button onClick={handleResend} disabled={resendCooldown > 0}
                    className="otp-resend-btn" id="otp-resend-btn">
                    <RefreshCw className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                </button>
                <button onClick={handleBackFromOtp} className="otp-back-btn" id="otp-back-btn">
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
            </div>
        </div>
    );

    // ─── SIGN IN FORM ────────────────────────────────────────────────
    const renderSignInForm = () => (
        <>
            {/* Login method toggle */}
            <div className="login-method-toggle">
                <button
                    type="button"
                    className={`login-method-btn ${loginMethod === 'password' ? 'active' : ''}`}
                    onClick={() => { setLoginMethod('password'); setError(''); }}
                >
                    <KeyRound className="w-3.5 h-3.5" /> Password
                </button>
                <button
                    type="button"
                    className={`login-method-btn ${loginMethod === 'otp' ? 'active' : ''}`}
                    onClick={() => { setLoginMethod('otp'); setError(''); }}
                >
                    <MessageSquare className="w-3.5 h-3.5" /> OTP
                </button>
            </div>

            <form onSubmit={loginMethod === 'password' ? handlePasswordLogin : handleOtpSend}
                className="login-form">
                <div className="login-field">
                    <label className="login-label">Email Address</label>
                    <div className="login-input-wrapper">
                        <Mail className="login-input-icon" />
                        <input id="login-email" type="email" value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="you@example.com" className="login-input"
                            autoComplete="email" />
                    </div>
                </div>

                {loginMethod === 'password' && (
                    <div className="login-field animate-fadeIn">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="login-label">Password</label>
                            <button type="button" onClick={() => { setForgotPassword(true); setError(''); setSuccessMsg(''); }}
                                className="forgot-password-link" id="forgot-password-link">
                                Forgot Password?
                            </button>
                        </div>
                        <div className="login-input-wrapper">
                            <Lock className="login-input-icon" />
                            <input id="login-password"
                                type={showPassword ? 'text' : 'password'}
                                value={password} onChange={e => setPassword(e.target.value)}
                                placeholder="••••••••" className="login-input"
                                autoComplete="current-password" />
                            <button type="button" onClick={() => setShowPassword(!showPassword)}
                                className="login-password-toggle">
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>
                )}

                {loginMethod === 'otp' && (
                    <div className="otp-security-note animate-fadeIn">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>A 6-digit code will be sent to your email</span>
                    </div>
                )}

                <button type="submit" disabled={isSubmitting}
                    className="login-submit" id="login-submit-btn">
                    {isSubmitting ? <div className="login-spinner" /> : (
                        <>
                            {loginMethod === 'password' ? 'Sign In' : 'Send OTP'}
                            <ArrowRight className="w-4 h-4" />
                        </>
                    )}
                </button>
            </form>
        </>
    );

    // ─── SIGN UP FORM ────────────────────────────────────────────────
    const renderSignUpForm = () => (
        <form onSubmit={handleSignupSendOtp} className="login-form">
            <div className="login-field">
                <label className="login-label">Full Name</label>
                <div className="login-input-wrapper">
                    <User className="login-input-icon" />
                    <input id="signup-name" type="text" value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="John Doe" className="login-input"
                        autoComplete="name" />
                </div>
            </div>
            <div className="login-field">
                <label className="login-label">Email Address</label>
                <div className="login-input-wrapper">
                    <Mail className="login-input-icon" />
                    <input id="signup-email" type="email" value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="you@example.com" className="login-input"
                        autoComplete="email" />
                </div>
            </div>
            <div className="login-field">
                <label className="login-label">Password</label>
                <div className="login-input-wrapper">
                    <Lock className="login-input-icon" />
                    <input id="signup-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password} onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••" className="login-input"
                        autoComplete="new-password" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                        className="login-password-toggle">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>
            </div>
            <div className="otp-security-note animate-fadeIn">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Email verification via OTP required</span>
            </div>
            <button type="submit" disabled={isSubmitting}
                className="login-submit" id="signup-submit-btn">
                {isSubmitting ? <div className="login-spinner" /> : (
                    <> Create Account <ArrowRight className="w-4 h-4" /> </>
                )}
            </button>
        </form>
    );

    // ─── FORGOT PASSWORD FORM ────────────────────────────────────────
    const renderForgotPassword = () => (
        <div className="animate-fadeIn">
            {resetEmailSent ? (
                <div style={{ textAlign: 'center', padding: '16px 0' }}>
                    <Mail className="w-10 h-10" style={{ margin: '0 auto 16px', color: '#6ee7b7' }} />
                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '14px', lineHeight: '1.6', marginBottom: '20px' }}>
                        We've sent a password reset link to <strong style={{ color: '#a5b4fc' }}>{email}</strong>. Check your inbox and click the link to set a new password.
                    </p>
                    <button onClick={() => { setForgotPassword(false); setResetEmailSent(false); setSuccessMsg(''); }}
                        className="login-submit" id="back-to-login-btn" style={{ marginTop: '8px' }}>
                        <ArrowLeft className="w-4 h-4" /> Back to Sign In
                    </button>
                </div>
            ) : (
                <form onSubmit={handleForgotPassword} className="login-form">
                    <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px', lineHeight: '1.6', marginBottom: '20px' }}>
                        Enter your registered email address and we'll send you a link to reset your password.
                    </p>
                    <div className="login-field">
                        <label className="login-label">Email Address</label>
                        <div className="login-input-wrapper">
                            <Mail className="login-input-icon" />
                            <input id="forgot-email" type="email" value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="you@example.com" className="login-input"
                                autoComplete="email" autoFocus />
                        </div>
                    </div>
                    <button type="submit" disabled={isSubmitting}
                        className="login-submit" id="forgot-submit-btn">
                        {isSubmitting ? <div className="login-spinner" /> : (
                            <> Send Reset Link <ArrowRight className="w-4 h-4" /> </>
                        )}
                    </button>
                    <button type="button" onClick={() => { setForgotPassword(false); setError(''); setSuccessMsg(''); }}
                        className="otp-back-btn" style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }}>
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                    </button>
                </form>
            )}
        </div>
    );

    return (
        <div className="login-page">
            {/* Animated background */}
            <div className="login-bg">
                <div className="login-gradient-orb login-orb-1" />
                <div className="login-gradient-orb login-orb-2" />
                <div className="login-gradient-orb login-orb-3" />
                {particles.map((p, i) => <FloatingParticle key={i} {...p} />)}
            </div>

            <div className="login-container">
                <div className="login-card animate-fadeIn">
                    {/* Header */}
                    <div className="login-header">
                        <div className="login-logo">
                            <div className="login-logo-icon">
                                {forgotPassword
                                    ? <Lock className="w-7 h-7 text-white" />
                                    : otpStep
                                        ? <ShieldCheck className="w-7 h-7 text-white" />
                                        : <TrendingUp className="w-7 h-7 text-white" />}
                            </div>
                            <div>
                                <h1 className="login-title">
                                    {forgotPassword ? 'Forgot Password'
                                        : otpStep ? 'Verify OTP' : 'CryptoTrack'}
                                </h1>
                                <p className="login-subtitle">
                                    {forgotPassword ? 'Reset your password'
                                        : otpStep ? 'Enter the code sent to your email'
                                            : mode === 'signin' ? 'Welcome back'
                                                : 'Create your account'}
                                </p>
                            </div>
                        </div>
                        <div className="login-badge">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{otpStep ? '2FA' : 'Pro'}</span>
                        </div>
                    </div>

                    {/* Mode tabs (hidden during OTP step and forgot password) */}
                    {!otpStep && !forgotPassword && (
                        <div className="login-mode-tabs">
                            <button
                                className={`login-mode-tab ${mode === 'signin' ? 'active' : ''}`}
                                onClick={() => switchMode('signin')}>Sign In</button>
                            <button
                                className={`login-mode-tab ${mode === 'signup' ? 'active' : ''}`}
                                onClick={() => switchMode('signup')}>Sign Up</button>
                        </div>
                    )}

                    {/* Messages */}
                    {successMsg && (
                        <div className="login-success animate-fadeIn">
                            <ShieldCheck className="w-4 h-4" /><span>{successMsg}</span>
                        </div>
                    )}
                    {error && (
                        <div className="login-error animate-fadeIn"><span>{error}</span></div>
                    )}

                    {/* Content */}
                    {forgotPassword
                        ? renderForgotPassword()
                        : otpStep
                            ? renderOtpScreen()
                            : mode === 'signin'
                                ? renderSignInForm()
                                : renderSignUpForm()
                    }

                    {/* Footer */}
                    <div className="login-demo">
                        <span className="login-demo-label">Secured by</span>
                        <span className="login-demo-value">Supabase Auth + Gmail OTP</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
