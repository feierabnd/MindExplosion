'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('all scripts and stylesheets are local portable files', () => {
  const assets = [...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/g)].map(match => match[1]);
  assert.ok(assets.length >= 3);
  for (const asset of assets) {
    assert.doesNotMatch(asset, /^(?:https?:)?\/\//);
    assert.ok(fs.existsSync(path.join(root, asset)), asset);
  }
  assert.doesNotMatch(app, /\bfetch\s*\(/);
});

test('every element referenced by the app exists in the HTML', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  const references = [...app.matchAll(/byId\('([^']+)'\)/g)].map(match => match[1]);
  assert.ok(references.length > 20);
  for (const id of references) assert.ok(ids.has(id), `Missing element #${id}`);
});

test('every icon reference has a local symbol', () => {
  const symbols = new Set([...html.matchAll(/<symbol id="([^"]+)"/g)].map(match => match[1]));
  const uses = [...html.matchAll(/<use href="#([^"]+)"/g)].map(match => match[1]);
  assert.ok(uses.length >= 10);
  for (const id of uses) assert.ok(symbols.has(id), `Missing symbol #${id}`);
});

test('the app provides draw.io import, export and local persistence', () => {
  assert.match(html, /accept="\.drawio,\.xml/);
  assert.match(html, /id="file-name"/);
  assert.match(app, /localStorage\.setItem\(STORAGE_KEY, Model\.serializeDrawio\(model\)\)/);
  assert.match(app, /link\.download = fileName/);
  assert.match(app, /Model\.setFileName\(parsed, file\.name\)/);
  assert.match(app, /Model\.parseDrawio\(xml\)/);
});

test('items provide footer-launched image and safe link editors', () => {
  assert.match(html, /id="image-input"[^>]*accept="image\/png/);
  assert.match(html, /id="item-link"/);
  assert.match(html, /id="footer-image"/);
  assert.match(html, /id="footer-link"/);
  assert.match(html, /id="image-dialog"/);
  assert.match(html, /id="link-dialog"/);
  assert.doesNotMatch(html, /item-media-section/);
  assert.match(app, /openMediaDialog\(ui\.imageDialog\)/);
  assert.match(app, /openMediaDialog\(ui\.linkDialog\)/);
  assert.match(app, /canvas\.toDataURL\('image\/jpeg'/);
  assert.match(app, /Model\.normalizeLink\(value\)/);
  assert.match(app, /window\.open\(node\.link, '_blank', 'noopener,noreferrer'\)/);
  assert.match(app, /className = 'node-image'/);
});

test('clicking an item opens a card with all item details', () => {
  for (const id of ['item-card', 'card-title', 'card-level', 'card-parent', 'card-children', 'card-color', 'card-image', 'card-link', 'card-position', 'card-size', 'card-side', 'card-text-color']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(app, /openItemCard\(element\.dataset\.id\)/);
  assert.match(app, /function renderItemCard\(\)/);
  assert.match(app, /function editSelectedItem\(\)/);
  assert.match(app, /suppressClickUntil = Date\.now\(\) \+ 250/);
});

test('item card title and body have independent vertical scrolling', () => {
  assert.match(styles, /\.item-card-header h2\s*\{[^}]*max-height:\s*104px;[^}]*overflow-y:\s*auto;/s);
  assert.match(styles, /\.item-card-header h2\s*\{[^}]*overscroll-behavior:\s*contain;/s);
  assert.match(styles, /\.item-card-body\s*\{[^}]*overflow-y:\s*auto;/s);
});

test('footer toggles a marked focus mode for direct children', () => {
  assert.match(html, /id="footer-focus"/);
  assert.match(html, /id="i-focus"/);
  assert.match(html, /id="footer-focus"[^>]*aria-pressed="false"/);
  assert.match(app, /function toggleFocusMode\(\)/);
  assert.match(app, /Model\.getFocusNodeIds\(model, focusId\)/);
  assert.match(app, /is-focus-root/);
  assert.match(app, /focusReturnView/);
  assert.match(styles, /\.mind-node\.is-focus-root/);
  assert.match(styles, /\.footer-action\.is-active/);
});

test('viewport supports wheel and two-finger pinch zoom', () => {
  assert.match(html, /Mausrad oder zwei Finger zum Zoomen/);
  assert.match(app, /const touchPointers = new Map\(\)/);
  assert.match(app, /event\.pointerType !== 'touch'/);
  assert.match(app, /startDistance: Math\.max\(1, pointerDistance\(points\)\)/);
  assert.match(app, /pinch\.startZoom \* pointerDistance\(points\) \/ pinch\.startDistance/);
  assert.match(app, /addEventListener\('pointerdown', onGesturePointerDown, \{ capture: true \}\)/);
  assert.match(app, /zoomAt\(Math\.exp\(-delta \* 0\.001\)/);
});

test('settings provide fixed level colors instead of per-node color swatches', () => {
  assert.match(html, /id="settings-dialog"/);
  assert.match(html, /id="level-color-settings"/);
  assert.doesNotMatch(html, /class="color-swatch"/);
  assert.match(app, /input\.type = 'color'/);
  assert.match(app, /Model\.updateLevelColors\(model, colors\)/);
});
