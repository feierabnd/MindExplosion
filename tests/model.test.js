'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { deflateRawSync } = require('node:zlib');
const modelApi = require('../model.js');

test('demo model has a root and connected descendants', () => {
  const model = modelApi.createDemoModel();
  assert.equal(model.nodes.length, 5);
  assert.equal(modelApi.getRoot(model, 'details').id, 'root');
  assert.equal(modelApi.getDepth(model, 'details'), 2);
  assert.equal(modelApi.getChildren(model, 'root').length, 3);
});

test('focus mode includes only the selected item and its direct children', () => {
  const model = modelApi.createDemoModel();
  const rootFocus = modelApi.getFocusNodeIds(model, 'root');
  assert.deepEqual([...rootFocus].sort(), ['connections', 'ideas', 'projects', 'root']);
  assert.equal(rootFocus.has('details'), false);

  const childFocus = modelApi.getFocusNodeIds(model, 'ideas');
  assert.deepEqual([...childFocus].sort(), ['details', 'ideas']);
  assert.equal(childFocus.has('root'), false);
  assert.equal(modelApi.getFocusNodeIds(model, null), null);
  assert.equal(modelApi.getFocusNodeIds(model, 'missing'), null);
});

test('all nodes on the same depth use one fixed level color', () => {
  const model = modelApi.createDemoModel();
  const children = modelApi.getChildren(model, 'root');
  assert.equal(new Set(children.map(node => node.color)).size, 1);
  assert.notEqual(modelApi.getNode(model, 'root').color, children[0].color);
  assert.notEqual(children[0].color, modelApi.getNode(model, 'details').color);

  const overridden = modelApi.updateNode(model, 'ideas', { color: '#000000' });
  assert.equal(modelApi.getNode(overridden, 'ideas').color, children[0].color);
});

test('level color settings apply to existing and new nodes and survive draw.io round trips', async () => {
  const original = modelApi.createDemoModel();
  const colors = ['#111111', '#ff0000', '#00ff00', '#0000ff', '#ffffff', '#123456'];
  const updated = modelApi.updateLevelColors(original, colors);
  assert.deepEqual(modelApi.getLevelColors(updated), colors);
  assert.notEqual(modelApi.getNode(original, 'root').color, modelApi.getNode(updated, 'root').color);

  for (const node of updated.nodes) {
    const expected = modelApi.getLevelStyle(colors, modelApi.getDepth(updated, node.id));
    assert.equal(node.color, expected.color);
    assert.equal(node.textColor, expected.textColor);
    assert.equal(node.strokeColor, expected.strokeColor);
  }

  const withChild = modelApi.addNode(updated, modelApi.createNode('new-child', 'Neu', { parentId: 'details' }));
  assert.equal(modelApi.getNode(withChild, 'new-child').color, modelApi.getLevelStyle(colors, 3).color);
  const xml = modelApi.serializeDrawio(withChild);
  assert.match(xml, /mindmapLevelColors=/);
  const imported = await modelApi.parseDrawio(xml);
  assert.deepEqual(modelApi.getLevelColors(imported), colors);
  assert.equal(modelApi.getNode(imported, 'new-child').color, modelApi.getNode(withChild, 'new-child').color);
});

test('embedded images and links survive draw.io round trips', async () => {
  const image = 'data:image/png;base64,iVBORw0KGgo=';
  let model = modelApi.createEmptyModel('root');
  model = modelApi.updateNode(model, 'root', { image, link: 'example.com/?a=1&b=2' });
  assert.equal(modelApi.getNode(model, 'root').image, image);
  assert.equal(modelApi.getNode(model, 'root').link, 'https://example.com/?a=1&b=2');

  const xml = modelApi.serializeDrawio(model);
  assert.match(xml, /mindmapImage="data:image\/png;base64,iVBORw0KGgo="/);
  assert.match(xml, /link="https:\/\/example.com\/\?a=1&amp;b=2"/);
  const imported = await modelApi.parseDrawio(xml);
  assert.equal(modelApi.getNode(imported, 'root').image, image);
  assert.equal(modelApi.getNode(imported, 'root').link, 'https://example.com/?a=1&b=2');
});

test('unsafe links and invalid embedded images are rejected', () => {
  let model = modelApi.createEmptyModel('root');
  model = modelApi.updateNode(model, 'root', {
    image: 'data:image/svg+xml;base64,PHN2Zz4=',
    link: 'javascript:alert(1)'
  });
  assert.equal(modelApi.getNode(model, 'root').image, '');
  assert.equal(modelApi.getNode(model, 'root').link, '');
  assert.equal(modelApi.normalizeLink('localhost:3000/path'), 'https://localhost:3000/path');
  assert.equal(modelApi.normalizeLink('mailto:test@example.com'), 'mailto:test@example.com');
});

