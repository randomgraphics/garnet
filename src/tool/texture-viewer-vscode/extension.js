const vscode = require('vscode');
const { workspace, window, Uri } = vscode;
const limit = 256 * 1024 * 1024;

async function activate(context, git, diagnostics) {
  const root = Uri.joinPath(context.extensionUri, 'media');
  const pick = async (title) =>
    (await window.showOpenDialog({ title, canSelectMany: false, canSelectFolders: false }))?.[0];
  const config = () => workspace.getConfiguration('garnetTexture');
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
    const panel = window.createWebviewPanel(
      'garnet.overview',
      'Garnet Texture Viewer',
      vscode.ViewColumn.Active,
      { enableScripts: true, localResourceRoots: [root] },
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
    view.html = await html(view, 'overview.html');
  });
  async function html(view, file) {
    const text = new TextDecoder().decode(await workspace.fs.readFile(Uri.joinPath(root, file)));
    return text
      .replaceAll('@root', () => view.asWebviewUri(root).toString())
      .replaceAll('@source', () => view.cspSource)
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
  async function read(uri, ref) {
    let bytes;
    if (ref) {
      if (!available(uri))
        throw Error('Git history requires a trusted desktop or remote filesystem workspace.');
      bytes = await git.history(uri.fsPath, ref, ask);
    } else {
      if ((await workspace.fs.stat(uri)).size > limit) throw Error('File exceeds 256 MiB.');
      bytes = await workspace.fs.readFile(uri);
      if (bytes.length <= 1024 && git && workspace.isTrusted && ['file', 'git'].includes(uri.scheme))
        bytes = await git.resolvePointer(uri.fsPath, bytes, ask);
    }
    if (bytes.byteLength > limit) throw Error('File exceeds 256 MiB.');
    return {
      name: (ref ? ref + ' · ' : '') + uri.path.split('/').pop(),
      path: uri.scheme === 'file' ? uri.fsPath : uri.path,
      buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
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
  const provider = {
    openCustomDocument(uri) {
      return { uri, dispose() {} };
    },
    resolveCustomEditor(doc, panel) {
      return createView(panel, doc.uri);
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

  async function createView(panel, uri, other, raw) {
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
    async function reload() {
      const ticket = ++revision;
      const start = Date.now();
      try {
        const pair =
          typeof other === 'string'
            ? [read(uri, other), read(uri)]
            : other
              ? [read(uri), read(other)]
              : [read(uri)];
        const files = await Promise.all(pair);
        const ms = Date.now() - start;
        if (ms >= 150) record('read', ms, { bytes: files.reduce((n, f) => n + f.buffer.byteLength, 0) });
        if (raw) files.at(typeof other === 'string' ? 1 : 0).raw = raw;
        if (!disposed && ticket === revision) await view.postMessage({ files, git: !!available(uri) });
      } catch (e) {
        record('read', Date.now() - start, { issue: issue(e.message) });
        if (!disposed && ticket === revision) await view.postMessage({ error: e.message });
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
        if (m?.action === 'grid') await context.globalState.update('grid', m.enabled === true);
        if (m?.action === 'dock') await context.globalState.update('bottom', m.bottom === true);
      }),
    );
    view.html = await html(view, 'index.html');
  }
}
module.exports = { activate };
