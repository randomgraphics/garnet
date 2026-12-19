const api = acquireVsCodeApi();
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  canvases = [$('a'), $('b')],
  panes = canvases.map((c) => c.parentElement);
const root = document.body.dataset.root;
const transforms = ['tone', 'white', 'output', 'gamma'];
const settings = ['space', 'ev', 'checker', ...transforms];
const state = api.getState() || {};
for (const k of settings) if (k in state) $(k)[k === 'checker' ? 'checked' : 'value'] = state[k];

// Older webviews could persist the retired Raw input mode.
if (!$('space').value) $('space').value = 'auto';

const checks = [...document.querySelectorAll('#channels input')];
function setChannels(mask) {
  state.channel = mask;
  for (const box of checks) box.checked = mask.includes(box.value);
}
setChannels(state.channel || 'rgba');
for (const box of checks)
  box.onchange = () => {
    const mask = checks
      .filter((b) => b.checked)
      .map((b) => b.value)
      .join('');
    setChannels(mask || state.channel);
    update();
  };
for (const el of document.querySelectorAll('label input, label select')) {
  const label = el.closest('label');
  label.title ||= el.title;
  el.title ||= label.title;
}
for (const el of document.querySelectorAll('h2'))
  el.title = el.parentElement.querySelector('[title]')?.title || el.textContent;
function showTransformOptions() {
  $('white').closest('label').hidden = $('tone').value !== 'extended';
  $('gamma').closest('label').hidden = $('output').value !== 'gamma';
}
showTransformOptions();
let decoder,
  worker,
  frames = [],
  busy = false,
  pending = false,
  fit = true,
  scale = 1,
  x = 0,
  y = 0,
  drag,
  pin,
  hover;
function status(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
  if (error) $('status').scrollIntoView({ block: 'nearest' });
}
function dock(bottom) {
  document.body.className = bottom ? 'bottom' : 'side';
  $('dock').textContent = bottom ? 'Panel right' : 'Panel below';
}
dock(state.bottom ?? document.body.classList.contains('bottom'));
$('dock').onclick = () => {
  state.bottom = !document.body.classList.contains('bottom');
  dock(state.bottom);
  api.setState(state);
  api.postMessage({ action: 'dock', bottom: state.bottom });
};
$('reload').onclick = () => api.postMessage({ action: 'reload' });

