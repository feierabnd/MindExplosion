(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MindmapModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_WIDTH = 180;
  const DEFAULT_HEIGHT = 64;
  const HORIZONTAL_SPACING = 230;
  const VERTICAL_SPACING = 96;
  const DEFAULT_COLORS = ['#e0e7ff', '#dcfce7', '#fef3c7', '#fce7f3', '#cffafe'];

  function error(code, message) {
    const result = new Error(message);
    result.code = code;
    return result;
  }

  function cloneModel(model) {
    return JSON.parse(JSON.stringify(model));
  }

  function createNode(id, label, options) {
    const settings = options || {};
    return {
      id,
      label: label == null ? 'Neue Idee' : String(label),
      parentId: settings.parentId || null,
      x: Number.isFinite(settings.x) ? settings.x : 0,
      y: Number.isFinite(settings.y) ? settings.y : 0,
      width: Number.isFinite(settings.width) ? settings.width : DEFAULT_WIDTH,
      height: Number.isFinite(settings.height) ? settings.height : DEFAULT_HEIGHT,
      color: settings.color || DEFAULT_COLORS[0],
      textColor: settings.textColor || '#172033',
      strokeColor: settings.strokeColor || '#a5b4fc',
      side: settings.side === -1 ? -1 : settings.side === 1 ? 1 : null
    };
  }

  function createEmptyModel(id) {
    const rootId = id || 'root';
    return {
      title: 'Meine Mindmap',
      nodes: [createNode(rootId, 'Zentrale Idee', {
        width: 200,
        height: 76,
        color: '#5b5bd6',
        textColor: '#ffffff',
        strokeColor: '#4f46e5'
      })]
    };
  }

  function createDemoModel() {
    let model = createEmptyModel('root');
    model.title = 'Meine Mindmap';
    model = addNode(model, createNode('ideas', 'Ideen sammeln', {
      parentId: 'root', color: '#e0e7ff', strokeColor: '#818cf8', side: 1
    }));
    model = addNode(model, createNode('connections', 'Verbindungen erkennen', {
      parentId: 'root', color: '#dcfce7', strokeColor: '#4ade80', side: -1
    }));
    model = addNode(model, createNode('projects', 'Projekte planen', {
      parentId: 'root', color: '#fef3c7', strokeColor: '#fbbf24', side: 1
    }));
    model = addNode(model, createNode('details', 'Details ergänzen', {
      parentId: 'ideas', color: '#fce7f3', strokeColor: '#f472b6', side: 1
    }));
    return layoutModel(model);
  }

  function getNode(model, id) {
    return model.nodes.find(function (node) { return node.id === id; }) || null;
  }

  function getChildren(model, id) {
    return model.nodes.filter(function (node) { return node.parentId === id; });
  }

  function getRoot(model, id) {
    let current = getNode(model, id);
    const visited = new Set();
    while (current && current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      const parent = getNode(model, current.parentId);
      if (!parent) break;
      current = parent;
    }
    return current;
  }

  function getDepth(model, id) {
    let depth = 0;
    let current = getNode(model, id);
    const visited = new Set();
    while (current && current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      current = getNode(model, current.parentId);
      depth += 1;
    }
    return depth;
  }

  function getDescendantIds(model, id) {
    const result = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      model.nodes.forEach(function (node) {
        if (node.parentId && result.has(node.parentId) && !result.has(node.id)) {
          result.add(node.id);
          changed = true;
        }
      });
    }
    return result;
  }

  function addNode(model, node) {
    if (getNode(model, node.id)) throw error('DUPLICATE_NODE', 'Die Knoten-ID ist bereits vergeben.');
    if (node.parentId && !getNode(model, node.parentId)) {
      throw error('MISSING_PARENT', 'Der übergeordnete Knoten wurde nicht gefunden.');
    }
    return { title: model.title, nodes: model.nodes.concat([cloneModel(node)]) };
  }

  function updateNode(model, id, patch) {
    let found = false;
    const nodes = model.nodes.map(function (node) {
      if (node.id !== id) return node;
      found = true;
      return Object.assign({}, node, patch, { id: node.id });
    });
    if (!found) throw error('MISSING_NODE', 'Der Knoten wurde nicht gefunden.');
    return { title: model.title, nodes };
  }

  function removeNode(model, id) {
    const removed = getDescendantIds(model, id);
    return {
      title: model.title,
      nodes: model.nodes.filter(function (node) { return !removed.has(node.id); })
    };
  }

  function setTitle(model, title) {
    return { title: String(title), nodes: model.nodes.slice() };
  }

  function countLeaves(model, id) {
    const children = getChildren(model, id);
    if (!children.length) return 1;
    return children.reduce(function (sum, child) {
      return sum + countLeaves(model, child.id);
    }, 0);
  }

  function layoutModel(model) {
    const next = cloneModel(model);
    const roots = next.nodes.filter(function (node) {
      return !node.parentId || !getNode(next, node.parentId);
    });

    roots.forEach(function (root) {
      const children = getChildren(next, root.id);
      if (!children.length) return;
      children.forEach(function (child, index) {
        if (child.side !== 1 && child.side !== -1) child.side = index % 2 === 0 ? 1 : -1;
      });

      [1, -1].forEach(function (side) {
        const sideChildren = children.filter(function (child) { return child.side === side; });
        if (!sideChildren.length) return;
        const leafCount = sideChildren.reduce(function (sum, child) {
          return sum + countLeaves(next, child.id);
        }, 0);
        let cursor = root.y - (leafCount * VERTICAL_SPACING) / 2 + VERTICAL_SPACING / 2;

        function visit(node, depth) {
          node.side = side;
          const descendants = getChildren(next, node.id);
          let y;
          if (!descendants.length) {
            y = cursor;
            cursor += VERTICAL_SPACING;
          } else {
            const positions = descendants.map(function (child) { return visit(child, depth + 1); });
            y = (positions[0] + positions[positions.length - 1]) / 2;
          }
          node.x = root.x + side * depth * HORIZONTAL_SPACING;
          node.y = y;
          return y;
        }

        sideChildren.forEach(function (child) { visit(child, 1); });
      });
    });

    return next;
  }

  function escapeXml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
      .replace(/\r/g, '&#13;')
      .replace(/\n/g, '&#10;')
      .replace(/\t/g, '&#9;');
  }

  function decodeXml(value) {
    return String(value == null ? '' : value)
      .replace(/&#(\d+);/g, function (_, code) { return String.fromCodePoint(Number(code)); })
      .replace(/&#x([0-9a-f]+);/gi, function (_, code) { return String.fromCodePoint(parseInt(code, 16)); })
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  function parseAttributes(source) {
    const attributes = {};
    const pattern = /([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let match;
    while ((match = pattern.exec(source || ''))) {
      attributes[match[1]] = decodeXml(match[2] == null ? match[3] : match[2]);
    }
    return attributes;
  }

  function parseStyle(source) {
    const style = {};
    String(source || '').split(';').forEach(function (part) {
      const index = part.indexOf('=');
      if (index > 0) style[part.slice(0, index)] = part.slice(index + 1);
    });
    return style;
  }

  function normalizeLabel(value, allowHtml) {
    let label = String(value || '');
    if (allowHtml && /<[a-z][\s\S]*>/i.test(label)) {
      label = label.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
      label = decodeXml(label);
    }
    return label;
  }

  function serializeDrawio(model) {
    if (!model.nodes.length) throw error('EMPTY_MODEL', 'Eine leere Mindmap kann nicht exportiert werden.');
    const minX = Math.min.apply(null, model.nodes.map(function (node) { return node.x - node.width / 2; }));
    const minY = Math.min.apply(null, model.nodes.map(function (node) { return node.y - node.height / 2; }));
    const offsetX = 60 - minX;
    const offsetY = 60 - minY;
    const usedIds = new Set(model.nodes.map(function (node) { return node.id; }));
    const cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];

    model.nodes.forEach(function (node) {
      const root = getRoot(model, node.id);
      const isRoot = root && root.id === node.id;
      const style = [
        'rounded=1', 'whiteSpace=wrap', 'html=0',
        'fillColor=' + (node.color || '#ffffff'),
        'strokeColor=' + (node.strokeColor || '#a5b4fc'),
        'fontColor=' + (node.textColor || '#172033'),
        'fontSize=' + (isRoot ? '18' : '14'),
        isRoot ? 'fontStyle=1' : 'fontStyle=0',
        'arcSize=18', 'spacing=8', 'strokeWidth=' + (isRoot ? '2' : '1')
      ].join(';') + ';';
      const x = node.x - node.width / 2 + offsetX;
      const y = node.y - node.height / 2 + offsetY;
      cells.push('<mxCell id="' + escapeXml(node.id) + '" value="' + escapeXml(node.label) + '" style="' + escapeXml(style) + '" vertex="1" parent="1">');
      cells.push('<mxGeometry x="' + x + '" y="' + y + '" width="' + node.width + '" height="' + node.height + '" as="geometry"/>');
      cells.push('</mxCell>');
    });

    model.nodes.forEach(function (node) {
      if (!node.parentId || !getNode(model, node.parentId)) return;
      let edgeId = 'edge-' + node.id;
      let suffix = 2;
      while (usedIds.has(edgeId)) {
        edgeId = 'edge-' + node.id + '-' + suffix;
        suffix += 1;
      }
      usedIds.add(edgeId);
      const style = 'edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#94a3b8;strokeWidth=2;endArrow=none;endFill=0;';
      cells.push('<mxCell id="' + escapeXml(edgeId) + '" style="' + escapeXml(style) + '" edge="1" parent="1" source="' + escapeXml(node.parentId) + '" target="' + escapeXml(node.id) + '">');
      cells.push('<mxGeometry relative="1" as="geometry"/>');
      cells.push('</mxCell>');
    });

    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<mxfile host="app.diagrams.net" agent="MindExplosion" version="1.0" type="device">\n' +
      '  <diagram id="mindmap" name="' + escapeXml(model.title) + '">\n' +
      '    <mxGraphModel dx="800" dy="600" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="850" pageHeight="1100" math="0" shadow="0">\n' +
      '      <root>\n        ' + cells.join('\n        ') + '\n      </root>\n' +
      '    </mxGraphModel>\n' +
      '  </diagram>\n' +
      '</mxfile>\n';
  }

  function wouldCreateCycle(nodesById, sourceId, targetId) {
    let current = nodesById.get(sourceId);
    const visited = new Set();
    while (current && !visited.has(current.id)) {
      if (current.id === targetId) return true;
      visited.add(current.id);
      current = current.parentId ? nodesById.get(current.parentId) : null;
    }
    return false;
  }

  function parseDrawioXml(xml) {
    const diagramMatch = String(xml).match(/<diagram\b([^>]*)>/i);
    const diagramAttributes = diagramMatch ? parseAttributes(diagramMatch[1]) : {};
    const cells = [];
    const cellPattern = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/gi;
    let cellMatch;
    while ((cellMatch = cellPattern.exec(xml))) {
      cells.push({ attributes: parseAttributes(cellMatch[1]), body: cellMatch[2] || '' });
    }

    const nodes = [];
    const nodesById = new Map();
    const edges = [];
    cells.forEach(function (cell) {
      const attributes = cell.attributes;
      if (attributes.vertex === '1' && attributes.id && !nodesById.has(attributes.id)) {
        const geometryMatch = cell.body.match(/<mxGeometry\b([^>]*?)\/?\s*>/i);
        const geometry = geometryMatch ? parseAttributes(geometryMatch[1]) : {};
        const width = Number(geometry.width) || DEFAULT_WIDTH;
        const height = Number(geometry.height) || DEFAULT_HEIGHT;
        const x = (Number(geometry.x) || 0) + width / 2;
        const y = (Number(geometry.y) || 0) + height / 2;
        const style = parseStyle(attributes.style);
        const node = createNode(attributes.id, normalizeLabel(attributes.value, style.html !== '0'), {
          x,
          y,
          width,
          height,
          color: style.fillColor && style.fillColor !== 'none' ? style.fillColor : DEFAULT_COLORS[nodes.length % DEFAULT_COLORS.length],
          textColor: style.fontColor || '#172033',
          strokeColor: style.strokeColor || '#a5b4fc'
        });
        nodes.push(node);
        nodesById.set(node.id, node);
      } else if (attributes.edge === '1' && attributes.source && attributes.target) {
        edges.push(attributes);
      }
    });

    if (!nodes.length) throw error('INVALID_DRAWIO', 'Die Datei enthält keine importierbaren Knoten.');
    const model = { title: diagramAttributes.name || 'Importierte Mindmap', nodes };

    edges.forEach(function (edge) {
      const source = nodesById.get(edge.source);
      const target = nodesById.get(edge.target);
      if (!source || !target || source.id === target.id || target.parentId) return;
      if (!wouldCreateCycle(nodesById, source.id, target.id)) target.parentId = source.id;
    });

    const roots = nodes.filter(function (node) { return !node.parentId; });
    roots.forEach(function (root) {
      getChildren(model, root.id).forEach(function (child) {
        const side = child.x < root.x ? -1 : 1;
        function assign(current, currentSide) {
          current.side = currentSide;
          getChildren(model, current.id).forEach(function (descendant) {
            assign(descendant, currentSide);
          });
        }
        assign(child, side);
      });
    });

    return model;
  }

  async function inflateDiagram(base64) {
    if (typeof DecompressionStream === 'undefined' || typeof Blob === 'undefined' || typeof Response === 'undefined') {
      throw error('COMPRESSION_UNSUPPORTED', 'Komprimierte draw.io-Dateien werden von diesem Browser nicht unterstützt. Exportiere die Datei in diagrams.net unkomprimiert.');
    }
    try {
      const binary = atob(base64.replace(/\s/g, ''));
      const bytes = Uint8Array.from(binary, function (character) { return character.charCodeAt(0); });
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const buffer = await new Response(stream).arrayBuffer();
      const encoded = new TextDecoder().decode(buffer);
      return decodeURIComponent(encoded);
    } catch (cause) {
      throw error('INVALID_COMPRESSION', 'Der komprimierte draw.io-Inhalt konnte nicht gelesen werden.');
    }
  }

  async function parseDrawio(xml) {
    if (typeof xml !== 'string' || !xml.trim()) {
      throw error('INVALID_DRAWIO', 'Die draw.io-Datei ist leer.');
    }
    if (/<mxGraphModel\b/i.test(xml)) return parseDrawioXml(xml);
    const diagramMatch = xml.match(/<diagram\b([^>]*)>([\s\S]*?)<\/diagram>/i);
    if (diagramMatch && diagramMatch[2].trim()) {
      const attributes = parseAttributes(diagramMatch[1]);
      const inflated = await inflateDiagram(diagramMatch[2].trim());
      const model = parseDrawioXml(inflated);
      if (attributes.name) model.title = attributes.name;
      return model;
    }
    throw error('INVALID_DRAWIO', 'Die Datei enthält kein gültiges draw.io-Diagramm.');
  }

  return {
    DEFAULT_COLORS,
    addNode,
    cloneModel,
    createDemoModel,
    createEmptyModel,
    createNode,
    getChildren,
    getDepth,
    getDescendantIds,
    getNode,
    getRoot,
    layoutModel,
    parseDrawio,
    removeNode,
    serializeDrawio,
    setTitle,
    updateNode
  };
});
