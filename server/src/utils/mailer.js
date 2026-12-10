const nodemailer = require('nodemailer');
const env = require('../config/env');

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (env.smtpHost) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser
        ? { user: env.smtpUser, pass: env.smtpPass }
        : undefined,
    });
    return cachedTransporter;
  }

  // Fallback to non-network stream transport in test/offline dev so reset flow never blocks
  if (env.nodeEnv === 'test') {
    cachedTransporter = nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
      buffer: true,
    });
    return cachedTransporter;
  }

  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
  } catch {
    cachedTransporter = nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
      buffer: true,
    });
  }

  return cachedTransporter;
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject: 'Reset your TenantOS password',
    text: `Hi ${name},\n\nReset your TenantOS password using the link below (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>Hi ${name},</p><p>Reset your TenantOS password using the link below (valid for 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });

  if (env.nodeEnv !== 'production' && env.nodeEnv !== 'test') {
    const preview = nodemailer.getTestMessageUrl(info);
    console.log(`[Auth Mail] Password reset link for ${to}: ${resetUrl}`);
    if (preview) {
      console.log(`[Auth Mail] Ethereal preview URL: ${preview}`);
    }
  }

  return info;
}

module.exports = {
  sendPasswordResetEmail,
};
