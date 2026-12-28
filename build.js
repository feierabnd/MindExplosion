'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const OUTPUT_FILE = 'MindExplosion.html';

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function replaceOnce(source, search, replacement, label) {
  const index = source.indexOf(search);
  if (index === -1) throw new Error('Build marker not found: ' + label);
  if (source.indexOf(search, index + search.length) !== -1) {
    throw new Error('Build marker is not unique: ' + label);
  }
  return source.slice(0, index) + replacement + source.slice(index + search.length);
}

function build() {
  const css = read('styles.css');
  const model = read('model.js');
  const app = read('app.js');
  if (/<\/style/i.test(css)) throw new Error('styles.css contains a closing style tag.');
  if (/<\/script/i.test(model) || /<\/script/i.test(app)) {
    throw new Error('JavaScript sources contain a closing script tag.');
  }

  let html = read('index.html');
  html = replaceOnce(
    html,
    '  <link rel="stylesheet" href="styles.css">',
    '  <style>\n' + css + '\n  </style>',
    'stylesheet'
  );
  html = replaceOnce(
    html,
    '  <script src="model.js" defer></script>\n  <script src="app.js" defer></script>\n',
    '',
    'script references'
  );
  html = replaceOnce(
    html,
    '</body>',
    '  <script>\n' + model + '\n  </script>\n' +
      '  <script>\n' + app + '\n  </script>\n</body>',
    'body'
  );
  return html;
}

if (require.main === module) {
  const output = build();
  const target = path.join(ROOT, OUTPUT_FILE);
  if (process.argv[2] === '--check') {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) {
      console.error(OUTPUT_FILE + ' is out of date. Run: node build.js');
      process.exitCode = 1;
    } else {
      console.log(OUTPUT_FILE + ' is up to date.');
    }
  } else {
    fs.writeFileSync(target, output);
    console.log('Built ' + OUTPUT_FILE);
  }
}

module.exports = { build, OUTPUT_FILE };
