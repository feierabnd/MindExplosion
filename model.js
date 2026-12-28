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
  const MAX_IMAGE_LENGTH = 1500000;
  const DEFAULT_LEVEL_COLORS = ['#5b5bd6', '#e0e7ff', '#dcfce7', '#fef3c7', '#fce7f3', '#cffafe'];

  function error(code, message) {
    const result = new Error(message);
    result.code = code;
    return result;
  }

  function cloneModel(model) {
    return JSON.parse(JSON.stringify(model));
  }

  function normalizeImage(value) {
    if (typeof value !== 'string' || !value) return '';
    const image = value.replace(/\s/g, '');
    if (image.length > MAX_IMAGE_LENGTH) return '';
    return /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i.test(image) ? image : '';
  }

  function normalizeLink(value) {
    let link = String(value || '').trim();
    if (!link || link.length > 2048) return '';
    const hasPort = /^[^\/:]+:\d+(?:[/?#]|$)/.test(link);
    if (!/^[a-z][a-z0-9+.-]*:/i.test(link) || hasPort) link = 'https://' + link;
    try {
      const url = new URL(link);
      return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : '';
    } catch (cause) {
      return '';
    }
  }

  function normalizeLevelColors(colors) {
    const source = Array.isArray(colors) ? colors : typeof colors === 'string' && colors ? colors.split(',') : [];
    if (!source.length) return DEFAULT_LEVEL_COLORS.slice();
    return source.slice(0, 32).map(function (color, index) {
      const value = String(color || '').trim().toLowerCase();
      if (/^#[0-9a-f]{6}$/.test(value)) return value;
      return DEFAULT_LEVEL_COLORS[Math.min(index, DEFAULT_LEVEL_COLORS.length - 1)];
    });
  }

  function getLevelColors(model) {
    return normalizeLevelColors(model && model.settings && model.settings.levelColors);
  }

  function getLevelStyle(colors, depth) {
    const palette = normalizeLevelColors(colors);
    const color = palette[Math.min(Math.max(0, depth), palette.length - 1)];
    const channels = [1, 3, 5].map(function (index) {
      return parseInt(color.slice(index, index + 2), 16) / 255;
    });
    const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    const strokeChannels = channels.map(function (channel) {
      return Math.round(channel * 255 * 0.72).toString(16).padStart(2, '0');
    });
    return {
      color,
      textColor: luminance > 0.55 ? '#172033' : '#ffffff',
      strokeColor: '#' + strokeChannels.join('')
    };
  }

  function applyLevelColors(model, colors) {
    const levelColors = normalizeLevelColors(colors);
    const next = Object.assign({}, model, {
      settings: Object.assign({}, model.settings, { levelColors })
    });
    next.nodes = model.nodes.map(function (node) {
      return Object.assign({}, node, getLevelStyle(levelColors, getDepth(model, node.id)));
    });
    return next;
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
      color: settings.color || DEFAULT_LEVEL_COLORS[1],
      textColor: settings.textColor || '#172033',
      strokeColor: settings.strokeColor || '#a5b4fc',
      image: normalizeImage(settings.image),
      link: normalizeLink(settings.link),
      side: settings.side === -1 ? -1 : settings.side === 1 ? 1 : null
    };
  }

  function createEmptyModel(id) {
    const rootId = id || 'root';
    const model = {
      title: 'Meine Mindmap',
      fileName: 'meine-mindmap.drawio',
      nodes: [createNode(rootId, 'Zentrale Idee', { width: 200, height: 76 })],
      settings: { levelColors: DEFAULT_LEVEL_COLORS.slice() }
    };
    return applyLevelColors(model, model.settings.levelColors);
  }

  function createDemoModel() {
    let model = createEmptyModel('root');
    model.title = 'Meine Mindmap';
    model = addNode(model, createNode('ideas', 'Ideen sammeln', {
      parentId: 'root', side: 1
    }));
    model = addNode(model, createNode('connections', 'Verbindungen erkennen', {
      parentId: 'root', side: -1
    }));
    model = addNode(model, createNode('projects', 'Projekte planen', {
      parentId: 'root', side: 1
    }));
    model = addNode(model, createNode('details', 'Details ergänzen', {
      parentId: 'ideas', side: 1
    }));
    return layoutModel(model);
  }

  function getNode(model, id) {
    return model.nodes.find(function (node) { return node.id === id; }) || null;
  }

  function getChildren(model, id) {
    return model.nodes.filter(function (node) { return node.parentId === id; });
  }

  function getFocusNodeIds(model, id) {
    if (!id || !getNode(model, id)) return null;
    return new Set([id].concat(getChildren(model, id).map(function (node) { return node.id; })));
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
    const depth = node.parentId ? getDepth(model, node.parentId) + 1 : 0;
    const styledNode = Object.assign({}, cloneModel(node), {
      image: normalizeImage(node.image),
      link: normalizeLink(node.link)
    }, getLevelStyle(getLevelColors(model), depth));
    return Object.assign({}, model, { nodes: model.nodes.concat([styledNode]) });
  }

  function updateNode(model, id, patch) {
    let found = false;
    const nodes = model.nodes.map(function (node) {
      if (node.id !== id) return node;
      found = true;
      const updated = Object.assign({}, node, patch, { id: node.id });
      updated.image = normalizeImage(updated.image);
      updated.link = normalizeLink(updated.link);
      return Object.assign(updated, getLevelStyle(getLevelColors(model), getDepth(model, id)));
    });
    if (!found) throw error('MISSING_NODE', 'Der Knoten wurde nicht gefunden.');
    return Object.assign({}, model, { nodes });
  }

  function removeNode(model, id) {
    const removed = getDescendantIds(model, id);
    return Object.assign({}, model, {
      nodes: model.nodes.filter(function (node) { return !removed.has(node.id); })
    });
  }

  function setTitle(model, title) {
    return Object.assign({}, model, { title: String(title), nodes: model.nodes.slice() });
  }

  function normalizeFileName(fileName) {
    const baseName = String(fileName || 'mindmap.drawio').split(/[\\/]/).pop().slice(0, 255);
    return baseName || 'mindmap.drawio';
  }

  function setFileName(model, fileName) {
    return Object.assign({}, model, { fileName: normalizeFileName(fileName) });
  }

  function updateLevelColors(model, colors) {
    return applyLevelColors(model, colors);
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
      const link = normalizeLink(node.link);
      const image = normalizeImage(node.image);
      const mediaAttributes = (link ? ' link="' + escapeXml(link) + '"' : '') +
        (image ? ' mindmapImage="' + escapeXml(image) + '"' : '');
      cells.push('<mxCell id="' + escapeXml(node.id) + '" value="' + escapeXml(node.label) + '" style="' + escapeXml(style) + '" vertex="1" parent="1"' + mediaAttributes + '>');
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
      '  <diagram id="mindmap" name="' + escapeXml(model.title) + '" mindmapFileName="' + escapeXml(normalizeFileName(model.fileName)) + '">\n' +
      '    <mxGraphModel dx="800" dy="600" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="850" pageHeight="1100" math="0" shadow="0" mindmapLevelColors="' + escapeXml(getLevelColors(model).join(',')) + '">\n' +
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
    const graphMatch = String(xml).match(/<mxGraphModel\b([^>]*)>/i);
    const graphAttributes = graphMatch ? parseAttributes(graphMatch[1]) : {};
    const levelColors = normalizeLevelColors(graphAttributes.mindmapLevelColors);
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
          color: style.fillColor && style.fillColor !== 'none' ? style.fillColor : DEFAULT_LEVEL_COLORS[1],
          textColor: style.fontColor || '#172033',
          strokeColor: style.strokeColor || '#a5b4fc',
          image: attributes.mindmapImage || '',
          link: attributes.link || attributes.mindmapLink || ''
        });
        nodes.push(node);
        nodesById.set(node.id, node);
      } else if (attributes.edge === '1' && attributes.source && attributes.target) {
        edges.push(attributes);
      }
    });

    if (!nodes.length) throw error('INVALID_DRAWIO', 'Die Datei enthält keine importierbaren Knoten.');
    const model = {
      title: diagramAttributes.name || 'Importierte Mindmap',
      fileName: normalizeFileName(diagramAttributes.mindmapFileName),
      nodes,
      settings: { levelColors }
    };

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

    return applyLevelColors(model, levelColors);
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
      if (attributes.mindmapFileName) model.fileName = normalizeFileName(attributes.mindmapFileName);
      return model;
    }
    throw error('INVALID_DRAWIO', 'Die Datei enthält kein gültiges draw.io-Diagramm.');
  }

  return {
    DEFAULT_LEVEL_COLORS,
    addNode,
    cloneModel,
    createDemoModel,
    createEmptyModel,
    createNode,
    getChildren,
    getDepth,
    getDescendantIds,
    getFocusNodeIds,
    getLevelColors,
    getLevelStyle,
    getNode,
    getRoot,
    layoutModel,
    normalizeImage,
    normalizeLink,
    parseDrawio,
    removeNode,
    serializeDrawio,
    setFileName,
    setTitle,
    updateLevelColors,
    updateNode
  };
});
