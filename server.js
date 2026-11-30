const express = require('express');
const path = require('path');

const BLOCKED_SEGMENTS = new Set([
  'server.js',
  'server.test.js',
  'showcase3d-state.test.mjs',
  'package.json',
  'package-lock.json',
  'metadata.json',
  'node_modules',
]);

function isBlockedPath(requestPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return true;
  }

  const normalized = path.posix.normalize(decoded);
  const segments = normalized.split('/').filter(Boolean);

  return segments.some(
    (segment) => segment.startsWith('.') || BLOCKED_SEGMENTS.has(segment)
  );
}

function createApp(staticDir = __dirname) {
  const app = express();

  app.use((req, res, next) => {
    if (isBlockedPath(req.path)) {
      return res.status(404).send('Not Found');
    }
    next();
  });

  app.use(
    express.static(staticDir, {
      dotfiles: 'ignore',
      index: 'index.html',
    })
  );

  app.get('/', (_req, res) => {
    res.sendFile(path.join(staticDir, 'index.html'));
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';
  const app = createApp(__dirname);

  app.listen(PORT, HOST, () => {
    console.log(`Static server listening at http://${HOST}:${PORT}`);
  });
}

module.exports = { createApp, isBlockedPath };