const menu = $('commands');
let returnFocus;
function closeMenu() {
  if (menu.hidden) return;
  menu.hidden = true;
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}
function openMenu(x, y) {
  drag = null;
  if (menu.hidden) returnFocus = document.activeElement === document.body ? stage : document.activeElement;
  menu.hidden = false;
  positionMenu(x, y);
  menu.querySelector('button:not([hidden])').focus({ preventScroll: true });
}
function positionMenu(x, y) {
  menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth)) + 'px';
  menu.style.top = Math.max(0, Math.min(y, innerHeight - menu.offsetHeight)) + 'px';
}
document.addEventListener(
  'contextmenu',
  (e) => {
    if (e.target.closest('input[type=number]')) return;
    e.preventDefault();
    e.stopPropagation();
    openMenu(e.clientX, e.clientY);
  },
  true,
);
document.addEventListener(
  'pointerdown',
  (e) => {
    if (menu.contains(e.target)) return;
    // A Control-click may arrive as a primary pointer before macOS sends contextmenu.
    if (e.ctrlKey && e.button === 0 && !e.target.closest('input,select,button')) {
      e.preventDefault();
      e.stopPropagation();
      openMenu(e.clientX, e.clientY);
    } else if (!menu.hidden) {
      closeMenu();
      e.stopPropagation();
    }
  },
  true,
);
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault();
      e.stopPropagation();
      const rect = document.activeElement.getBoundingClientRect();
      openMenu(rect.left + 12, rect.top + 12);
      return;
    }
    if (menu.hidden) return;
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === ' ') return;
    e.preventDefault();
    if (e.key === 'Escape' || e.key === 'Tab') return closeMenu();
    const items = [...menu.querySelectorAll('button:not([hidden])')];
    const i = items.indexOf(document.activeElement);
    const n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (n !== undefined) items[(n + items.length) % items.length].focus();
  },
  true,
);
menu.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) closeMenu();
  },
  true,
);
window.addEventListener('blur', closeMenu);
window.addEventListener('resize', () => {
  if (!menu.hidden) positionMenu(menu.offsetLeft, menu.offsetTop);
});
const markers = panes.map((pane) => {
  const marker = document.createElement('div');
  marker.className = 'pin';
  marker.hidden = true;
  marker.setAttribute('aria-hidden', 'true');
  pane.append(marker);
  return marker;
});
function drawPin() {
  markers.forEach((marker, i) => {
    const frame = frames[i];
    marker.hidden = !pin || !frame || pin[0] < 0 || pin[1] < 0 || pin[0] >= frame.w || pin[1] >= frame.h;
    if (marker.hidden) return;
    const size = Math.max(11, scale);
    marker.style.width = marker.style.height = size + 'px';
    marker.style.left = x + (pin[0] + 0.5) * scale - size / 2 + 'px';
    marker.style.top = y + (pin[1] + 0.5) * scale - size / 2 + 'px';
  });
}
const gridPaths = panes.map((p) => p.querySelector('.grid path'));
$('grid').checked = state.grid ?? document.body.dataset.grid !== 'off';
$('grid').onchange = () => {
  state.grid = $('grid').checked;
  if (perImage[active]) perImage[active].display.grid = state.grid;
  api.setState(state);
  api.postMessage({ action: 'grid', enabled: state.grid });
  drawGrid();
};
function drawGrid() {
  for (const [i, path] of gridPaths.entries()) {
    const frame = frames[i],
      pane = panes[i];
    if (!perImage[i]?.display.grid || scale < 8 || !frame || pane.hidden) {
      path.removeAttribute('d');
      continue;
    }
    // Bound work by the viewport, even when the image is many screens wide.
    const left = Math.max(0, x),
      top = Math.max(0, y);
    const right = Math.min(pane.clientWidth, x + frame.w * scale);
    const bottom = Math.min(pane.clientHeight, y + frame.h * scale);
    const lines = [];
    if (right > left && bottom > top) {
      for (let col = Math.max(1, Math.ceil(-x / scale)); col < frame.w && x + col * scale < right; col++) {
        lines.push('M' + (Math.floor(x + col * scale) + 0.5) + ' ' + top + 'V' + bottom);
      }
      for (let row = Math.max(1, Math.ceil(-y / scale)); row < frame.h && y + row * scale < bottom; row++) {
        lines.push('M' + left + ' ' + (Math.floor(y + row * scale) + 0.5) + 'H' + right);
      }
    }
    path.setAttribute('d', lines.join(''));
  }
}
function resize() {
  if (!frames.length) return;
  const w = (panes[0].hidden ? panes[1] : panes[0]).clientWidth,
    h = (panes[0].hidden ? panes[1] : panes[0]).clientHeight;
  const width = Math.max(...frames.map((f) => f.w)),
    height = Math.max(...frames.map((f) => f.h));
  if (fit) {
    scale = Math.max(0.0001, Math.min((w - 32) / width, (h - 32) / height));
    x = (w - width * scale) / 2;
    y = (h - height * scale) / 2;
  }
  for (const c of canvases) {
    c.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    c.style.imageRendering = scale >= 1 ? 'pixelated' : 'auto';
    c.style.backgroundSize = 18 / scale + 'px ' + 18 / scale + 'px';
  }
  drawGrid();
  drawPin();
  $('zoom').textContent = Number((scale * 100).toFixed(2)) + '%';
}
const observer = new ResizeObserver(resize);
for (const pane of panes) observer.observe(pane);
function zoom(
  next,
  cx = (panes[0].hidden ? panes[1] : panes[0]).clientWidth / 2,
  cy = (panes[0].hidden ? panes[1] : panes[0]).clientHeight / 2,
) {
  fit = false;
  next = Math.min(1024, Math.max(0.0001, next));
  x = cx - ((cx - x) * next) / scale;
  y = cy - ((cy - y) * next) / scale;
  scale = next;
  resize();
}
$('fit').onclick = () => {
  fit = true;
  resize();
};
$('actual').onclick = () => zoom(1);
stage.ondblclick = () => {
  releasePin();
  $('fit').click();
};
function local(e) {
  const rect = (e.target.closest('.pane') || panes[0]).getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top];
}
stage.onwheel = (e) => {
  e.preventDefault();
  zoom(
    scale * Math.exp(-Math.sign(e.deltaY) * Math.min(0.5, Math.abs(e.deltaY) * (e.deltaMode ? 0.04 : 0.002))),
    ...local(e),
  );
};
function inspect(point) {
  if (worker && frames.length && point) worker.postMessage({ point });
}
function locate(e) {
  const [cx, cy] = local(e);
  return [Math.floor((cx - x) / scale), Math.floor((cy - y) / scale)];
}
function insideImage([col, row]) {
  return col >= 0 && row >= 0 && frames.some((frame) => col < frame.w && row < frame.h);
}
function nearDivider(e) {
  if ($('wipe').hidden) return false;
  const rect = stage.getBoundingClientRect();
  return Math.abs(e.clientX - rect.left - (rect.width * Number($('wipe').value)) / 100) <= 5;
}
stage.onpointerdown = (e) => {
  if (e.button !== 0) return;
  const divider = nearDivider(e);
  drag = { divider, cx: e.clientX, cy: e.clientY, x, y };
  e.target.setPointerCapture(e.pointerId);
};
stage.onpointermove = (e) => {
  if (drag?.divider) {
    const rect = stage.getBoundingClientRect();
    $('wipe').value = (100 * (e.clientX - rect.left)) / rect.width;
    $('wipe').oninput();
    return;
  }
  stage.classList.toggle('divider', !drag && nearDivider(e));
  if (drag) {
    const dx = e.clientX - drag.cx,
      dy = e.clientY - drag.cy;
    if (Math.abs(dx) + Math.abs(dy) > 2 || drag.moved) {
      drag.moved = true;
      fit = false;
      x = drag.x + dx;
      y = drag.y + dy;
      resize();
    }
  } else if (!pin) {
    const point = locate(e);
    if (insideImage(point)) {
      hover = point;
      inspect(hover);
    }
  }
};
stage.onpointerup = (e) => {
  if (drag && !drag.divider && !drag.moved) {
    const point = locate(e);
    const [col, row] = point;
    // Wipe clips the second pane, so the browser hit test already selects
    // the visible image. Ignore margins even if the other image is larger.
    const index = panes.indexOf(e.target.closest('.pane'));
    const frame = frames[index];
    if (frame && col >= 0 && row >= 0 && col < frame.w && row < frame.h) {
      if (index !== active) selectTab(index);
      hover = point;
      pin = pin && pin[0] === col && pin[1] === row ? null : point;
      drawPin();
      inspect(point);
    }
  }
  drag = null;
};
stage.onpointercancel = () => (drag = null);
function releasePin() {
  pin = null;
  drawPin();
  inspect(hover);
}
window.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && !$('luminance').hidden) return $('closeHist').click();
  if (e.key === 'Escape' && pin) return releasePin();
  if (/INPUT|SELECT/.test(e.target.tagName)) return;
  if (e.key === 't' && frames.length === 2) {
    $('mode').value = 'toggle';
    $('flip').click();
    update();
  }
  if (e.key === 'f') $('fit').click();
  if (e.key === '1') $('actual').click();
  if (e.key === '+' || e.key === '=') zoom(scale * 1.25);
  if (e.key === '-') zoom(scale / 1.25);
};

