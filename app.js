'use strict';

(function () {
  const Model = window.MindmapModel;
  const STORAGE_KEY = 'mindexplosion:drawio';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const byId = function (id) { return document.getElementById(id); };
  const ui = {
    viewport: byId('viewport'),
    canvas: byId('canvas'),
    edges: byId('edges'),
    nodesLayer: byId('nodes-layer'),
    mapTitle: byId('map-title'),
    fileName: byId('file-name'),
    nodeLabel: byId('node-label'),
    itemCard: byId('item-card'),
    closeItemCard: byId('close-item-card'),
    cardTitle: byId('card-title'),
    cardImageWrapper: byId('card-image-wrapper'),
    cardImage: byId('card-image'),
    cardNoImage: byId('card-no-image'),
    cardLevel: byId('card-level'),
    cardParent: byId('card-parent'),
    cardChildren: byId('card-children'),
    cardColorSwatch: byId('card-color-swatch'),
    cardColor: byId('card-color'),
    cardLink: byId('card-link'),
    cardNoLink: byId('card-no-link'),
    cardPosition: byId('card-position'),
    cardSize: byId('card-size'),
    cardSide: byId('card-side'),
    cardTextColor: byId('card-text-color'),
    cardEdit: byId('card-edit'),
    cardImageAction: byId('card-image-action'),
    cardLinkAction: byId('card-link-action'),
    selectionDepth: byId('selection-depth'),
    nodeCount: byId('node-count'),
    saveStatus: document.querySelector('.save-status'),
    saveStatusText: byId('save-status-text'),
    fileInput: byId('file-input'),
    imageInput: byId('image-input'),
    imagePreview: byId('image-preview'),
    imagePreviewImage: byId('image-preview-image'),
    removeImage: byId('remove-image'),
    chooseImage: byId('choose-image'),
    chooseImageLabel: byId('choose-image-label'),
    footerFocus: byId('footer-focus'),
    footerImage: byId('footer-image'),
    footerLink: byId('footer-link'),
    imageDialog: byId('image-dialog'),
    closeImageDialog: byId('close-image-dialog'),
    doneImageDialog: byId('done-image-dialog'),
    imageItemLabel: byId('image-item-label'),
    linkDialog: byId('link-dialog'),
    closeLinkDialog: byId('close-link-dialog'),
    doneLinkDialog: byId('done-link-dialog'),
    linkItemLabel: byId('link-item-label'),
    itemLink: byId('item-link'),
    openLink: byId('open-link'),
    removeLink: byId('remove-link'),
    toast: byId('toast'),
    newMap: byId('new-map'),
    openMap: byId('open-map'),
    exportMap: byId('export-map'),
    undo: byId('undo'),
    redo: byId('redo'),
    autoLayout: byId('auto-layout'),
    openSettings: byId('open-settings'),
    inspectorSettings: byId('inspector-settings'),
    settingsDialog: byId('settings-dialog'),
    settingsForm: byId('settings-form'),
    levelColorSettings: byId('level-color-settings'),
    closeSettings: byId('close-settings'),
    cancelSettings: byId('cancel-settings'),
    resetSettings: byId('reset-settings'),
    addChild: byId('add-child'),
    addSibling: byId('add-sibling'),
    deleteNode: byId('delete-node'),
    zoomIn: byId('zoom-in'),
    zoomOut: byId('zoom-out'),
    zoomFit: byId('zoom-fit'),
    zoomLevel: byId('zoom-level')
  };
  const view = { x: 0, y: 0, zoom: 1 };
  let model = null;
  let selectedId = null;
  let focusId = null;
  let focusReturnView = null;
  let history = [];
  let future = [];
  let saveTimer = null;
  let toastTimer = null;
  let drag = null;
  let pan = null;
  let pinch = null;
  let suppressClickUntil = 0;
  const touchPointers = new Map();
  let suppressSave = false;
  const editSnapshots = { label: null, title: null };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'node-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
  }

  function setSaveStatus(text, state) {
    ui.saveStatusText.textContent = text;
    ui.saveStatus.dataset.state = state;
  }

  function showToast(message, isError) {
    clearTimeout(toastTimer);
    ui.toast.textContent = message;
    ui.toast.classList.toggle('is-error', Boolean(isError));
    ui.toast.classList.add('is-visible');
    toastTimer = setTimeout(function () {
      ui.toast.classList.remove('is-visible');
    }, isError ? 6000 : 3200);
  }

  function saveLocal() {
    if (!model || suppressSave) return false;
    try {
      localStorage.setItem(STORAGE_KEY, Model.serializeDrawio(model));
      setSaveStatus('Lokal gespeichert', 'saved');
      return true;
    } catch (error) {
      setSaveStatus('Lokaler Speicher nicht verfügbar', 'error');
      return false;
    }
  }

  function scheduleSave() {
    if (!model || suppressSave) return;
    setSaveStatus('Speichert …', 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveLocal, 350);
  }

  function updateHistoryButtons() {
    ui.undo.disabled = history.length === 0;
    ui.redo.disabled = future.length === 0;
  }

  function pushHistory(snapshot) {
    history.push(snapshot || clone(model));
    if (history.length > 60) history.shift();
    future = [];
    updateHistoryButtons();
  }

  function commit(nextModel, nextSelectedId, options) {
    const settings = options || {};
    pushHistory();
    suppressSave = false;
    model = nextModel;
    selectedId = nextSelectedId && Model.getNode(model, nextSelectedId) ? nextSelectedId : model.nodes[0] && model.nodes[0].id;
    renderAll();
    if (settings.focusLabel) {
      setTimeout(function () {
        ui.nodeLabel.focus();
        ui.nodeLabel.select();
      }, 0);
    }
    if (settings.fit) requestAnimationFrame(fitView);
  }

  function undo() {
    if (!history.length) return;
    future.push(clone(model));
    model = history.pop();
    suppressSave = false;
    if (!Model.getNode(model, selectedId)) selectedId = model.nodes[0] && model.nodes[0].id;
    renderAll();
  }

  function redo() {
    if (!future.length) return;
    history.push(clone(model));
    model = future.pop();
    suppressSave = false;
    if (!Model.getNode(model, selectedId)) selectedId = model.nodes[0] && model.nodes[0].id;
    renderAll();
  }

  function boundaryPoint(node, target) {
    const dx = target.x - node.x;
    const dy = target.y - node.y;
    if (!dx && !dy) return { x: node.x, y: node.y };
    const scale = 1 / Math.max(Math.abs(dx) / (node.width / 2), Math.abs(dy) / (node.height / 2));
    return { x: node.x + dx * scale, y: node.y + dy * scale };
  }

  function edgePath(parent, child) {
    const start = boundaryPoint(parent, child);
    const end = boundaryPoint(child, parent);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    let first;
    let second;
    if (Math.abs(dx) >= Math.abs(dy)) {
      first = { x: start.x + dx * 0.48, y: start.y };
      second = { x: start.x + dx * 0.52, y: end.y };
    } else {
      first = { x: start.x, y: start.y + dy * 0.48 };
      second = { x: end.x, y: start.y + dy * 0.52 };
    }
    return 'M ' + start.x + ' ' + start.y + ' C ' + first.x + ' ' + first.y + ', ' + second.x + ' ' + second.y + ', ' + end.x + ' ' + end.y;
  }

  function getVisibleNodes() {
    const visibleIds = Model.getFocusNodeIds(model, focusId);
    return visibleIds ? model.nodes.filter(function (node) { return visibleIds.has(node.id); }) : model.nodes;
  }

  function renderEdges() {
    const visibleIds = new Set(getVisibleNodes().map(function (node) { return node.id; }));
    const paths = [];
    model.nodes.forEach(function (node) {
      const parent = node.parentId ? Model.getNode(model, node.parentId) : null;
      if (!parent || !visibleIds.has(node.id) || !visibleIds.has(parent.id)) return;
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', edgePath(parent, node));
      path.setAttribute('class', 'mind-edge' + (node.id === selectedId || parent.id === selectedId ? ' is-active' : ''));
      path.style.stroke = parent.strokeColor || '#a5b4fc';
      paths.push(path);
    });
    ui.edges.replaceChildren.apply(ui.edges, paths);
  }

  function renderNodes() {
    const elements = getVisibleNodes().map(function (node) {
      const element = document.createElement('div');
      const root = Model.getRoot(model, node.id);
      const isRoot = root && root.id === node.id;
      const selected = node.id === selectedId;
      element.className = 'mind-node' + (isRoot ? ' is-root' : '') + (selected ? ' is-selected' : '') +
        (node.id === focusId ? ' is-focus-root' : '') +
        (node.image ? ' has-image' : '') + (node.link ? ' has-link' : '');
      element.dataset.id = node.id;
      element.style.left = (node.x - node.width / 2) + 'px';
      element.style.top = (node.y - node.height / 2) + 'px';
      element.style.width = node.width + 'px';
      element.style.height = node.height + 'px';
      element.style.backgroundColor = node.color;
      element.style.color = node.textColor;
      element.style.borderColor = node.strokeColor;
      element.tabIndex = 0;
      element.setAttribute('role', 'button');
      element.setAttribute('aria-pressed', String(selected));
      element.setAttribute('aria-label', node.label || 'Idee ohne Text');
      if (node.id === focusId) element.setAttribute('aria-current', 'true');
      element.title = node.id === focusId ? 'Fokuszentrum · Doppelklick zum Bearbeiten' : 'Doppelklick zum Bearbeiten';
      if (node.image) {
        const image = document.createElement('img');
        image.className = 'node-image';
        image.src = node.image;
        image.alt = '';
        image.draggable = false;
        element.appendChild(image);
      }
      const label = document.createElement('span');
      label.className = 'node-label' + (node.label ? '' : ' is-placeholder');
      label.textContent = node.label || 'Idee ohne Text';
      element.appendChild(label);
      if (node.link) {
        const link = document.createElement('span');
        link.className = 'node-link-indicator';
        link.dataset.linkId = node.id;
        link.textContent = '↗';
        link.title = node.link;
        link.tabIndex = 0;
        link.setAttribute('role', 'button');
        link.setAttribute('aria-label', 'Link öffnen: ' + node.link);
        element.appendChild(link);
      }
      return element;
    });
    ui.nodesLayer.replaceChildren.apply(ui.nodesLayer, elements);
  }

  function applyView() {
    ui.canvas.style.transform = 'translate(' + view.x + 'px, ' + view.y + 'px) scale(' + view.zoom + ')';
    ui.zoomLevel.textContent = Math.round(view.zoom * 100) + ' %';
  }

  function renderCanvas() {
    renderEdges();
    renderNodes();
    applyView();
  }

  function renderInspector() {
    const node = Model.getNode(model, selectedId);
    const disabled = !node;
    ui.nodeLabel.disabled = disabled;
    ui.addChild.disabled = disabled;
    ui.addSibling.disabled = disabled;
    ui.deleteNode.disabled = disabled || model.nodes.length === 1;
    renderMedia(node);
    renderFocusButton();
    renderItemCard();
    if (!node) {
      ui.selectionDepth.textContent = 'Keine Auswahl';
      if (document.activeElement !== ui.nodeLabel) ui.nodeLabel.value = '';
      return;
    }
    const depth = Model.getDepth(model, node.id);
    ui.selectionDepth.textContent = depth === 0 ? 'Hauptthema' : 'Ebene ' + (depth + 1);
    if (document.activeElement !== ui.nodeLabel) ui.nodeLabel.value = node.label;
  }

  function renderFocusButton() {
    const active = Boolean(focusId && Model.getNode(model, focusId));
    const selected = Model.getNode(model, selectedId);
    const label = active ? 'Normalansicht wiederherstellen' : 'Fokus auf ausgewähltes Item und direkte Child-Elemente';
    ui.footerFocus.disabled = !active && !selected;
    ui.footerFocus.classList.toggle('is-active', active);
    ui.footerFocus.setAttribute('aria-pressed', String(active));
    ui.footerFocus.title = label;
    ui.footerFocus.setAttribute('aria-label', label);
  }

  function renderMedia(node) {
    const hasImage = Boolean(node && node.image);
    const hasLink = Boolean(node && node.link);
    const itemName = node ? node.label || 'Idee ohne Text' : 'Kein Item ausgewählt';
    ui.chooseImage.disabled = !node;
    ui.itemLink.disabled = !node;
    ui.openLink.disabled = !hasLink;
    ui.removeImage.disabled = !hasImage;
    ui.removeLink.disabled = !hasLink;
    ui.footerImage.disabled = !node;
    ui.footerLink.disabled = !node;
    ui.imagePreview.hidden = !hasImage;
    ui.removeLink.hidden = !hasLink;
    ui.chooseImageLabel.textContent = hasImage ? 'Bild ändern' : 'Bild hinzufügen';
    ui.imageItemLabel.textContent = itemName;
    ui.linkItemLabel.textContent = itemName;
    ui.footerImage.classList.toggle('has-value', hasImage);
    ui.footerLink.classList.toggle('has-value', hasLink);
    ui.footerImage.title = hasImage ? 'Bild ändern' : 'Bild hinzufügen';
    ui.footerImage.setAttribute('aria-label', ui.footerImage.title);
    ui.footerLink.title = hasLink ? 'Link bearbeiten' : 'Link hinzufügen';
    ui.footerLink.setAttribute('aria-label', ui.footerLink.title);
    if (hasImage) ui.imagePreviewImage.src = node.image;
    else ui.imagePreviewImage.removeAttribute('src');
    if (document.activeElement !== ui.itemLink) ui.itemLink.value = hasLink ? node.link : '';
  }

  function closeItemCard() {
    ui.itemCard.hidden = true;
  }

  function openItemCard(id) {
    if (!Model.getNode(model, id)) return;
    selectNode(id);
    ui.itemCard.hidden = false;
    renderItemCard();
  }

  function renderItemCard() {
    if (ui.itemCard.hidden) return;
    const node = Model.getNode(model, selectedId);
    if (!node) {
      closeItemCard();
      return;
    }
    const parent = node.parentId ? Model.getNode(model, node.parentId) : null;
    const children = Model.getChildren(model, node.id);
    const depth = Model.getDepth(model, node.id);
    ui.cardTitle.textContent = node.label || 'Idee ohne Text';
    ui.cardImageWrapper.hidden = !node.image;
    ui.cardNoImage.hidden = Boolean(node.image);
    if (node.image) {
      ui.cardImage.src = node.image;
      ui.cardImage.alt = node.label || 'Item-Bild';
    } else {
      ui.cardImage.removeAttribute('src');
      ui.cardImage.alt = '';
    }
    ui.cardLevel.textContent = depth === 0 ? 'Ebene 1 · Hauptthema' : 'Ebene ' + (depth + 1);
    ui.cardParent.textContent = parent ? parent.label || 'Idee ohne Text' : '—';
    ui.cardChildren.textContent = String(children.length);
    ui.cardColorSwatch.style.backgroundColor = node.color;
    ui.cardColor.textContent = node.color;
    ui.cardLink.hidden = !node.link;
    ui.cardNoLink.hidden = Boolean(node.link);
    if (node.link) {
      ui.cardLink.href = node.link;
      ui.cardLink.textContent = node.link;
    } else {
      ui.cardLink.removeAttribute('href');
      ui.cardLink.textContent = '';
    }
    ui.cardPosition.textContent = 'X ' + Math.round(node.x) + ', Y ' + Math.round(node.y);
    ui.cardSize.textContent = node.width + ' × ' + node.height + ' px';
    ui.cardSide.textContent = node.side === 1 ? 'Rechts' : node.side === -1 ? 'Links' : 'Zentriert';
    ui.cardTextColor.textContent = node.textColor;
  }

  function editSelectedItem() {
    closeItemCard();
    ui.nodeLabel.focus();
    ui.nodeLabel.select();
  }

  function updateStats() {
    const count = model.nodes.length;
    const visibleCount = getVisibleNodes().length;
    ui.nodeCount.textContent = focusId ? visibleCount + ' von ' + count + ' Ideen' : count + (count === 1 ? ' Idee' : ' Ideen');
  }

  function renderFileName() {
    const fileName = model.fileName || slugify(model.title) + '.drawio';
    ui.fileName.textContent = fileName;
    ui.fileName.title = fileName;
  }

  function renderAll() {
    if (!model.nodes.length) return;
    if (!Model.getNode(model, selectedId)) selectedId = model.nodes[0].id;
    if (focusId) {
      const focusIds = Model.getFocusNodeIds(model, focusId);
      if (!focusIds || !focusIds.has(selectedId)) {
        focusId = null;
        focusReturnView = null;
      }
    }
    if (document.activeElement !== ui.mapTitle) ui.mapTitle.value = model.title;
    renderFileName();
    document.title = model.title + ' – MindExplosion';
    renderCanvas();
    renderInspector();
    updateHistoryButtons();
    updateStats();
    scheduleSave();
  }

  function selectNode(id) {
    if (!Model.getNode(model, id)) return;
    if (selectedId === id) {
      renderInspector();
      return;
    }
    selectedId = id;
    renderCanvas();
    renderInspector();
  }

  function toggleFocusMode() {
    if (focusId) {
      const returnView = focusReturnView;
      focusId = null;
      focusReturnView = null;
      closeItemCard();
      renderCanvas();
      renderInspector();
      updateStats();
      if (returnView) {
        view.x = returnView.x;
        view.y = returnView.y;
        view.zoom = returnView.zoom;
        applyView();
      }
      showToast('Normalansicht wiederhergestellt.');
      return;
    }
    const node = Model.getNode(model, selectedId);
    if (!node) return;
    focusReturnView = { x: view.x, y: view.y, zoom: view.zoom };
    focusId = node.id;
    closeItemCard();
    renderCanvas();
    renderInspector();
    updateStats();
    fitView();
    const visibleCount = getVisibleNodes().length;
    showToast('Fokusmodus: ' + visibleCount + (visibleCount === 1 ? ' Item sichtbar.' : ' Items sichtbar.'));
  }

  function findNodeElement(id) {
    return Array.from(ui.nodesLayer.children).find(function (element) {
      return element.dataset.id === id;
    }) || null;
  }

  function fitView() {
    if (!model) return;
    const nodes = getVisibleNodes();
    if (!nodes.length) return;
    const width = ui.viewport.clientWidth;
    const height = ui.viewport.clientHeight;
    if (!width || !height) return;
    const minX = Math.min.apply(null, nodes.map(function (node) { return node.x - node.width / 2; }));
    const maxX = Math.max.apply(null, nodes.map(function (node) { return node.x + node.width / 2; }));
    const minY = Math.min.apply(null, nodes.map(function (node) { return node.y - node.height / 2; }));
    const maxY = Math.max.apply(null, nodes.map(function (node) { return node.y + node.height / 2; }));
    const mapWidth = Math.max(1, maxX - minX);
    const mapHeight = Math.max(1, maxY - minY);
    view.zoom = clamp(Math.min((width - 100) / mapWidth, (height - 100) / mapHeight), 0.25, 1.25);
    view.x = width / 2 - ((minX + maxX) / 2) * view.zoom;
    view.y = height / 2 - ((minY + maxY) / 2) * view.zoom;
    applyView();
  }

  function zoomAt(factor, clientX, clientY) {
    const rectangle = ui.viewport.getBoundingClientRect();
    const pointX = Number.isFinite(clientX) ? clientX - rectangle.left : rectangle.width / 2;
    const pointY = Number.isFinite(clientY) ? clientY - rectangle.top : rectangle.height / 2;
    const nextZoom = clamp(view.zoom * factor, 0.2, 2.5);
    const mapX = (pointX - view.x) / view.zoom;
    const mapY = (pointY - view.y) / view.zoom;
    view.x = pointX - mapX * nextZoom;
    view.y = pointY - mapY * nextZoom;
    view.zoom = nextZoom;
    applyView();
  }

  function addChild() {
    const parent = Model.getNode(model, selectedId);
    if (!parent) return;
    const siblings = Model.getChildren(model, parent.id);
    let side = parent.side;
    if (!parent.parentId) {
      const right = siblings.filter(function (node) { return node.side === 1; }).length;
      const left = siblings.filter(function (node) { return node.side === -1; }).length;
      side = siblings.length === 0 || right <= left ? 1 : -1;
    } else if (side !== 1 && side !== -1) {
      side = 1;
    }
    const node = Model.createNode(createId(), 'Neue Idee', {
      parentId: parent.id,
      side,
      x: parent.x + side * 230,
      y: parent.y + (siblings.length ? 96 : 82)
    });
    commit(Model.addNode(model, node), node.id, { focusLabel: true });
  }

  function addSibling() {
    const current = Model.getNode(model, selectedId);
    if (!current) return;
    const isRoot = !current.parentId;
    const options = {
      parentId: current.parentId,
      side: current.side,
      x: current.x + (isRoot ? 240 : 0),
      y: current.y + (isRoot ? 0 : 96)
    };
    if (isRoot) {
      options.width = current.width;
      options.height = current.height;
    }
    const node = Model.createNode(createId(), 'Neue Idee', options);
    commit(Model.addNode(model, node), node.id, { focusLabel: true });
  }

  function deleteSelected() {
    const node = Model.getNode(model, selectedId);
    if (!node || model.nodes.length === 1) {
      showToast('Die letzte Idee kann nicht gelöscht werden.', true);
      return;
    }
    const descendants = Model.getDescendantIds(model, node.id);
    if (descendants.size > 1 && !window.confirm('Diese Idee und ' + (descendants.size - 1) + ' untergeordnete Ideen löschen?')) return;
    const next = Model.removeNode(model, node.id);
    commit(next, next.nodes[0] && next.nodes[0].id);
  }

  function newMap() {
    if (!window.confirm('Eine neue Mindmap beginnen? Die aktuelle Karte bleibt über „Rückgängig“ erreichbar.')) return;
    const next = Model.createEmptyModel(createId());
    commit(next, next.nodes[0].id, { fit: true, focusLabel: true });
    closeItemCard();
  }

  function autoLayout() {
    if (model.nodes.length < 2) {
      fitView();
      return;
    }
    commit(Model.layoutModel(model), selectedId, { fit: true });
  }

  function slugify(value) {
    const slug = String(value).toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return slug || 'mindmap';
  }

  function exportMap() {
    try {
      const xml = Model.serializeDrawio(model);
      const fileName = model.fileName || slugify(model.title) + '.drawio';
      const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 0);
      saveLocal();
      showToast(fileName + ' exportiert.');
    } catch (error) {
      showToast('Export fehlgeschlagen: ' + error.message, true);
    }
  }

  async function importMap() {
    const file = ui.fileInput.files && ui.fileInput.files[0];
    if (!file) return;
    setSaveStatus('Datei wird geöffnet …', 'saving');
    try {
      const xml = await file.text();
      const parsed = await Model.parseDrawio(xml);
      const imported = Model.setFileName(parsed, file.name);
      commit(imported, imported.nodes[0].id, { fit: true });
      closeItemCard();
      showToast('draw.io-Datei geöffnet.');
    } catch (error) {
      setSaveStatus('Datei konnte nicht geöffnet werden', 'error');
      showToast(error.message || 'Die draw.io-Datei konnte nicht geöffnet werden.', true);
    } finally {
      ui.fileInput.value = '';
    }
  }

  function openMediaDialog(dialog) {
    const node = Model.getNode(model, selectedId);
    if (!node) return;
    renderMedia(node);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeMediaDialog(dialog) {
    if (!dialog.hasAttribute('open')) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function openItemLink(id) {
    const node = Model.getNode(model, id || selectedId);
    if (!node || !node.link) {
      showToast('Für dieses Item ist kein Link hinterlegt.', true);
      return;
    }
    window.open(node.link, '_blank', 'noopener,noreferrer');
  }

  function removeItemImage() {
    const node = Model.getNode(model, selectedId);
    if (!node || !node.image) return;
    commit(Model.updateNode(model, node.id, { image: '' }), node.id);
    showToast('Bild entfernt.');
  }

  function removeItemLink() {
    const node = Model.getNode(model, selectedId);
    if (!node || !node.link) return;
    commit(Model.updateNode(model, node.id, { link: '' }), node.id);
    showToast('Link entfernt.');
  }

  function applyItemLink() {
    const node = Model.getNode(model, selectedId);
    if (!node) return;
    const value = ui.itemLink.value.trim();
    const link = Model.normalizeLink(value);
    if (value && !link) {
      showToast('Bitte einen gültigen HTTP-, HTTPS- oder Mailto-Link eingeben.', true);
      renderMedia(node);
      return;
    }
    if (link === node.link) {
      renderMedia(node);
      return;
    }
    commit(Model.updateNode(model, node.id, { link }), node.id);
    showToast(link ? 'Link gespeichert.' : 'Link entfernt.');
  }

  function resizeImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) {
        reject(new Error('Bitte eine PNG-, JPEG-, WebP- oder GIF-Datei auswählen.'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        reject(new Error('Das Bild darf höchstens 10 MB groß sein.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('Die Bilddatei konnte nicht gelesen werden.')); };
      reader.onload = function () {
        const image = new Image();
        image.onerror = function () { reject(new Error('Das Bildformat wird nicht unterstützt.')); };
        image.onload = function () {
          try {
            const width = image.naturalWidth || image.width;
            const height = image.naturalHeight || image.height;
            if (!width || !height) throw new Error('Das Bild enthält keine gültigen Abmessungen.');
            const scale = Math.min(1, 512 / Math.max(width, height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Die Bildverarbeitung wird von diesem Browser nicht unterstützt.');
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            let quality = 0.84;
            let data = canvas.toDataURL('image/jpeg', quality);
            while (data.length > 1000000 && quality > 0.55) {
              quality -= 0.08;
              data = canvas.toDataURL('image/jpeg', quality);
            }
            if (!Model.normalizeImage(data)) throw new Error('Das Bild ist nach der Verkleinerung immer noch zu groß.');
            resolve(data);
          } catch (error) {
            reject(error);
          }
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleImageFile() {
    const file = ui.imageInput.files && ui.imageInput.files[0];
    if (!file) return;
    const nodeId = selectedId;
    ui.chooseImage.disabled = true;
    setSaveStatus('Bild wird verarbeitet …', 'saving');
    try {
      const image = await resizeImage(file);
      if (!Model.getNode(model, nodeId)) return;
      commit(Model.updateNode(model, nodeId, { image }), selectedId);
      showToast('Bild gespeichert.');
    } catch (error) {
      setSaveStatus('Bild konnte nicht hinzugefügt werden', 'error');
      showToast(error.message || 'Das Bild konnte nicht hinzugefügt werden.', true);
    } finally {
      ui.imageInput.value = '';
      renderMedia(Model.getNode(model, selectedId));
    }
  }

  function finishTextEdit(kind) {
    const snapshot = editSnapshots[kind];
    editSnapshots[kind] = null;
    if (snapshot && JSON.stringify(snapshot) !== JSON.stringify(model)) {
      history.push(snapshot);
      if (history.length > 60) history.shift();
      future = [];
      updateHistoryButtons();
    }
  }

  function onNodePointerDown(event) {
    const element = event.target.closest('.mind-node');
    if (!element || event.button !== 0) return;
    event.stopPropagation();
    if (pinch || touchPointers.size > 1) return;
    if (event.target.closest('.node-link-indicator')) return;
    const id = element.dataset.id;
    selectNode(id);
    ui.viewport.focus({ preventScroll: true });
    const node = Model.getNode(model, id);
    drag = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: node.x,
      originY: node.y,
      snapshot: clone(model),
      moved: false
    };
    window.addEventListener('pointermove', onNodePointerMove);
    window.addEventListener('pointerup', onNodePointerUp);
    window.addEventListener('pointercancel', onNodePointerUp);
  }

  function onNodePointerMove(event) {
    if (pinch || !drag || event.pointerId !== drag.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 3) return;
    if (!drag.moved) {
      pushHistory(drag.snapshot);
      drag.moved = true;
      closeItemCard();
    }
    const id = drag.id;
    model = Model.updateNode(model, id, {
      x: drag.originX + deltaX / view.zoom,
      y: drag.originY + deltaY / view.zoom
    });
    const element = findNodeElement(id);
    const node = Model.getNode(model, id);
    if (element) {
      element.style.left = (node.x - node.width / 2) + 'px';
      element.style.top = (node.y - node.height / 2) + 'px';
    }
    renderEdges();
    event.preventDefault();
  }

  function cancelNodeDrag() {
    drag = null;
    window.removeEventListener('pointermove', onNodePointerMove);
    window.removeEventListener('pointerup', onNodePointerUp);
    window.removeEventListener('pointercancel', onNodePointerUp);
  }

  function onNodePointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.moved) {
      suppressClickUntil = Date.now() + 250;
      scheduleSave();
    }
    cancelNodeDrag();
  }

  function cancelPan() {
    if (pan && ui.viewport.hasPointerCapture(pan.pointerId)) {
      ui.viewport.releasePointerCapture(pan.pointerId);
    }
    pan = null;
    ui.viewport.classList.remove('is-panning');
  }

  function onViewportPointerDown(event) {
    if (!pinch && touchPointers.size <= 1 && event.button === 0 && !event.target.closest('.mind-node')) {
      closeItemCard();
    }
    if (pinch || touchPointers.size > 1 || event.button !== 0 || event.target.closest('.mind-node')) return;
    pan = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      viewX: view.x,
      viewY: view.y
    };
    ui.viewport.setPointerCapture(event.pointerId);
    ui.viewport.classList.add('is-panning');
  }

  function onViewportPointerMove(event) {
    if (pinch || !pan || event.pointerId !== pan.pointerId) return;
    view.x = pan.viewX + event.clientX - pan.startX;
    view.y = pan.viewY + event.clientY - pan.startY;
    applyView();
  }

  function onViewportPointerUp(event) {
    if (!pan || event.pointerId !== pan.pointerId) return;
    cancelPan();
  }

  function localCenter(points, rectangle) {
    const center = points.reduce(function (result, point) {
      result.x += point.x;
      result.y += point.y;
      return result;
    }, { x: 0, y: 0 });
    return {
      x: center.x / points.length - rectangle.left,
      y: center.y / points.length - rectangle.top
    };
  }

  function pointerDistance(points) {
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  function releaseTouchPointer(pointerId) {
    if (ui.viewport.hasPointerCapture(pointerId)) ui.viewport.releasePointerCapture(pointerId);
  }

  function onGesturePointerDown(event) {
    if (event.pointerType !== 'touch') return;
    touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touchPointers.size !== 2) return;
    cancelNodeDrag();
    cancelPan();
    const points = Array.from(touchPointers.values());
    const rectangle = ui.viewport.getBoundingClientRect();
    const center = localCenter(points, rectangle);
    pinch = {
      pointerIds: Array.from(touchPointers.keys()),
      startDistance: Math.max(1, pointerDistance(points)),
      startZoom: view.zoom,
      mapCenter: {
        x: (center.x - view.x) / view.zoom,
        y: (center.y - view.y) / view.zoom
      }
    };
    touchPointers.forEach(function (_, pointerId) {
      try {
        ui.viewport.setPointerCapture(pointerId);
      } catch (error) {
        return;
      }
    });
    suppressClickUntil = Date.now() + 350;
    ui.viewport.classList.add('is-pinching');
    event.preventDefault();
  }

  function onGesturePointerMove(event) {
    if (event.pointerType !== 'touch' || !touchPointers.has(event.pointerId)) return;
    touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!pinch || !pinch.pointerIds.includes(event.pointerId)) return;
    const points = pinch.pointerIds.map(function (pointerId) { return touchPointers.get(pointerId); });
    if (points.some(function (point) { return !point; })) return;
    const rectangle = ui.viewport.getBoundingClientRect();
    const center = localCenter(points, rectangle);
    const nextZoom = clamp(pinch.startZoom * pointerDistance(points) / pinch.startDistance, 0.2, 2.5);
    view.zoom = nextZoom;
    view.x = center.x - pinch.mapCenter.x * nextZoom;
    view.y = center.y - pinch.mapCenter.y * nextZoom;
    suppressClickUntil = Date.now() + 350;
    applyView();
    event.preventDefault();
  }

  function onGesturePointerEnd(event) {
    if (event.pointerType !== 'touch' || !touchPointers.has(event.pointerId)) return;
    const wasPinching = Boolean(pinch);
    touchPointers.delete(event.pointerId);
    releaseTouchPointer(event.pointerId);
    if (wasPinching) {
      pinch = null;
      suppressClickUntil = Date.now() + 350;
      ui.viewport.classList.remove('is-pinching');
      touchPointers.forEach(function (_, pointerId) { releaseTouchPointer(pointerId); });
      event.preventDefault();
    }
    if (touchPointers.size === 0) {
      pinch = null;
      ui.viewport.classList.remove('is-pinching');
    }
  }

  function onGestureClickCapture(event) {
    if (Date.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function isEditable(target) {
    return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable;
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && key === 's') {
      event.preventDefault();
      exportMap();
      return;
    }
    if (key === 'escape' && !ui.itemCard.hidden && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      closeItemCard();
      return;
    }
    if (isEditable(event.target)) return;
    if (modifier && key === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (modifier && key === 'y') {
      event.preventDefault();
      redo();
      return;
    }
    if (modifier && key === '0') {
      event.preventDefault();
      fitView();
      return;
    }
    if (event.key === 'F2') {
      event.preventDefault();
      editSelectedItem();
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      deleteSelected();
      return;
    }
    const canvasFocused = event.target === ui.viewport || event.target.classList.contains('mind-node');
    if (canvasFocused && event.key === 'Tab' && !modifier) {
      event.preventDefault();
      addChild();
      return;
    }
    if (canvasFocused && event.key === 'Enter' && !modifier) {
      event.preventDefault();
      addSibling();
    }
  }

  function closeSettings() {
    if (!ui.settingsDialog.hasAttribute('open')) return;
    if (typeof ui.settingsDialog.close === 'function') ui.settingsDialog.close();
    else ui.settingsDialog.removeAttribute('open');
  }

  function renderLevelColorSettings() {
    const colors = Model.getLevelColors(model);
    const maxDepth = model.nodes.reduce(function (maximum, node) {
      return Math.max(maximum, Model.getDepth(model, node.id));
    }, 0);
    const levelCount = Math.max(6, colors.length, maxDepth + 1);
    const rows = [];
    for (let level = 0; level < levelCount; level += 1) {
      const isLast = level === levelCount - 1;
      const appliesToDeeperLevels = isLast && maxDepth >= level;
      const row = document.createElement('label');
      row.className = 'level-color-row';
      const text = document.createElement('span');
      text.className = 'level-color-label';
      const title = document.createElement('span');
      title.textContent = 'Ebene ' + (level + 1) + (appliesToDeeperLevels ? '+' : '');
      const hint = document.createElement('small');
      hint.textContent = level === 0 ? 'Hauptthema' : appliesToDeeperLevels ? 'Gilt auch für tiefere Ebenen' : 'Alle Elemente dieser Ebene';
      text.append(title, hint);
      const input = document.createElement('input');
      input.type = 'color';
      input.value = colors[Math.min(level, colors.length - 1)];
      input.dataset.level = String(level);
      input.setAttribute('aria-label', 'Hintergrundfarbe für Ebene ' + (level + 1));
      row.append(text, input);
      rows.push(row);
    }
    ui.levelColorSettings.replaceChildren.apply(ui.levelColorSettings, rows);
  }

  function openSettings() {
    renderLevelColorSettings();
    if (typeof ui.settingsDialog.showModal === 'function') ui.settingsDialog.showModal();
    else ui.settingsDialog.setAttribute('open', '');
  }

  function applySettings(event) {
    event.preventDefault();
    const inputs = Array.from(ui.levelColorSettings.querySelectorAll('input[type="color"]'));
    inputs.sort(function (first, second) {
      return Number(first.dataset.level) - Number(second.dataset.level);
    });
    const colors = inputs.map(function (input) { return input.value; });
    commit(Model.updateLevelColors(model, colors), selectedId);
    closeSettings();
    showToast('Ebenenfarben übernommen.');
  }

  function resetSettings() {
    const inputs = Array.from(ui.levelColorSettings.querySelectorAll('input[type="color"]'));
    inputs.forEach(function (input) {
      const level = Number(input.dataset.level);
      input.value = Model.DEFAULT_LEVEL_COLORS[Math.min(level, Model.DEFAULT_LEVEL_COLORS.length - 1)];
    });
  }

  function bindEvents() {
    ui.newMap.addEventListener('click', newMap);
    ui.openMap.addEventListener('click', function () { ui.fileInput.click(); });
    ui.fileInput.addEventListener('change', importMap);
    ui.exportMap.addEventListener('click', exportMap);
    ui.undo.addEventListener('click', undo);
    ui.redo.addEventListener('click', redo);
    ui.autoLayout.addEventListener('click', autoLayout);
    ui.addChild.addEventListener('click', addChild);
    ui.addSibling.addEventListener('click', addSibling);
    ui.deleteNode.addEventListener('click', deleteSelected);
    ui.footerFocus.addEventListener('click', toggleFocusMode);
    ui.footerImage.addEventListener('click', function () { openMediaDialog(ui.imageDialog); });
    ui.footerLink.addEventListener('click', function () { openMediaDialog(ui.linkDialog); });
    ui.closeItemCard.addEventListener('click', closeItemCard);
    ui.cardEdit.addEventListener('click', editSelectedItem);
    ui.cardImageAction.addEventListener('click', function () { openMediaDialog(ui.imageDialog); });
    ui.cardLinkAction.addEventListener('click', function () { openMediaDialog(ui.linkDialog); });
    ui.closeImageDialog.addEventListener('click', function () { closeMediaDialog(ui.imageDialog); });
    ui.doneImageDialog.addEventListener('click', function () { closeMediaDialog(ui.imageDialog); });
    ui.closeLinkDialog.addEventListener('click', function () { closeMediaDialog(ui.linkDialog); });
    ui.doneLinkDialog.addEventListener('click', function () { closeMediaDialog(ui.linkDialog); });
    [ui.imageDialog, ui.linkDialog].forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeMediaDialog(dialog);
      });
    });
    ui.chooseImage.addEventListener('click', function () { ui.imageInput.click(); });
    ui.imageInput.addEventListener('change', handleImageFile);
    ui.removeImage.addEventListener('click', removeItemImage);
    ui.itemLink.addEventListener('change', applyItemLink);
    ui.itemLink.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        ui.itemLink.blur();
      }
    });
    ui.openLink.addEventListener('click', function () { openItemLink(selectedId); });
    ui.removeLink.addEventListener('click', removeItemLink);
    ui.zoomIn.addEventListener('click', function () { zoomAt(1.2); });
    ui.zoomOut.addEventListener('click', function () { zoomAt(1 / 1.2); });
    ui.zoomFit.addEventListener('click', fitView);
    ui.zoomLevel.addEventListener('click', fitView);

    ui.nodesLayer.addEventListener('pointerdown', onNodePointerDown);
    ui.nodesLayer.addEventListener('click', function (event) {
      const indicator = event.target.closest('.node-link-indicator');
      if (indicator) {
        event.preventDefault();
        event.stopPropagation();
        openItemLink(indicator.dataset.linkId);
        return;
      }
      const element = event.target.closest('.mind-node');
      if (!element) return;
      event.preventDefault();
      openItemCard(element.dataset.id);
    });
    ui.nodesLayer.addEventListener('dblclick', function (event) {
      if (event.target.closest('.node-link-indicator')) return;
      const element = event.target.closest('.mind-node');
      if (!element) return;
      event.preventDefault();
      selectNode(element.dataset.id);
      editSelectedItem();
    });
    ui.nodesLayer.addEventListener('dragstart', function (event) { event.preventDefault(); });
    ui.nodesLayer.addEventListener('keydown', function (event) {
      const indicator = event.target.closest('.node-link-indicator');
      if (indicator && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        event.stopPropagation();
        openItemLink(indicator.dataset.linkId);
        return;
      }
      const element = event.target.closest('.mind-node');
      if (element && event.key === ' ') {
        event.preventDefault();
        selectNode(element.dataset.id);
      }
    });

    ui.viewport.addEventListener('pointerdown', onGesturePointerDown, { capture: true });
    ui.viewport.addEventListener('pointermove', onGesturePointerMove, { capture: true });
    ui.viewport.addEventListener('pointerup', onGesturePointerEnd, { capture: true });
    ui.viewport.addEventListener('pointercancel', onGesturePointerEnd, { capture: true });
    ['click', 'dblclick'].forEach(function (eventName) {
      ui.viewport.addEventListener(eventName, onGestureClickCapture, { capture: true });
    });
    ui.viewport.addEventListener('pointerdown', onViewportPointerDown);
    ui.viewport.addEventListener('pointermove', onViewportPointerMove);
    ui.viewport.addEventListener('pointerup', onViewportPointerUp);
    ui.viewport.addEventListener('pointercancel', onViewportPointerUp);
    ui.viewport.addEventListener('wheel', function (event) {
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      zoomAt(Math.exp(-delta * 0.001), event.clientX, event.clientY);
    }, { passive: false });

    ui.nodeLabel.addEventListener('focus', function () { editSnapshots.label = clone(model); });
    ui.nodeLabel.addEventListener('input', function () {
      if (!Model.getNode(model, selectedId)) return;
      model = Model.updateNode(model, selectedId, { label: ui.nodeLabel.value });
      renderCanvas();
      scheduleSave();
    });
    ui.nodeLabel.addEventListener('change', function () { finishTextEdit('label'); });
    ui.mapTitle.addEventListener('focus', function () { editSnapshots.title = clone(model); });
    ui.mapTitle.addEventListener('input', function () {
      model = Model.setTitle(model, ui.mapTitle.value);
      model = Model.setFileName(model, slugify(model.title) + '.drawio');
      renderFileName();
      document.title = model.title + ' – MindExplosion';
      scheduleSave();
    });
    ui.mapTitle.addEventListener('change', function () { finishTextEdit('title'); });

    ui.openSettings.addEventListener('click', openSettings);
    ui.inspectorSettings.addEventListener('click', openSettings);
    ui.closeSettings.addEventListener('click', closeSettings);
    ui.cancelSettings.addEventListener('click', closeSettings);
    ui.resetSettings.addEventListener('click', resetSettings);
    ui.settingsForm.addEventListener('submit', applySettings);
    ui.settingsDialog.addEventListener('click', function (event) {
      if (event.target === ui.settingsDialog) closeSettings();
    });

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', saveLocal);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') saveLocal();
    });
  }

  async function init() {
    bindEvents();
    let saved = null;
    let storageError = null;
    let loadError = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      storageError = error;
      suppressSave = true;
    }
    if (saved) {
      try {
        model = await Model.parseDrawio(saved);
      } catch (error) {
        model = Model.createDemoModel();
        suppressSave = true;
        loadError = error;
      }
    } else {
      model = Model.createDemoModel();
    }
    selectedId = model.nodes[0].id;
    renderAll();
    requestAnimationFrame(fitView);
    if (loadError) {
      setSaveStatus('Gespeicherte Karte nicht lesbar', 'error');
      showToast('Die lokal gespeicherte Karte konnte nicht geladen werden. Es wurde eine Demo geöffnet; die fehlerhaften Daten wurden nicht überschrieben.', true);
    } else if (storageError) {
      setSaveStatus('Lokaler Speicher nicht verfügbar', 'error');
      showToast('Der Browser blockiert den lokalen Speicher. Die App funktioniert weiterhin; sichere deine Karte als .drawio-Datei.', true);
    }
  }

  init().catch(function (error) {
    setSaveStatus('Anwendung konnte nicht starten', 'error');
    showToast(error.message || 'MindExplosion konnte nicht gestartet werden.', true);
  });
})();
