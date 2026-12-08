import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  PORT,
  HOST,
  DIST_DIR,
  VERSION,
  ensureDataDirs,
  DATA_DIR,
} from './config.js';
import { initDb, closeDb, setSetting, isInitialized } from './db.js';
import { hashPassword } from './auth.js';
import { maybeAutoSnapshot } from './backup.js';
import { seedContent } from './seed.js';
import authRoutes from './routes/auth.js';
import dataRoutes from './routes/data.js';
import backupRoutes from './routes/backup.js';
import iconRoutes from './routes/icons.js';
import prefRoutes from './routes/prefs.js';

ensureDataDirs();
initDb();

if (!isInitialized() && process.env.ADMIN_PASSWORD) {
  setSetting('password_hash', await hashPassword(process.env.ADMIN_PASSWORD));
  setSetting('auth_epoch', '1');
  setSetting('created_at', new Date().toISOString());
  if (process.env.SITE_TITLE) setSetting('site_title', process.env.SITE_TITLE);
  seedContent();
  console.log('[navhub] 已根据 ADMIN_PASSWORD 环境变量完成初始化');
}

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  next();
});

app.use(express.json({ limit: '25mb' }));

// 浏览器发起的写操作做同源校验，配合 SameSite Cookie 防御 CSRF。
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    if (new URL(origin).host !== req.headers.host) {
      return res.status(403).json({ error: '跨站请求被拒绝' });
    }
  } catch {
    return res.status(403).json({ error: '跨站请求被拒绝' });
  }
  next();
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, version: VERSION, initialized: isInitialized() });
});

app.use('/api', authRoutes);
app.use('/api', dataRoutes);
app.use('/api', backupRoutes);
app.use('/api', iconRoutes);
app.use('/api', prefRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(
    express.static(DIST_DIR, {
      index: false,
      maxAge: '30d',
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (!req.accepts('html')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.use((req, res) => {
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send('NavHub 服务已启动，但前端尚未构建。请执行 npm run build，或使用官方 Docker 镜像。');
  });
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: '内容过大，单次最多 20MB' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: '请求内容不是合法的 JSON' });
  }
  const status = Number(err.status) >= 400 ? Number(err.status) : 500;
  if (status >= 500) console.error('[navhub]', err);
  res.status(status).json({ error: status >= 500 ? '服务器内部错误' : err.message || '请求失败' });
});

function lanAddresses() {
  const result = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list ?? []) {
      if (item.family === 'IPv4' && !item.internal) result.push(item.address);
    }
  }
  return result;
}

const server = app.listen(PORT, HOST, () => {
  console.log(`[navhub] v${VERSION} 已启动: http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`[navhub] 局域网访问: http://${ip}:${PORT}`);
  console.log(`[navhub] 数据目录: ${DATA_DIR}`);
  console.log(`[navhub] 初始化状态: ${isInitialized() ? '已设置密码' : '首次访问需要设置密码'}`);
});

const timer = setInterval(
  () => {
    try {
      const snapshot = maybeAutoSnapshot();
      if (snapshot) console.log(`[navhub] 已生成每日快照 #${snapshot.id}`);
    } catch (error) {
      console.error('[navhub] 自动备份失败', error);
    }
  },
  6 * 60 * 60 * 1000,
);
timer.unref();
setTimeout(() => {
  try {
    maybeAutoSnapshot();
  } catch {
    /* ignore */
  }
}, 30_000).unref();

function shutdown(signal) {
  console.log(`[navhub] 收到 ${signal}，正在退出…`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