function choice(id, n, label) {
  const el = $(id),
    index = dimensions.indexOf(id),
    v = Math.min(n - 1, perImage[active].selection[index]);
  perImage[active].selection[index] = v;
  el.parentElement.hidden = n <= 1;
  if (el.tagName === 'SELECT') {
    el.replaceChildren(...Array.from({ length: n }, (_, i) => new Option(label(i), String(i))));
  } else el.max = n - 1;
  el.value = v;
}
$('view').onchange = () => {
  perImage[active].view = $('view').value;
  update();
};
function formatLabel(format) {
  // Raster decoder metadata describes channel precision before RGBA expansion.
  return format.replace(/\b(Rgba?|La?)(8|16|32F)$/, (_, channels, size) => {
    const bits = parseInt(size, 10);
    return (
      Array.from(channels.toUpperCase(), (key) => key + bits).join(' ') +
      (size.endsWith('F') ? ' FLOAT' : ' UNORM')
    );
  });
}
let paths = [];
function filename(i) {
  const span = document.createElement('span');
  span.className = 'filename';
  span.textContent = frames[i].meta.name;
  span.title = paths[i] || span.textContent;
  return span;
}
const dimensions = ['mip', 'layer', 'face', 'slice'];
let active = 0,
  perImage = [];
function currentDisplay() {
  return {
    channel: state.channel,
    space: $('space').value,
    ev: +$('ev').value,
    tone: $('tone').value,
    white: +$('white').value,
    output: $('output').value,
    gamma: +$('gamma').value,
    checker: $('checker').checked,
    grid: $('grid').checked,
  };
}
function selectTab(i) {
  if (!frames[i]) return;
  active = i;
  const display = perImage[i].display;
  setChannels(display.channel);
  $('space').value = display.space;
  for (const key of transforms) $(key).value = display[key];
  showTransformOptions();
  $('ev').value = display.ev;
  $('stops').textContent = display.ev + ' EV';
  $('checker').checked = display.checker;
  $('grid').checked = display.grid;
  controls();
}
function buildTabs() {
  const row = $('files');
  row.replaceChildren();
  row.classList.toggle('dual', frames.length === 2);
  if (frames.length === 1) {
    row.removeAttribute('role');
    row.append(filename(0));
    return;
  }
  row.setAttribute('role', 'tablist');
  frames.forEach(({ meta }, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'filename';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'imageControls');
    tab.id = 'fileTab' + i;
    tab.textContent = meta.name;
    tab.title = paths[i] || meta.name;
    if (meta.name === frames[1 - i].meta.name) tab.setAttribute('aria-label', tab.title);
    tab.onclick = () => selectTab(i);
    tab.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i;
      selectTab(next);
      $('fileTab' + next).focus();
    };
    row.append(tab);
  });
}
function controls() {
  if (!frames[active]) return;
  const panel = $('imageControls');
  if (frames.length === 2) {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'fileTab' + active);
    for (const [i, tab] of Array.from($('files').children).entries()) {
      tab.setAttribute('aria-selected', String(i === active));
      tab.tabIndex = i === active ? 0 : -1;
    }
  } else {
    panel.removeAttribute('role');
    panel.removeAttribute('aria-labelledby');
  }
  const { meta, w: width, h: height, key } = frames[active];
  const el = $('view');
  el.parentElement.hidden = !meta.choices?.length;
  if (meta.choices?.length) {
    el.setAttribute('aria-label', 'Reinterpret ' + meta.name);
    el.title =
      formatLabel(meta.format) +
      '\nInterpret this image with a compatible storage layout. Original restores the file format.';
    if (el.dataset.key !== meta.source) {
      el.dataset.key = meta.source;
      el.replaceChildren(new Option('Original · ' + meta.source, ''));
      el.options[0].title = 'Restore the original pixel format · ' + meta.source;
      for (const name of meta.choices) {
        const option = new Option(name, name);
        option.title = 'Interpret the same bytes as ' + name;
        el.add(option);
      }
    }
    el.value = perImage[active].view;
  }
  $('details').textContent =
    width +
    ' × ' +
    height +
    ' · ' +
    formatLabel(meta.format) +
    '\n' +
    (meta.srgb ? 'sRGB' : 'Linear') +
    (meta.u16 ? ' · 16-bit' : meta.float ? ' · float' : ' · 8-bit') +
    (meta.shape.slice(2).some((n) => n > 1) && key ? '\nMip/layer/face/Z ' + key : '');
  requestHistogram();
  const [w, h, d, m, l, f] = meta.shape;
  choice('mip', m, (i) => i + ' · ' + Math.max(1, w >>> i) + ' × ' + Math.max(1, h >>> i));
  choice('face', f, (i) => ['+X', '−X', '+Y', '−Y', '+Z', '−Z'][i]);
  choice('slice', Math.max(1, d >>> +$('mip').value), (i) => i);
  choice('layer', l, (i) => i);
}

