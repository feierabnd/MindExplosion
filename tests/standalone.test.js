'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { build, OUTPUT_FILE } = require('../build.js');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, OUTPUT_FILE), 'utf8');

test('standalone HTML is generated from the current sources', () => {
  assert.equal(html, build());
});

test('standalone HTML has no external script or stylesheet dependencies', () => {
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=/i);
  assert.doesNotMatch(html, /<link\b[^>]*rel="stylesheet"/i);
  assert.match(html, /<style>[\s\S]*\.app-shell\s*\{/);
  assert.doesNotMatch(html, /\bfetch\s*\(/);
});

test('standalone scripts are syntactically valid and run after the DOM', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 2);
  for (const script of scripts) new vm.Script(script[1]);
  assert.ok(html.indexOf('<div id="toast"') < html.indexOf('<script>'));
  assert.ok(html.indexOf('root.MindmapModel = api') < html.indexOf("const Model = window.MindmapModel"));
  assert.ok(html.lastIndexOf('</script>') < html.indexOf('</body>'));
});
