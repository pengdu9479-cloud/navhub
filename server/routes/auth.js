import express from 'express';
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  checkLoginAllowed,
  recordLoginFailure,
  clearLoginFailures,
  authEpoch,
  bumpAuthEpoch,
} from '../auth.js';
import { getSetting, setSetting, isInitialized } from '../db.js';
import { seedContent } from '../seed.js';
import { cleanText, badRequest } from '../util.js';
import { VERSION } from '../config.js';

const router = express.Router();

router.get('/status', (req, res) => {
  res.json({
    initialized: isInitialized(),
    siteTitle: getSetting('site_title', '导航坞'),
    version: VERSION,
  });
});

router.post('/setup', async (req, res) => {
  if (isInitialized()) {
    return res.status(409).json({ error: '系统已经初始化，请直接登录' });
  }

  const password = cleanText(req.body?.password, { max: 200, field: '密码', required: true });
  if (password.length < 6) throw badRequest('密码至少需要 6 位');
  const siteTitle =
    cleanText(req.body?.siteTitle, { max: 40, field: '站点标题' }) || '导航坞';

  const hash = await hashPassword(password);
  setSetting('password_hash', hash);
  setSetting('auth_epoch', '1');
  setSetting('site_title', siteTitle);
  setSetting('created_at', new Date().toISOString());
  seedContent();

  setSessionCookie(res);
  res.json({ ok: true, siteTitle });
});

router.post('/login', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkLoginAllowed(ip)) {
    return res.status(429).json({ error: '尝试次数过多，请 10 分钟后再试' });
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const hash = getSetting('password_hash');
  if (!hash) return res.status(409).json({ error: '系统尚未初始化' });

  const ok = Boolean(password) && (await verifyPassword(password, hash));
  if (!ok) {
    recordLoginFailure(ip);
    return res.status(401).json({ error: '密码不正确' });
  }

  clearLoginFailures(ip);
  setSessionCookie(res);
  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({
    ok: true,
    siteTitle: getSetting('site_title', '导航坞'),
    version: VERSION,
    epoch: authEpoch(),
  });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const oldPassword = typeof req.body?.oldPassword === 'string' ? req.body.oldPassword : '';
  const newPassword = cleanText(req.body?.newPassword, { max: 200, field: '新密码', required: true });
  if (newPassword.length < 6) throw badRequest('新密码至少需要 6 位');

  const hash = getSetting('password_hash');
  if (!(await verifyPassword(oldPassword, hash))) {
    return res.status(400).json({ error: '当前密码不正确' });
  }

  setSetting('password_hash', await hashPassword(newPassword));
  const epoch = bumpAuthEpoch();
  setSessionCookie(res);
  res.json({ ok: true, epoch });
});

router.patch('/settings', requireAuth, (req, res) => {
  const body = req.body ?? {};
  if (Object.prototype.hasOwnProperty.call(body, 'siteTitle')) {
    const siteTitle = cleanText(body.siteTitle, { max: 40, field: '站点标题' });
    if (!siteTitle) throw badRequest('站点标题不能为空');
    setSetting('site_title', siteTitle);
  }
  res.json({ ok: true, siteTitle: getSetting('site_title', '导航坞') });
});

export default router;
