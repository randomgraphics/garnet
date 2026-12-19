const vscode = require('vscode');
const { workspace, window, Uri } = vscode;
const limit = 256 * 1024 * 1024;

async function activate(context, git, diagnostics, random = globalThis.crypto, disk) {
  const root = Uri.joinPath(context.extensionUri, 'media');
  const pick = async (title) =>
    (await window.showOpenDialog({ title, canSelectMany: false, canSelectFolders: false }))?.[0];
  const config = () => workspace.getConfiguration('garnetTexture');
  const scopes = {
    histScale: ['linear', 'ev'],
    scopeAxis: ['x', 'y'],
    scopeMode: ['hist', 'wave', 'parade', 'overlay'],
    scopeChannel: ['i', 'r', 'g', 'b', 'a'],
  };
  const keys = ['defaultViewer', 'defaultDiff'];
  const editors = context.extension.packageJSON.contributes.customEditors;
  const extensionOf = (uri) => uri.path.split('.').pop().toLowerCase();
  const editorFor = (uri) =>
    editors.find((e) => e.selector.some((s) => s.filenamePattern === '*.' + extensionOf(uri)))?.viewType;
  const output = window.createOutputChannel('Garnet Texture Viewer');
  context.subscriptions.push(output);
  function record(stage, ms, details = {}) {
    const entry = { stage, ms: Math.round(ms), version: context.extension.packageJSON.version, ...details };
    if (diagnostics) diagnostics.log(entry);
    else output.appendLine(JSON.stringify(entry));
  }
  function issue(message) {
    return (
      [
        'truncated',
        'unsupported',
        'exceeds',
        'missing',
        'invalid',
        'sha-256',
        'permission',
        'not found',
        'timeout',
        'lfs',
        'wasm',
      ].find((word) => String(message).toLowerCase().includes(word)) || 'failure'
    );
  }
  const showLog = async () => {
    if (!diagnostics) return output.show();
    await diagnostics.log({ stage: 'diagnostics', version: context.extension.packageJSON.version });
    await vscode.commands.executeCommand('vscode.open', Uri.file(diagnostics.file));
  };
  const register = (id, cb) =>
    context.subscriptions.push(vscode.commands.registerCommand('garnet.' + id, cb));
  register('log', showLog);
  register('overview', async () => {
    const shots = Uri.joinPath(context.extensionUri, 'screenshots');
    const panel = window.createWebviewPanel(
      'garnet.overview',
      'Garnet Texture Viewer',
      vscode.ViewColumn.Active,
      { enableScripts: true, localResourceRoots: [root, shots] },
    );
    const view = panel.webview;
    const send = () => view.postMessage(Object.fromEntries(keys.map((k) => [k, config().get(k)])));
    const change = workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('garnetTexture')) send();
    });
    panel.onDidDispose(() => change.dispose());
    view.onDidReceiveMessage(async ({ action, value }) => {
      if (action === 'ready') return send();
      if (keys.includes(action) && typeof value === 'boolean')
        return config().update(action, value, vscode.ConfigurationTarget.Global);
      if (action === 'log') return showLog();
      if (action === 'coverage')
        return vscode.commands.executeCommand(
          'vscode.open',
          Uri.joinPath(context.extensionUri, 'formats.md'),
        );
      if (action === 'compare' || action === 'raw') return vscode.commands.executeCommand('garnet.' + action);
      if (action === 'open') {
        const file = await pick('Open image');
        if (file)
          await vscode.commands.executeCommand('vscode.openWith', file, editorFor(file) || 'garnet.image');
      }
    });
    view.html = (await html(view, 'overview.html')).replaceAll('@shots', () =>
      view.asWebviewUri(shots).toString(),
    );
  });
  const templates = new Map();
  function template(file) {
    if (!templates.has(file))
      templates.set(
        file,
        workspace.fs
          .readFile(Uri.joinPath(root, file))
          .then((bytes) => new TextDecoder().decode(bytes))
          .catch((error) => {
            templates.delete(file);
            throw error;
          }),
      );
    return templates.get(file);
  }
  async function html(view, file) {
    let text = await template(file);
    for (const [name, values] of Object.entries(scopes)) {
      const value = context.globalState.get(name);
      text = text.replace('@' + name, values.includes(value) ? value : values[0]);
    }
    return text
      .replaceAll('@root', () => view.asWebviewUri(root).toString())
      .replaceAll('@source', () => view.cspSource)
      .replace('@histogram', context.globalState.get('histogram') === true ? 'on' : 'off')
      .replace('@grid', context.globalState.get('grid') === false ? 'off' : 'on')
      .replace('@dock', context.globalState.get('bottom') === false ? 'side' : 'bottom');
  }

  // Keep only the associations we own. Restore prior values on opt-out, and
  // preserve entries the user changed by hand while the setting was enabled.
  async function syncDefaults() {
    const workbench = workspace.getConfiguration('workbench');
    const map = { ...workbench.inspect('editorAssociations')?.globalValue };
    const previous = context.globalState.get('priorEditors');
    if (config().get('defaultViewer')) {
      if (previous) return;
      const backup = {};
      for (const e of editors)
        for (const { filenamePattern: k } of e.selector) {
          backup[k] = { before: map[k] ?? null, ours: e.viewType };
          map[k] = e.viewType;
        }
      await context.globalState.update('priorEditors', backup);
      try {
        await workbench.update('editorAssociations', map, vscode.ConfigurationTarget.Global);
      } catch (error) {
        await context.globalState.update('priorEditors', undefined);
        throw error;
      }
    } else if (previous) {
      for (const [k, v] of Object.entries(previous))
        if (map[k] === v.ours) {
          if (v.before === null) delete map[k];
          else map[k] = v.before;
        }
      await workbench.update('editorAssociations', map, vscode.ConfigurationTarget.Global);
      await context.globalState.update('priorEditors', undefined);
    }
  }
  let changes = Promise.resolve();
  const schedule = () =>
    (changes = changes
      .then(syncDefaults)
      .catch(() => window.showErrorMessage('Could not update image editor associations.')));
  context.subscriptions.push(
    workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('garnetTexture.defaultViewer')) return schedule();
    }),
  );
  await schedule();

  // Custom-editor diff providers are proposed API. Use stable tab events so
  // Marketplace builds can handle an image diff without private VS Code APIs.
  const diffPanels = new Map();
  async function redirect(tab) {
    const input = tab.input;
    if (
      !config().get('defaultDiff') ||
      !tab.isActive ||
      !(input instanceof vscode.TabInputTextDiff) ||
      !editorFor(input.original) ||
      !editorFor(input.modified)
    )
      return;
    const key = JSON.stringify([input.original.toString(), input.modified.toString()]);
    let panel = diffPanels.get(key);
    if (panel) panel.reveal(tab.group.viewColumn);
    else {
      panel = window.createWebviewPanel(
        'garnet.diff',
        'Compare · ' + input.modified.path.split('/').pop(),
        tab.group.viewColumn,
        { retainContextWhenHidden: true },
      );
      diffPanels.set(key, panel);
      panel.onDidDispose(() => diffPanels.delete(key));
      try {
        await createView(panel, input.original, input.modified);
      } catch (error) {
        panel.dispose();
        record('diff', 0, { issue: issue(error) });
        return;
      }
    }
    if (!tab.isDirty && !tab.isPinned) await window.tabGroups.close(tab, true);
  }
  context.subscriptions.push(
    window.tabGroups.onDidChangeTabs((e) => {
      for (const tab of [...e.opened, ...e.changed])
        void redirect(tab).catch((error) => record('diff', 0, { issue: issue(error) }));
    }),
  );

  const pickRevision = () =>
    window.showInputBox({
      title: 'Compare working file with Git revision',
      prompt: 'Branch, tag, commit or relative ref',
      value: 'HEAD',
      ignoreFocusOut: true,
    });
  const ask = async (oid, size) =>
    (await window.showWarningMessage(
      'Download missing LFS object ' +
        oid.slice(0, 12) +
        ' (' +
        size.toLocaleString() +
        ' bytes) from the configured remote?',
      { modal: true },
      'Download',
    )) === 'Download';
  function available(uri) {
    return git && workspace.isTrusted && uri.scheme === 'file';
  }
  async function read(uri, ref, size) {
    let bytes;
    if (ref) {
      if (!available(uri))
        throw Error('Git history requires a trusted desktop or remote filesystem workspace.');
      bytes = await git.history(uri.fsPath, ref, ask);
    } else {
      if ((size ?? (await workspace.fs.stat(uri)).size) > limit) throw Error('File exceeds 256 MiB.');
      bytes = await workspace.fs.readFile(uri);
      if (bytes.length <= 1024 && git && workspace.isTrusted && ['file', 'git'].includes(uri.scheme))
        bytes = await git.resolvePointer(uri.fsPath, bytes, ask);
    }
    if (bytes.byteLength > limit) throw Error('File exceeds 256 MiB.');
    return {
      name: (ref ? ref + ' · ' : '') + uri.path.split('/').pop(),
      path: uri.scheme === 'file' ? uri.fsPath : uri.path,
      // VS Code serializes ArrayBuffers directly. Only reuse exact file allocations,
      // never unrelated bytes in pooled buffers or shared mutable storage.
      buffer:
        bytes.buffer instanceof ArrayBuffer &&
        !bytes.buffer.resizable &&
        bytes.byteLength === bytes.buffer.byteLength
          ? bytes.buffer
          : new Uint8Array(bytes).buffer,
    };
  }
  for (const name of ['compare', 'history']) {
    context.subscriptions.push(
      vscode.commands.registerCommand('garnet.' + name, async (uri, selected) => {
        uri ??= await pick('Choose first image');
        if (!uri) return;
        const other =
          name === 'history'
            ? await pickRevision()
            : selected?.find((f) => f.toString() !== uri.toString()) || (await pick('Choose second image'));
        if (!other) return;
        const panel = window.createWebviewPanel(
          'garnet.diff',
          'Compare · ' + uri.path.split('/').pop(),
          vscode.ViewColumn.Active,
          { retainContextWhenHidden: true },
        );
        await createView(panel, uri, other);
      }),
    );
  }
  context.subscriptions.push(
    vscode.commands.registerCommand('garnet.raw', async (uri) => {
      uri ??= await pick('Choose raw pixel data');
      if (!uri) return;
      const names = JSON.parse(
        new TextDecoder().decode(await workspace.fs.readFile(Uri.joinPath(root, 'views.json'))),
      );
      const format = await window.showQuickPick(names, { title: 'Raw storage format' });
      if (!format) return;
      const spec = await window.showInputBox({
        title: 'Width × height, optional byte offset',
        value: '512x512',
        validateInput: (v) =>
          /^[1-9]\d*x[1-9]\d*(?:,\s*\d+)?$/i.test(v) ? null : 'Use 512x512 or 512x512,128',
      });
      if (!spec) return;
      const [w, h, start = 0] = spec.split(/[x,]/i).map(Number);
      const panel = window.createWebviewPanel(
        'garnet.raw',
        'Raw · ' + uri.path.split('/').pop(),
        vscode.ViewColumn.Active,
        { retainContextWhenHidden: true },
      );
      await createView(panel, uri, null, { w, h, start, format });
    }),
  );
  // Explorer creates a new webview for every file. Give its first HTML paint
  // a browser-decodable image without waiting for the full texture worker.
  async function preview(uri) {
    const mime = new Map([
      ['bmp', 'bmp'],
      ['png', 'png'],
      ['jpg', 'jpeg'],
      ['jpeg', 'jpeg'],
      ['webp', 'webp'],
      ['gif', 'gif'],
      ['avif', 'avif'],
    ]).get(extensionOf(uri));
    if (!mime || uri.scheme !== 'file') return '';
    try {
      const cap = 256 * 1024;
      if ((await workspace.fs.stat(uri)).size > cap) return '';
      const bytes = await workspace.fs.readFile(uri);
      if (
        bytes.length > cap ||
        new TextDecoder().decode(bytes.subarray(0, 43)).startsWith('version https://git-lfs.github.com')
      )
        return '';
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return 'data:image/' + mime + ';base64,' + btoa(binary);
    } catch {
      return '';
    }
  }
  const provider = {
    openCustomDocument(uri) {
      // Read the bundled resources in parallel with the first small preview.
      void template('index.html').catch(() => {});
      void template('viewer.css').catch(() => {});
      const initial = preview(uri);
      return { uri, initial, dispose() {} };
    },
    resolveCustomEditor(doc, panel) {
      const initial = doc.initial;
      doc.initial = undefined;
      return createView(panel, doc.uri, null, null, initial);
    },
  };
  for (const type of ['garnet.texture', 'garnet.image']) {
    context.subscriptions.push(
      window.registerCustomEditorProvider(type, provider, {
        supportsMultipleEditorsPerDocument: true,
        webviewOptions: { retainContextWhenHidden: true },
      }),
    );
  }

  async function createView(panel, uri, other, raw, initial) {
    const view = panel.webview;
    view.options = { enableScripts: true, localResourceRoots: [root] };
    const disposables = [];
    let timer,
      revision = 0,
      disposed = false;
    panel.onDidDispose(() => {
      disposed = true;
      clearTimeout(timer);
      for (const d of disposables) d.dispose();
    });
    // Keep IPC allocations bounded and let the worker decode while the file
    // arrives. Other providers and small files (including LFS pointers) keep
    // their normal workspace.fs path and never need webview filesystem access.
    async function streamPng(ticket, size) {
      if (size > limit) throw Error('File exceeds 256 MiB.');
      const handle = await disk.open(uri.fsPath, 'r');
      const current = () => !disposed && ticket === revision;
      try {
        const initial = await handle.stat();
        if (!initial.isFile() || initial.size !== size) throw Error('File changed before reading.');
        const file = { name: uri.path.split('/').pop(), path: uri.fsPath, streamSize: size };
        const header = { files: [file], git: !!available(uri), streamId: ticket };
        if (!current() || (await view.postMessage(header)) === false) return;
        for (let offset = 0; current() && offset < size;) {
          const length = Math.min(size - offset, 4 * 1024 * 1024);
          const chunk = new ArrayBuffer(length);
          const bytes = new Uint8Array(chunk);
          for (let used = 0; used < bytes.length;) {
            const { bytesRead } = await handle.read(bytes, used, bytes.length - used, offset + used);
            if (!current()) return;
            if (!bytesRead) throw Error('Truncated PNG file.');
            used += bytesRead;
          }
          if (offset + bytes.length === size) {
            // A save can replace the path while our handle still reads the old inode.
            const final = await disk.stat(uri.fsPath);
            if (['dev', 'ino', 'size', 'mtimeMs'].some((key) => final[key] !== initial[key]))
              throw Error('File changed while reading.');
          }
          if (!current() || (await view.postMessage({ streamId: ticket, offset, chunk })) === false) return;
          offset += length;
        }
      } finally {
        await handle.close();
      }
    }
    async function reload() {
      const ticket = ++revision;
      const start = Date.now();
      let streamId, size;
      try {
        if (disk && !other && !raw && uri.scheme === 'file' && extensionOf(uri) === 'png') {
          size = (await workspace.fs.stat(uri)).size;
          if (disposed || ticket !== revision) return;
          if (size >= 32 * 1024 * 1024) {
            streamId = ticket;
            await streamPng(ticket, size);
            const ms = Date.now() - start;
            if (ms >= 150 && !disposed && ticket === revision) record('stream', ms, { bytes: size });
            return;
          }
        }
        const pair =
          typeof other === 'string'
            ? [read(uri, other), read(uri)]
            : other
              ? [read(uri), read(other)]
              : [read(uri, undefined, size)];
        const files = await Promise.all(pair);
        // A provider can cache the same buffer for both sides. Worker transfer
        // lists require distinct ArrayBuffers even for identical inputs.
        if (files[0].buffer === files[1]?.buffer) files[1].buffer = files[0].buffer.slice(0);
        const ms = Date.now() - start;
        if (ms >= 150) record('read', ms, { bytes: files.reduce((n, f) => n + f.buffer.byteLength, 0) });
        if (raw) files.at(typeof other === 'string' ? 1 : 0).raw = raw;
        if (!disposed && ticket === revision) await view.postMessage({ files, git: !!available(uri) });
      } catch (e) {
        record('read', Date.now() - start, { issue: issue(e.message) });
        if (!disposed && ticket === revision) await view.postMessage({ error: e.message, streamId });
      }
    }
    function watch(file) {
      if (file.scheme === 'git') return [];
      const watcher = workspace.createFileSystemWatcher(
        new vscode.RelativePattern(Uri.joinPath(file, '..'), '*'),
      );
      const change = (f) => {
        if (f.toString() === file.toString()) {
          clearTimeout(timer);
          timer = setTimeout(reload, 180);
        }
      };
      return [watcher, watcher.onDidChange(change), watcher.onDidCreate(change), watcher.onDidDelete(change)];
    }
    disposables.push(...watch(uri));
    let secondary = [];
    function watchOther() {
      secondary.forEach((d) => d.dispose());
      secondary = other && typeof other !== 'string' ? watch(other) : [];
    }
    watchOther();
    disposables.push({ dispose: () => secondary.forEach((d) => d.dispose()) });
    disposables.push(
      view.onDidReceiveMessage(async (m) => {
        if (m?.action === 'overview') return vscode.commands.executeCommand('garnet.overview');
        if (m?.action === 'diagnostic') {
          if (m.issue || m.ms >= 150)
            record('render', +m.ms || 0, {
              issue: m.issue ? issue(m.issue) : undefined,
              width: +m.w,
              height: +m.h,
              decodeMs: Math.round(+m.decode || 0),
              format: /^[A-Za-z0-9_ ·-]{1,90}$/.test(m.format || '') ? m.format : undefined,
            });
          return;
        }
        if (m?.action === 'ready' || m?.action === 'reload') await reload();
        if (['compare', 'history', 'single'].includes(m?.action)) {
          const choice =
            m.action === 'compare'
              ? await pick('Choose image to compare')
              : m.action === 'history'
                ? await pickRevision()
                : null;
          if (disposed || (!choice && m.action !== 'single')) return;
          other = choice;
          watchOther();
          await reload();
        }
        if (m?.action === 'grid' || m?.action === 'histogram')
          await context.globalState.update(m.action, m.enabled === true);
        if (Object.hasOwn(scopes, m?.action) && scopes[m.action].includes(m.value))
          await context.globalState.update(m.action, m.value);
        if (m?.action === 'dock') await context.globalState.update('bottom', m.bottom === true);
      }),
    );
    const [page, css, src] = await Promise.all([html(view, 'index.html'), template('viewer.css'), initial]);
    // Only bundled CSS is inlined. The source is a bounded base64 raster, never a path or markup.
    const nonce = Array.from(random.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
    view.html = page
      .replace('style-src ' + view.cspSource, () => 'style-src ' + view.cspSource + " 'nonce-" + nonce + "'")
      .replace(/<link rel="stylesheet"[^>]+>/, () => '<style nonce="' + nonce + '">' + css + '</style>')
      .replace('<!--preview-->', () => (src ? '<img id="preview" alt="" src="' + src + '">' : ''));
  }
}
module.exports = { activate };
