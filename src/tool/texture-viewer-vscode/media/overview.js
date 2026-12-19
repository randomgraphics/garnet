const api = acquireVsCodeApi();
for (const b of document.querySelectorAll('button[id]')) b.onclick = () => api.postMessage({ action: b.id });
for (const c of document.querySelectorAll('input'))
  c.onchange = () => api.postMessage({ action: c.id, value: c.checked });
const examples = document.querySelectorAll('.examples button');
for (const button of examples) {
  button.onclick = () => {
    for (const item of examples) {
      const active = item === button;
      item.setAttribute('aria-pressed', String(active));
      document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
    }
  };
}
window.onmessage = ({ data }) => {
  for (const c of document.querySelectorAll('input')) c.checked = !!data[c.id];
};
api.postMessage({ action: 'ready' });
