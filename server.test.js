const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { isBlockedPath } = require('./server');

test('allows static site assets', () => {
  assert.equal(isBlockedPath('/'), false);
  assert.equal(isBlockedPath('/index.html'), false);
  assert.equal(isBlockedPath('/index.css'), false);
  assert.equal(isBlockedPath('/index.js'), false);
  assert.equal(isBlockedPath('/logo.png'), false);
  assert.equal(isBlockedPath('/images/mechatronics.svg'), false);
  assert.equal(isBlockedPath('/libs/three/three.module.js'), false);
});

test('blocks server, config, dependency, and hidden paths', () => {
  assert.equal(isBlockedPath('/server.js'), true);
  assert.equal(isBlockedPath('/server.test.js'), true);
  assert.equal(isBlockedPath('/package.json'), true);
  assert.equal(isBlockedPath('/package-lock.json'), true);
  assert.equal(isBlockedPath('/metadata.json'), true);
  assert.equal(isBlockedPath('/node_modules/express/package.json'), true);
  assert.equal(isBlockedPath('/.env'), true);
  assert.equal(isBlockedPath('/%2e%2e/server.js'), true);
  assert.equal(isBlockedPath('/%E0%A4%A'), true);
});

test('GitHub Pages static 3D assets and cache-busting are intact', () => {
  const rootDir = __dirname;
  assert.equal(fs.existsSync(path.join(rootDir, '.nojekyll')), true);

  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.match(html, /href="index\.css\?v=[^"]+"/);
  assert.match(html, /src="showcase3d\.js\?v=[^"]+"/);

  const importMapMatch = html.match(
    /<script type="importmap">\s*([\s\S]*?)\s*<\/script>/
  );
  assert.ok(importMapMatch, 'importmap script block must exist in index.html');
  const importMap = JSON.parse(importMapMatch[1]);
  const threeEntry = importMap.imports.three;
  const addonsPrefix = importMap.imports['three/addons/'];

  assert.ok(threeEntry.startsWith('./'), 'three import must use relative path');
  assert.ok(
    addonsPrefix.startsWith('./'),
    'three/addons/ import must use relative path'
  );
  assert.doesNotMatch(
    `${threeEntry} ${addonsPrefix}`,
    /(^|\/)(build|dist|node_modules|vendor)(\/|$)/,
    'static library paths must not use stripped build/vendor directories'
  );

  const requiredFiles = [
    threeEntry,
    path.posix.join(path.posix.dirname(threeEntry), 'three.core.js'),
    `${addonsPrefix}controls/OrbitControls.js`,
    `${addonsPrefix}environments/RoomEnvironment.js`,
    `${addonsPrefix}lights/RectAreaLightUniformsLib.js`,
    `${addonsPrefix}lights/RectAreaLightTexturesLib.js`,
  ];

  for (const relPath of requiredFiles) {
    const absPath = path.resolve(rootDir, relPath);
    assert.equal(
      fs.existsSync(absPath),
      true,
      `Expected static Three.js asset to exist on disk: ${relPath}`
    );
  }
});
