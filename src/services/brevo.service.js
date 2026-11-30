const nodemailer = require("nodemailer");

function isBrevoConfigured() {
  const port = Number(process.env.BREVO_SMTP_PORT);
  return Boolean(
    process.env.BREVO_SMTP_HOST
    && Number.isInteger(port)
    && port > 0
    && port <= 65535
    && process.env.BREVO_SMTP_USER
    && process.env.BREVO_SMTP_PASSWORD
    && process.env.MAIL_FROM
  );
}

async function sendBrevoEmail({ to, subject, htmlContent, textContent }) {
  if (!isBrevoConfigured()) {
    throw new Error("Brevo SMTP is not configured.");
  }

  const port = Number(process.env.BREVO_SMTP_PORT);
  const transporter = nodemailer.createTransport({
    host: process.env.BREVO_SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.BREVO_SMTP_USER,
      pass: process.env.BREVO_SMTP_PASSWORD
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000
  });

  await transporter.sendMail({
    from: {
      name: process.env.MAIL_FROM_NAME || "Ankit",
      address: process.env.MAIL_FROM
    },
    to,
    cc: process.env.MAIL_CC || "anksappdevelopment1999@gmail.com",
    subject,
    html: htmlContent,
    text: textContent
  });
}

module.exports = { isBrevoConfigured, sendBrevoEmail };
