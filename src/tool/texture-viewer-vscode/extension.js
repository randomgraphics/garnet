const vscode = require('vscode');
const { workspace, window, Uri } = vscode;
const limit = 256 * 1024 * 1024;

async function activate(context, git) {
  const root = Uri.joinPath(context.extensionUri, 'media');
  const pick = async (title) =>
    (await window.showOpenDialog({ title, canSelectMany: false, canSelectFolders: false }))?.[0];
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
      if (bytes.length <= 1024 && available(uri)) bytes = await git.resolvePointer(uri.fsPath, bytes, ask);
    }
    if (bytes.byteLength > limit) throw Error('File exceeds 256 MiB.');
    return {
      name: (ref ? ref + ' · ' : '') + uri.path.split('/').pop(),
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
          {},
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
      const format = await window.showQuickPick(names, { title: 'Raw storage format', matchOnDetail: true });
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
        {},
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
      window.registerCustomEditorProvider(type, provider, { supportsMultipleEditorsPerDocument: true }),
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
      try {
        const pair =
          typeof other === 'string'
            ? [read(uri, other), read(uri)]
            : other
              ? [read(uri), read(other)]
              : [read(uri)];
        const files = await Promise.all(pair);
        if (raw) files.at(typeof other === 'string' ? 1 : 0).raw = raw;
        if (!disposed && ticket === revision) await view.postMessage({ files, git: !!available(uri) });
      } catch (e) {
        if (!disposed && ticket === revision) await view.postMessage({ error: e.message });
      }
    }
    function watch(file) {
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
        if (m?.action === 'dock') await context.globalState.update('bottom', m.bottom === true);
      }),
    );
    const html = new TextDecoder().decode(await workspace.fs.readFile(Uri.joinPath(root, 'index.html')));
    const url = view.asWebviewUri(root).toString();
    view.html = html
      .replaceAll('@root', () => url)
      .replaceAll('@source', () => view.cspSource)
      .replace('@dock', context.globalState.get('bottom') ? 'bottom' : 'side');
  }
}
module.exports = { activate };
