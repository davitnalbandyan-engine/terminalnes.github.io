const test = require('node:test');
const assert = require('node:assert/strict');
const { isBlockedPath } = require('./server');

test('allows static site assets', () => {
  assert.equal(isBlockedPath('/'), false);
  assert.equal(isBlockedPath('/index.html'), false);
  assert.equal(isBlockedPath('/index.css'), false);
  assert.equal(isBlockedPath('/index.js'), false);
  assert.equal(isBlockedPath('/logo.png'), false);
  assert.equal(isBlockedPath('/images/mechatronics.svg'), false);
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