test('draw.io export and import preserve titles, file names, labels, links and relative positions', async () => {
  const model = modelApi.setFileName(modelApi.createDemoModel(), 'Produkt & Forschung.drawio');
  model.title = 'Produkt & Forschung <2026>';
  const xml = modelApi.serializeDrawio(model);
  assert.match(xml, /<mxfile[^>]*>/);
  assert.match(xml, /<mxGraphModel[^>]*>/);
  assert.match(xml, /Produkt &amp; Forschung &lt;2026&gt;/);
  assert.match(xml, /mindmapFileName="Produkt &amp; Forschung.drawio"/);

  const imported = await modelApi.parseDrawio(xml);
  assert.equal(imported.title, model.title);
  assert.equal(imported.fileName, 'Produkt & Forschung.drawio');
  assert.equal(imported.nodes.length, model.nodes.length);
  for (const node of model.nodes) {
    const copy = modelApi.getNode(imported, node.id);
    assert.ok(copy);
    assert.equal(copy.label, node.label);
    assert.equal(copy.parentId, node.parentId);
    const root = modelApi.getRoot(model, node.id);
    const importedRoot = modelApi.getRoot(imported, node.id);
    assert.ok(Math.abs((copy.x - importedRoot.x) - (node.x - root.x)) < 0.0001);
    assert.ok(Math.abs((copy.y - importedRoot.y) - (node.y - root.y)) < 0.0001);
  }
});

test('XML special characters and multiline labels survive a round trip', async () => {
  let model = modelApi.createEmptyModel('root');
  model = modelApi.updateNode(model, 'root', { label: 'A & <B> "Zitat"\nZweite Zeile' });
  const imported = await modelApi.parseDrawio(modelApi.serializeDrawio(model));
  assert.equal(imported.nodes[0].label, 'A & <B> "Zitat"\nZweite Zeile');
});

test('node updates are immutable and removal includes descendants', () => {
  const original = modelApi.createDemoModel();
  const updated = modelApi.updateNode(original, 'ideas', { label: 'Neu' });
  assert.equal(original.nodes.find(node => node.id === 'ideas').label, 'Ideen sammeln');
  assert.equal(updated.nodes.find(node => node.id === 'ideas').label, 'Neu');

  const removed = modelApi.removeNode(updated, 'ideas');
  assert.equal(modelApi.getNode(removed, 'ideas'), null);
  assert.equal(modelApi.getNode(removed, 'details'), null);
  assert.equal(removed.nodes.length, 3);
});

test('automatic layout places branches on opposite sides without moving the root', () => {
  const model = modelApi.createDemoModel();
  const root = modelApi.getNode(model, 'root');
  const laidOut = modelApi.layoutModel(model);
  const laidOutRoot = modelApi.getNode(laidOut, 'root');
  assert.equal(laidOutRoot.x, root.x);
  assert.equal(laidOutRoot.y, root.y);
  assert.ok(modelApi.getNode(laidOut, 'ideas').x > laidOutRoot.x);
  assert.ok(modelApi.getNode(laidOut, 'connections').x < laidOutRoot.x);
  assert.ok(modelApi.getNode(laidOut, 'details').x > modelApi.getNode(laidOut, 'ideas').x);
  assert.ok(laidOut.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y)));
});

test('HTML labels from diagrams.net are converted to plain multiline text', async () => {
  const xml = `<?xml version="1.0"?><mxfile><diagram name="HTML"><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" value="&lt;div&gt;&lt;b&gt;Idee&lt;/b&gt;&lt;br&gt;neu&lt;/div&gt;" vertex="1" parent="1">
      <mxGeometry x="10" y="20" width="180" height="64" as="geometry"/>
    </mxCell>
  </root></mxGraphModel></diagram></mxfile>`;
  const imported = await modelApi.parseDrawio(xml);
  assert.equal(imported.nodes[0].label, 'Idee\nneu');
  assert.equal(imported.nodes[0].x, 100);
  assert.equal(imported.nodes[0].y, 52);
});

test('compressed draw.io diagrams can be imported', async () => {
  const model = modelApi.createDemoModel();
  model.title = 'Komprimiert';
  const xml = modelApi.serializeDrawio(model);
  const graph = xml.match(/<mxGraphModel\b[\s\S]*?<\/mxGraphModel>/)[0];
  const compressed = deflateRawSync(Buffer.from(encodeURIComponent(graph), 'utf8')).toString('base64');
  const wrapped = `<mxfile><diagram name="Komprimiert" mindmapFileName="komprimiert.drawio">${compressed}</diagram></mxfile>`;
  const imported = await modelApi.parseDrawio(wrapped);
  assert.equal(imported.title, 'Komprimiert');
  assert.equal(imported.fileName, 'komprimiert.drawio');
  assert.equal(imported.nodes.length, model.nodes.length);
  assert.equal(modelApi.getNode(imported, 'details').parentId, 'ideas');
});

test('cyclic draw.io edges do not create cyclic mindmap parents', async () => {
  const xml = `<mxfile><diagram name="Kreis"><mxGraphModel><root>
    <mxCell id="0"/><mxCell id="1" parent="0"/>
    <mxCell id="a" value="A" vertex="1" parent="1"><mxGeometry x="0" y="0" width="100" height="50" as="geometry"/></mxCell>
    <mxCell id="b" value="B" vertex="1" parent="1"><mxGeometry x="200" y="0" width="100" height="50" as="geometry"/></mxCell>
    <mxCell id="e1" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>
    <mxCell id="e2" edge="1" parent="1" source="b" target="a"><mxGeometry relative="1" as="geometry"/></mxCell>
  </root></mxGraphModel></diagram></mxfile>`;
  const imported = await modelApi.parseDrawio(xml);
  assert.equal(modelApi.getNode(imported, 'b').parentId, 'a');
  assert.equal(modelApi.getNode(imported, 'a').parentId, null);
});

test('invalid input reports a useful error code', async () => {
  await assert.rejects(modelApi.parseDrawio(''), error => error.code === 'INVALID_DRAWIO');
  await assert.rejects(modelApi.parseDrawio('<mxfile/>'), error => error.code === 'INVALID_DRAWIO');
});
