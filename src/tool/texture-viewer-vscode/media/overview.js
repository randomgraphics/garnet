const api = acquireVsCodeApi();
for (const b of document.querySelectorAll('button')) b.onclick = () => api.postMessage({ action: b.id });
for (const c of document.querySelectorAll('input'))
  c.onchange = () => api.postMessage({ action: c.id, value: c.checked });
window.onmessage = ({ data }) => {
  for (const c of document.querySelectorAll('input')) c.checked = !!data[c.id];
};
api.postMessage({ action: 'ready' });
