import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const GMAIL_USER = process.env.GMAIL_USER;
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD;

if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    console.error('⚠️  Missing GMAIL_USER or GMAIL_APP_PASSWORD in .env');
    console.error('   Generate an App Password at: https://myaccount.google.com/apppasswords');
}

// Create Gmail SMTP transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: GMAIL_USER,
        pass: GMAIL_APP_PASSWORD,
    },
});

/**
 * Send OTP email via Gmail SMTP
 */
export async function sendOtpEmail(toEmail, otp) {
    const mailOptions = {
        from: `"CryptoTrack Security" <${GMAIL_USER}>`,
        to: toEmail,
        subject: `🔐 Your CryptoTrack Login Code: ${otp}`,
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0; padding:0; background-color:#0f0c29; font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #0f0c29, #302b63, #24243e); padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px; background: rgba(30,41,59,0.95); border-radius:20px; border:1px solid rgba(99,102,241,0.2); box-shadow: 0 24px 80px rgba(0,0,0,0.4);">
                    <!-- Header -->
                    <tr>
                        <td style="padding:36px 36px 0;">
                            <table cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="width:48px; height:48px; background:linear-gradient(135deg,#6366f1,#06b6d4); border-radius:14px; text-align:center; vertical-align:middle;">
                                        <span style="font-size:22px;">📈</span>
                                    </td>
                                    <td style="padding-left:14px;">
                                        <div style="font-size:22px; font-weight:800; color:#f1f5f9;">CryptoTrack</div>
                                        <div style="font-size:13px; color:rgba(255,255,255,0.45); margin-top:2px;">Login Verification</div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding:28px 36px;">
                            <p style="color:rgba(255,255,255,0.7); font-size:15px; line-height:1.6; margin:0 0 24px;">
                                Use the following code to complete your login. This code will expire in <strong style="color:#818cf8;">5 minutes</strong>.
                            </p>

                            <!-- OTP Code -->
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding:20px 0;">
                                        <div style="display:inline-block; background:rgba(99,102,241,0.08); border:2px solid rgba(99,102,241,0.25); border-radius:16px; padding:20px 40px;">
                                            <span style="font-size:36px; font-weight:800; letter-spacing:12px; color:#a5b4fc; font-family:'SF Mono','Fira Code',monospace;">
                                                ${otp}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            </table>

                            <p style="color:rgba(255,255,255,0.4); font-size:13px; line-height:1.5; margin:20px 0 0; text-align:center;">
                                If you didn't request this code, you can safely ignore this email. Someone may have entered your email address by mistake.
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding:0 36px 32px;">
                            <div style="border-top:1px solid rgba(255,255,255,0.06); padding-top:20px; text-align:center;">
                                <span style="font-size:11px; color:rgba(255,255,255,0.25); text-transform:uppercase; letter-spacing:1px;">
                                    Secured by CryptoTrack • Do not share this code
                                </span>
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `,
        text: `Your CryptoTrack login verification code is: ${otp}\n\nThis code expires in 5 minutes.\nIf you didn't request this, please ignore this email.`,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        console.log(`📧 OTP email sent to ${toEmail} (messageId: ${info.messageId})`);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error(`❌ Failed to send OTP email to ${toEmail}:`, error.message);
        return { success: false, error: error.message };
    }
}

/**
 * Send Password Reset email via Gmail SMTP
 */
export async function sendPasswordResetEmail(toEmail, resetLink) {
    const mailOptions = {
        from: `"CryptoTrack Security" <${GMAIL_USER}>`,
        to: toEmail,
        subject: `🔑 Reset Your CryptoTrack Password`,
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0; padding:0; background-color:#0f0c29; font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #0f0c29, #302b63, #24243e); padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px; background: rgba(30,41,59,0.95); border-radius:20px; border:1px solid rgba(99,102,241,0.2); box-shadow: 0 24px 80px rgba(0,0,0,0.4);">
                    <!-- Header -->
                    <tr>
                        <td style="padding:36px 36px 0;">
                            <table cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="width:48px; height:48px; background:linear-gradient(135deg,#6366f1,#06b6d4); border-radius:14px; text-align:center; vertical-align:middle;">
                                        <span style="font-size:22px;">🔑</span>
                                    </td>
                                    <td style="padding-left:14px;">
                                        <div style="font-size:22px; font-weight:800; color:#f1f5f9;">CryptoTrack</div>
                                        <div style="font-size:13px; color:rgba(255,255,255,0.45); margin-top:2px;">Password Reset</div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding:28px 36px;">
                            <p style="color:rgba(255,255,255,0.7); font-size:15px; line-height:1.6; margin:0 0 24px;">
                                We received a request to reset your password. Click the button below to create a new password. This link will expire in <strong style="color:#818cf8;">1 hour</strong>.
                            </p>

                            <!-- Reset Button -->
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding:10px 0 20px;">
                                        <a href="${resetLink}" style="display:inline-block; background:linear-gradient(135deg,#6366f1,#4f46e5); color:#ffffff; font-size:16px; font-weight:700; text-decoration:none; padding:16px 48px; border-radius:14px; box-shadow: 0 8px 24px rgba(99,102,241,0.4);">
                                            Reset Password
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="color:rgba(255,255,255,0.4); font-size:13px; line-height:1.5; margin:16px 0 0; text-align:center;">
                                If the button doesn't work, copy and paste this link into your browser:<br>
                                <a href="${resetLink}" style="color:#818cf8; word-break:break-all; font-size:12px;">${resetLink}</a>
                            </p>

                            <p style="color:rgba(255,255,255,0.35); font-size:13px; line-height:1.5; margin:20px 0 0; text-align:center;">
                                If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding:0 36px 32px;">
                            <div style="border-top:1px solid rgba(255,255,255,0.06); padding-top:20px; text-align:center;">
                                <span style="font-size:11px; color:rgba(255,255,255,0.25); text-transform:uppercase; letter-spacing:1px;">
                                    Secured by CryptoTrack • Never share this link
                                </span>
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `,
        text: `Reset your CryptoTrack password:\n\n${resetLink}\n\nThis link expires in 1 hour.\nIf you didn't request this, please ignore this email.`,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        console.log(`📧 Password reset email sent to ${toEmail} (messageId: ${info.messageId})`);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error(`❌ Failed to send reset email to ${toEmail}:`, error.message);
        return { success: false, error: error.message };
    }
}
