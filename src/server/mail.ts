import nodemailer from 'nodemailer';

const siteUrl = () => {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:3000')).replace(/\/$/, '');
};

export const sendResetEmail = async (to: string, token: string) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, EMAIL_FROM } = process.env;
  if (!SMTP_HOST) throw new Error('SMTP_HOST is not set, so password-reset emails cannot be sent.');

  const port = Number(SMTP_PORT) || 465;
  const link = `${siteUrl()}/reset-password?code=${token}`;
  await nodemailer
    .createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: SMTP_USERNAME ? { user: SMTP_USERNAME, pass: SMTP_PASSWORD } : undefined,
    })
    .sendMail({
      from: { name: 'Tanbirul Academy', address: EMAIL_FROM || SMTP_USERNAME || 'no-reply@tanbirulacademy.local' },
      to,
      subject: 'Reset your Tanbirul Academy password',
      text: `Choose a new password here (the link works for one hour):\n${link}\n\nIf you did not ask for this, ignore this email.`,
      html: [
        '<p>We received a request to reset your password.</p>',
        `<p><a href="${link}">Choose a new password</a> (the link works for one hour).</p>`,
        '<p>If you did not ask for this, you can ignore this email.</p>',
      ].join('\n'),
    });
};
