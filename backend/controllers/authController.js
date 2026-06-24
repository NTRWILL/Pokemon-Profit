import { getDb } from '../database/index.js';
import { sanitizeUsername } from '../models/userModel.js';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const isDebugEmail = !process.env.SMTP_HOST;

const transportPromise = (async () => {
  if (process.env.SMTP_HOST) {
    const transportConfig = {
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true'
    };
    if (process.env.SMTP_USER) {
      transportConfig.auth = {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      };
    }
    return nodemailer.createTransport(transportConfig);
  }

  const testAccount = await nodemailer.createTestAccount();
  const transportConfig = {
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass
    }
  };
  console.info('Ethereal email account created for development:', testAccount.user);
  return nodemailer.createTransport(transportConfig);
})();

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function generateToken() {
  return crypto.randomBytes(24).toString('hex');
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function buildFrontendUrl(path, params) {
  const url = new URL(path, FRONTEND_URL);
  Object.entries(params).forEach(([key, value]) => {
    if (value != null) url.searchParams.set(key, value);
  });
  return url.toString();
}

async function sendEmail({ to, subject, text, html }) {
  const transport = await transportPromise;
  const info = await transport.sendMail({
    from: 'no-reply@pokemonprofit.local',
    to,
    subject,
    text,
    html
  });

  if (isDebugEmail) {
    info.previewUrl = nodemailer.getTestMessageUrl(info);
    console.info('E-mail entregue via Ethereal (dev):', {
      to,
      subject,
      previewUrl: info.previewUrl
    });
  }

  return info;
}

export async function register(req, res) {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Nome, e-mail e senha sao obrigatorios.' });
  }

  const normalized = sanitizeUsername(username);
  const normalizedEmail = normalizeEmail(email);
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR username = ?').get(normalizedEmail, normalized);
  if (existing) {
    return res.status(409).json({ message: 'E-mail ou usuario ja cadastrado.' });
  }

  const id = crypto.randomUUID();
  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO users (id, username, email, passwordHash, emailConfirmed, inflationRate, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, 1, 10, ?, ?)
  `).run(id, normalized, normalizedEmail, passwordHash, now, now);

  return res.status(201).json({
    id,
    username: normalized,
    email: normalizedEmail,
    message: 'Cadastro criado. Faça login.'
  });
}

export async function confirmEmail(req, res) {
  const { email, token } = req.body;
  if (!email || !token) {
    return res.status(400).json({ message: 'E-mail e token sao obrigatorios.' });
  }

  const normalizedEmail = normalizeEmail(email);
  const db = getDb();
  const user = db.prepare('SELECT id, emailConfirmed, confirmationToken FROM users WHERE email = ?').get(normalizedEmail);
  if (!user) {
    return res.status(404).json({ message: 'Usuario nao encontrado.' });
  }

  if (user.emailConfirmed) {
    return res.json({ message: 'E-mail ja confirmado.' });
  }

  if (user.confirmationToken !== token) {
    return res.status(400).json({ message: 'Token de confirmacao invalido.' });
  }

  db.prepare('UPDATE users SET emailConfirmed = 1, confirmationToken = NULL, updatedAt = ? WHERE id = ?').run(new Date().toISOString(), user.id);
  return res.json({ message: 'E-mail confirmado com sucesso.' });
}

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'E-mail e senha sao obrigatorios.' });
  }

  const normalizedEmail = normalizeEmail(email);
  const db = getDb();
  const passwordHash = hashPassword(password);
  const user = db.prepare('SELECT id, username, inflationRate FROM users WHERE email = ? AND passwordHash = ?').get(normalizedEmail, passwordHash);

  if (!user) {
    return res.status(401).json({ message: 'E-mail ou senha invalidos.' });
  }

  return res.json({ id: user.id, username: user.username, inflationRate: user.inflationRate });
}

export async function forgotPassword(req, res) {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'E-mail e obrigatorio.' });
  }

  const normalizedEmail = normalizeEmail(email);
  const db = getDb();
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (!user) {
    return res.status(404).json({ message: 'Usuario nao encontrado.' });
  }

  const resetToken = generateToken();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60).toISOString();
  db.prepare('UPDATE users SET resetToken = ?, resetTokenExpiresAt = ?, updatedAt = ? WHERE id = ?').run(resetToken, expiresAt, new Date().toISOString(), user.id);

  const resetLink = buildFrontendUrl('/', {
    resetEmail: normalizedEmail,
    resetToken: resetToken
  });

  const info = await sendEmail({
    to: normalizedEmail,
    subject: 'Recuperacao de senha',
    text: `Para redefinir sua senha, clique no link abaixo:\n\n${resetLink}\n\nSe o link nao funcionar, copie e cole no navegador.`,
    html: `<p>Para redefinir sua senha, clique no link abaixo:</p><p><a href="${resetLink}">${resetLink}</a></p>`
  });

  const responsePayload = { message: 'Token de recuperacao enviado para o e-mail.' };
  if (isDebugEmail) {
    responsePayload.debugLink = resetLink;
    if (info.previewUrl) {
      responsePayload.debugEmailPreview = info.previewUrl;
    }
  }

  return res.json(responsePayload);
}

export async function resetPassword(req, res) {
  const { email, token, password } = req.body;
  if (!email || !token || !password) {
    return res.status(400).json({ message: 'E-mail, token e nova senha sao obrigatorios.' });
  }

  const normalizedEmail = normalizeEmail(email);
  const db = getDb();
  const user = db.prepare('SELECT id, resetToken, resetTokenExpiresAt FROM users WHERE email = ?').get(normalizedEmail);
  if (!user) {
    return res.status(404).json({ message: 'Usuario nao encontrado.' });
  }

  if (!user.resetToken || user.resetToken !== token) {
    return res.status(400).json({ message: 'Token de recuperacao invalido.' });
  }

  if (!user.resetTokenExpiresAt || new Date(user.resetTokenExpiresAt) < new Date()) {
    return res.status(400).json({ message: 'Token expirado.' });
  }

  const passwordHash = hashPassword(password);
  db.prepare('UPDATE users SET passwordHash = ?, resetToken = NULL, resetTokenExpiresAt = NULL, updatedAt = ? WHERE id = ?').run(passwordHash, new Date().toISOString(), user.id);

  return res.json({ message: 'Senha redefinida com sucesso.' });
}