let flipped = false;
function layout() {
  const dual = frames.length === 2;
  const same = dual && frames[0].w === frames[1].w && frames[0].h === frames[1].h;
  for (const o of $('mode').options) o.disabled = !same && ['heat', 'binary'].includes(o.value);
  if ($('mode').selectedOptions[0]?.disabled) $('mode').value = 'side';
  const mode = dual ? $('mode').value : '';
  stage.className = mode;
  stage.classList.toggle('pair', dual);
  panes.forEach((pane, i) => pane.classList.toggle('check', !!perImage[i]?.display.checker));
  $('comparison').hidden = !dual;
  $('mark').hidden = !same || !['side', 'stack'].includes(mode);
  $('wipe').hidden = mode !== 'wipe';
  $('flip').hidden = mode !== 'toggle';
  if (dual) $('flip').replaceChildren('Show ', filename(flipped ? 0 : 1), ' (T)');
  panes[0].hidden = mode === 'toggle' && flipped;
  panes[1].hidden = !dual || ['binary', 'heat'].includes(mode) || (mode === 'toggle' && !flipped);
  resize();
}
for (const action of ['history', 'compare', 'single', 'overview'])
  $(action).onclick = () => api.postMessage({ action });
$('wipe').oninput = () => stage.style.setProperty('--split', $('wipe').value + '%');
$('flip').onclick = () => {
  flipped = !flipped;
  layout();
};
$('mode').onchange = () => {
  fit = true;
  layout();
  update();
};
$('threshold').oninput = $('highlight').oninput = () => update();
function renderRequest(images, files) {
  return {
    files,
    decoder: files ? decoder : undefined,
    images,
    views: images.map((img) => img.view),
    options: {
      channel: Array.from('rgba')
        .filter((c) => images.every((img) => img.display.channel.includes(c)))
        .join(''),
      mode: $('mode').value,
      threshold: $('threshold').value,
      highlight: $('highlight').checked && ['side', 'stack'].includes($('mode').value),
    },
  };
}
function update() {
  if (perImage[active]) perImage[active].display = currentDisplay();
  $('stops').textContent = $('ev').value + ' EV';
  for (const k of settings) state[k] = $(k)[k === 'checker' ? 'checked' : 'value'];
  api.setState(state);
  if (!worker || !frames.length) return;
  if (busy) {
    pending = true;
    return;
  }
  busy = true;
  // putImageData has synchronously consumed these bytes. Transfer ownership
  // back instead of allocating another full display surface on every adjustment.
  const recycle = frames.map((frame) => frame.recycle ?? []);
  for (const frame of frames) delete frame.recycle;
  worker.postMessage(
    { ...renderRequest(perImage), recycle },
    recycle.flat().map((p) => p.buffer),
  );
}
for (const k of settings) {
  const el = $(k);
  if (el.type === 'number') {
    // Keep partial decimal edits out of persisted state and the renderer.
    el.onchange = () => {
      el.value = Math.max(+el.min, Math.min(+el.max, Number(el.value || el.defaultValue)));
      update();
    };
  } else
    el.oninput = () => {
      showTransformOptions();
      update();
    };
}
for (const [index, k] of dimensions.entries())
  $(k).onchange = () => {
    const el = $(k);
    if (el.type === 'number') el.value = Math.max(0, Math.min(+el.max, Math.floor(+el.value)));
    perImage[active].selection[index] = +el.value;
    controls();
    update();
  };
$('reset').onclick = () => {
  $('tone').value = 'linear';
  $('output').value = 'srgb';
  for (const key of ['white', 'gamma']) $(key).value = $(key).defaultValue;
  showTransformOptions();
  $('ev').value = 0;
  $('space').value = 'auto';
  setChannels('rgba');
  update();
};
let histogramId = 0,
  rows,
  binIndex = 64;
const plots = Array.from($('plots').querySelectorAll('canvas'));
const colors = ['#e2e8f0', '#ff7378', '#69db99', '#66afff', '#c6a0ff'];
const spatial = () => $('scopeMode').value !== 'hist';
const orientation = () => (spatial() ? $('scopeAxis').value : 'hist');
let scopeKey = '',
  scopeWorker;
function configureScope() {
  const wave = spatial();
  $('scopeOptions').hidden = $('scopeView').hidden = !wave;
  $('plots').hidden = $('binAxis').hidden = wave;
  $('scopeChannel').hidden = $('scopeMode').value !== 'wave';
}
function requestHistogram(forceDraw = false) {
  if ($('luminance').hidden || !frames[active]) return;
  const frame = frames[active];
  const ev = $('histScale').value === 'ev',
    axis = orientation();
  $('histName').textContent = frame.meta.name;
  $('histName').title = paths[active] || frame.meta.name;
  // Use the worker's rendered source identity, not pending UI choices. Keep the last
  // counts in the webview so switching RGB views never copies a grid again.
  const key = JSON.stringify([active, frame.key, frame.view, frame.space, ev, axis]);
  if (scopeWorker === worker && scopeKey === key) {
    if (rows && forceDraw) drawScope();
    return;
  }
  scopeWorker = worker;
  scopeKey = key;
  rows = null;
  $('scopeReadout').textContent = 'Computing…';
  $('scopePlot').width = 1;
  worker.postMessage({ histogram: { index: active, ev, axis, id: ++histogramId } });
}
function drawScope() {
  if (!spatial()) return drawHistogram();
  const canvas = $('scopePlot'),
    ctx = canvas.getContext('2d');
  const vertical = orientation() === 'y',
    mode = $('scopeMode').value;
  const parade = mode === 'parade',
    wave = mode === 'wave';
  const selected = 'irgba'.indexOf($('scopeChannel').value);
  const channels = wave ? [selected] : [1, 2, 3];
  const positions = rows[0].length / 128;
  // Draw each parade trace at source analysis resolution. Scale the whole canvas
  // together so faint single-bin peaks remain visible in a narrow overlay.
  const size = 256,
    panels = parade ? 3 : 1;
  canvas.width = vertical ? 128 : size * panels;
  canvas.height = vertical ? size * panels : 128;
  canvas.classList.toggle('vertical', vertical);
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = 255;
  let peak = 1;
  for (const c of channels) for (const count of rows[c]) if (count > peak) peak = count;
  const max = Math.log1p(peak);
  for (const c of channels) {
    const trace = rows[c];
    const color = parade
      ? [
          [255, 103, 105],
          [83, 255, 144],
          [94, 161, 255],
        ][c - 1]
      : c === 0
        ? [255, 255, 255]
        : c === 4
          ? [194, 154, 255]
          : [c === 1 ? 255 : 0, c === 2 ? 255 : 0, c === 3 ? 255 : 0];
    const offset = parade ? (c - 1) * size : 0;
    for (let p = 0; p < size; p++) {
      const start = Math.floor((p * positions) / size) * 128;
      for (let b = 0; b < 128; b++) {
        const count = trace[start + b];
        if (!count) continue;
        const brightness = 0.22 + (0.78 * Math.log1p(count)) / max;
        const index = 4 * (vertical ? (offset + p) * 128 + b : (127 - b) * canvas.width + offset + p);
        for (let k = 0; k < 3; k++) pixels.data[index + k] += brightness * color[k];
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.fillStyle = '#ffffff30';
  for (let i = 1; i < 4; i++) {
    if (vertical) ctx.fillRect(i * 32, 0, 1, canvas.height);
    else ctx.fillRect(0, i * 32, canvas.width, 1);
  }
  if (parade) {
    ctx.fillStyle = '#b8becc';
    for (const v of [size, size * 2]) {
      if (vertical) ctx.fillRect(0, v, canvas.width, 2);
      else ctx.fillRect(v, 0, 2, canvas.height);
    }
  }
  const scale = $('histScale').value === 'ev' ? '−16 … +16 EV' : '0 … 1';
  $('scopeLegend').hidden = wave;
  $('scopeLegend').textContent = wave
    ? $('scopeChannel').selectedOptions[0].textContent
    : parade
      ? vertical
        ? 'R ↓ G ↓ B'
        : 'R → G → B'
      : 'RGB · equal densities appear neutral';
  $('scopeAxes').textContent = vertical ? 'Y ↓   ·   Value → ' + scale : 'X →   ·   Value ↑ ' + scale;
  canvas.setAttribute('aria-label', $('scopeLegend').textContent + ' · ' + $('scopeAxes').textContent);
  $('scopeReadout').textContent = 'Brightness shows sample density';
}
$('scopePlot').onpointermove = (e) => {
  if (!rows || !spatial()) return;
  const rect = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width,
    y = (e.clientY - rect.top) / rect.height;
  const vertical = orientation() === 'y',
    mode = $('scopeMode').value;
  const pos = Math.min(0.999999, Math.max(0, vertical ? y : x)) * (mode === 'parade' ? 3 : 1);
  const positions = rows[0].length / 128;
  const p = Math.floor((pos % 1) * positions);
  const b = Math.max(0, Math.min(127, vertical ? Math.floor(x * 128) : 127 - Math.floor(y * 128)));
  const span = vertical ? frames[active].h : frames[active].w;
  const lo = Math.ceil((p * span) / positions),
    hi = Math.ceil(((p + 1) * span) / positions) - 1;
  const channels =
    mode === 'wave'
      ? ['irgba'.indexOf($('scopeChannel').value)]
      : mode === 'parade'
        ? [1 + Math.floor(pos)]
        : [1, 2, 3];
  const counts = channels.map((c) => 'IRGBA'[c] + ' ' + rows[c][128 * p + b]).join(' · ');
  $('scopeReadout').textContent =
    (vertical ? 'Y ' : 'X ') + lo + (lo === hi ? '' : '–' + hi) + ' · ' + binRange(b) + ' · ' + counts;
};
function showHistogram(visible, save = true) {
  if (save) {
    state.showHistogram = visible;
    api.setState(state);
    api.postMessage({ action: 'histogram', enabled: visible });
  }
  $('luminance').hidden = !visible;
  $('toggleHist').hidden = visible;
  $('toggleHist').setAttribute('aria-expanded', String(visible));
  $('histogram').checked = visible;
  if (visible) requestHistogram();
  else {
    ++histogramId;
    scopeKey = '';
    rows = null;
  }
}
for (const name of ['histScale', 'scopeMode', 'scopeAxis', 'scopeChannel']) {
  const control = $(name);
  control.value = state[name] ?? document.body.dataset[name];
  if (control.selectedIndex < 0) control.selectedIndex = 0;
  control.onchange = () => {
    state[name] = control.value;
    api.setState(state);
    api.postMessage({ action: name, value: control.value });
    configureScope();
    requestHistogram(true);
  };
}
configureScope();
showHistogram(state.showHistogram ?? document.body.dataset.histogram === 'on', false);
$('toggleHist').onclick = () => {
  showHistogram(true);
  $('closeHist').focus({ preventScroll: true });
};
$('closeHist').onclick = () => {
  showHistogram(false);
  $('toggleHist').focus({ preventScroll: true });
};
$('histogram').onchange = () => showHistogram($('histogram').checked);
function binRange(index) {
  const ev = $('histScale').value === 'ev';
  const value = (i) => (ev ? (i - 64) / 4 : +(i / 128).toFixed(4));
  return index === 0
    ? '< ' + value(1)
    : index === 127
      ? '≥ ' + value(127)
      : value(index) + ' – ' + value(index + 1);
}
function drawHistogram() {
  if (!rows) return;
  const ev = $('histScale').value === 'ev';
  $('histMin').textContent = ev ? '−16' : '0';
  $('histMax').textContent = ev ? '+16 EV' : '1';
  const range = binRange(binIndex);
  $('binRange').textContent = range;
  $('plots').setAttribute('aria-valuenow', binIndex);
  const counts = [];
  plots.forEach((canvas, i) => {
    const bins = rows[i],
      ctx = canvas.getContext('2d');
    const max = Math.log1p(Math.max(1, ...bins));
    ctx.clearRect(0, 0, 256, 60);
    ctx.fillStyle = colors[i];
    bins.forEach((v, j) => {
      if (v) ctx.fillRect(2 * j, 60, 2, -Math.max(2, (60 * Math.log1p(v)) / max));
    });
    ctx.fillStyle = '#ffffff99';
    ctx.fillRect(2 * binIndex, 0, 2, 60);
    canvas.nextElementSibling.textContent = bins[binIndex].toLocaleString();
    counts.push('IRGBA'[i] + ' ' + bins[binIndex]);
  });
  $('plots').setAttribute('aria-valuetext', range + ' ' + counts.join(', '));
}
$('plots').onpointermove = (e) => {
  const rect = plots[0].getBoundingClientRect();
  const bin = Math.min(127, Math.max(0, Math.floor(((e.clientX - rect.left) * 128) / rect.width)));
  if (binIndex !== bin) {
    binIndex = bin;
    drawHistogram();
  }
};
$('plots').onkeydown = (e) => {
  const next = {
    ArrowLeft: binIndex - 1,
    ArrowRight: binIndex + 1,
    ArrowDown: binIndex - 1,
    ArrowUp: binIndex + 1,
    Home: 0,
    End: 127,
  }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  binIndex = Math.max(0, Math.min(127, next));
  drawHistogram();
};
function sampleMax(meta) {
  return meta.u16 ? 65535 : meta.float ? 1 : 255;
}
function response({ data }) {
  if (data.histogram) {
    if (data.id === histogramId) {
      rows = data.histogram;
      drawScope();
    }
    return;
  }
  if (data.error || data.total >= 150) {
    const f = data.frames?.[0];
    api.postMessage({
      action: 'diagnostic',
      ms: data.total,
      decode: data.ms,
      w: f?.w,
      h: f?.h,
      format: f?.meta.format,
      issue: data.error
        ? 'decoder ' +
          (['truncated', 'unsupported', 'invalid', 'exceeds'].find((k) =>
            data.error.toLowerCase().includes(k),
          ) || 'failure')
        : undefined,
    });
  }
  if (data.samples) {
    if (pin && String(pin) !== String(data.point)) return;
    $('coords').textContent = (pin ? 'Pinned ' : '') + '(' + data.point.join(', ') + ')';
    const samples = $('sample');
    samples.replaceChildren();
    data.samples.forEach((v, i) => {
      const sample = document.createElement('div');
      sample.className = 'reading';
      samples.append(sample);
      const head = document.createElement('div');
      head.className = 'sampleHead';
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.title = 'Sampled RGB before exposure';
      if (v)
        chip.style.background =
          'rgb(' +
          v
            .slice(0, 3)
            .map((n) => n * (255 / sampleMax(frames[i].meta)))
            .join(',') +
          ')';
      head.append(chip);
      if (data.samples.length > 1) head.append(filename(i), ' · ');
      sample.append(head);
      const rows = data.normalized[i];
      if (rows.length) {
        const channels = rows.map((row) => row.key).join('');
        head.append(channels + (rows[0].decoded ? ' decoded' : ' source'));
        const table = document.createElement('table');
        table.className = 'components';
        const headings = table.createTHead().insertRow();
        for (const title of ['Ch', 'Int', 'Hex', 'Norm']) {
          const th = document.createElement('th');
          th.scope = 'col';
          th.textContent = title + ' ';
          headings.append(th);
        }
        const body = table.createTBody();
        for (const { key, bits, integer, value } of rows) {
          const hex = (integer < 0 ? integer + 2 ** bits : integer)
            .toString(16)
            .toUpperCase()
            .padStart(Math.ceil(bits / 4), '0');
          const row = body.insertRow();
          const channel = document.createElement('th');
          channel.scope = 'row';
          channel.dataset.channel = key;
          channel.textContent = key + ' ';
          row.append(channel);
          row.insertCell().textContent = integer + ' ';
          row.insertCell().textContent = '0x' + hex + ' ';
          row.insertCell().textContent = value.toFixed(bits > 16 ? 10 : 6);
        }
        sample.append(table);
      } else {
        head.append(v ? 'RGBA' : 'Outside image');
        if (v) sample.append(v.map((n) => Number(n.toPrecision(9))).join('  '));
      }
      const values = data.native?.[i];
      if (values && values.length !== rows.length)
        sample.append('\n' + frames[i].meta.labels + ' source\n' + values.join('  '));
    });
    const delta = $('delta');
    delta.replaceChildren();
    if (data.samples.length === 2 && data.samples.every(Boolean)) {
      const [a, b] = data.samples;
      delta.append(
        'Difference (RGBA)  ',
        a
          .map((v, i) =>
            Number((b[i] / sampleMax(frames[1].meta) - v / sampleMax(frames[0].meta)).toPrecision(6)),
          )
          .join('  '),
      );
    }
    return;
  }
  busy = false;
  if (data.error) {
    if (pending) {
      pending = false;
      update();
      return;
    }
    status(data.error, true);
    return;
  }
  const firstRender = !frames.length;
  frames = data.frames;
  if (firstRender) {
    $('preview')?.remove();
    buildTabs();
    selectTab(0);
  } else controls();
  $('stats').textContent = data.stats || '';
  frames.forEach((frame, i) => {
    const { w, h, pixels, bands } = frame;
    const c = canvases[i];
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const ctx = c.getContext('2d');
    let y = 0;
    frame.recycle = bands || [pixels];
    for (const part of frame.recycle) {
      const rows = part.length / (4 * w);
      ctx.putImageData(new ImageData(part, w, rows), 0, y);
      y += rows;
    }
    delete frame.bands;
    delete frame.pixels;
  });
  if (frames.length === 1) {
    canvases[1].width = 0;
    canvases[1].height = 0;
  }
  layout();
  if (data.initialSample) response({ data: data.initialSample });
  else inspect(pin || hover || (frames.length === 2 ? [0, 0] : null));
  status('');
  if (pending) {
    pending = false;
    update();
  }
}
async function start() {
  // VS Code's local-resource service worker intercepts document fetches.
  // A blob worker cannot reliably request webview resources itself.
  // Validate a tiny i8x16.splat before downloading the larger decoder.
  const simd = WebAssembly.validate(
    new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 9, 1, 7, 0, 65, 0, 253, 15, 26, 11,
    ]),
  );
  const [res, wasm] = await Promise.all([
    fetch(root + '/decoder.js'),
    fetch(root + (simd ? '/texture-simd.wasm' : '/texture.wasm')),
  ]);
  if (!wasm.ok) throw Error('Cannot load texture decoder');
  decoder = await wasm.arrayBuffer();
  if (!res.ok) throw Error('Cannot load texture worker');
  const blob = URL.createObjectURL(new Blob([await res.text()], { type: 'text/javascript' }));
  // Keep the displayed worker interactive until a replacement has produced
  // its first complete frame. A newer request supersedes only the pending one.
  let loading, streamId;
  window.addEventListener('message', ({ data }) => {
    if (data.chunk) {
      if (loading && data.streamId === streamId) loading.postMessage(data, [data.chunk]);
      return;
    }
    if (!data.error && !data.files) return;
    streamId = data.streamId;
    loading?.terminate();
    loading = null;
    if (data.error) {
      $('single').hidden = false;
      status(data.error, true);
      return;
    }
    const next = new Worker(blob);
    loading = next;
    const nextPaths = data.files.map((file) => file.path);
    const files = data.files.map(({ path, ...file }) => file);
    const defaults = perImage[0]?.display ?? currentDisplay();
    const nextImages = files.map(() => ({ view: '', selection: [0, 0, 0, 0], display: { ...defaults } }));
    const git = data.git;
    function fail(message) {
      if (next !== loading) return;
      next.terminate();
      loading = null;
      if (files.length === 2) $('single').hidden = false;
      status(message, true);
      api.postMessage({ action: 'diagnostic', issue: 'decoder failure' });
    }
    next.onerror = (e) => fail(e.message || 'Decoder failed. Try Reload.');
    next.onmessage = (event) => {
      if (next !== loading) return;
      if (event.data.error) return fail(event.data.error);
      // Commit the controls and canvases in one browser task, without an
      // intermediate paint of blank canvases or an empty filename strip.
      worker?.terminate();
      worker = next;
      loading = null;
      busy = pending = false;
      next.onmessage = (e) => {
        if (worker === next) response(e);
      };
      next.onerror = (e) => {
        if (worker !== next) return;
        busy = false;
        status(e.message || 'Decoder failed. Try Reload.', true);
        api.postMessage({ action: 'diagnostic', issue: 'worker failure' });
      };
      if (paths[0] !== nextPaths[0]) fit = true;
      paths = nextPaths;
      perImage = nextImages;
      frames = [];
      active = 0;
      flipped = false;
      pin = hover = drag = null;
      $('sample').replaceChildren();
      $('delta').replaceChildren();
      $('coords').textContent = 'Click to pin';
      $('history').hidden = !git;
      $('single').hidden = files.length < 2;
      response(event);
    };
    if (!frames.length) status('Decoding…');
    next.postMessage(renderRequest(nextImages, files), files.map((f) => f.buffer).filter(Boolean));
  });
  api.postMessage({ action: 'ready' });
}
start().catch((e) => status(e.message, true));
