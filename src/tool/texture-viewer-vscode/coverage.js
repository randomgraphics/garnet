const enums = require('./formats.json');
const { catalog } = require('./formats');
const fs = require('node:fs');
function describe(api, name) {
  const f = catalog[api + ' · ' + name];
  if (!f) {
    if (name.includes('OPAQUE')) return 'Device-specific opaque resource';
    if (/^(VERTEXDATA|INDEX16|INDEX32|BINARYBUFFER)$/.test(name)) return 'Non-image buffer';
    if (api === 'GL' && !name.includes('PVRTC'))
      return 'Generic compression request. Specify the actual codec.';
    return 'Unsupported';
  }
  if (f.assumed) return 'Assumed transfer layout · ' + f.bytes + ' bytes';
  if (/^(A8P8|P8|AI44|IA44)$/.test(name)) return 'Index and alpha only · no palette lookup';
  if (f.video) return f.bits + '-bit ' + f.video + ' · BT.601 full-range preview';
  if (f.integerBlock) return f.bytes + ' bytes per block · unsigned words by default';
  if (f.x > 1) return f.bytes + ' bytes per ' + f.x + '×' + f.y + (f.z > 1 ? '×' + f.z : '') + ' block';
  return (
    f.bytes * 8 +
    ' bits' +
    (name.endsWith('TYPELESS') && !name.includes('_FLOAT_') && !name.includes('_UNORM_')
      ? ' · integer view'
      : '')
  );
}
let report = '# Garnet texture format coverage\n\n';
report +=
  'Generated from Windows SDK 10.0.28000.0, Vulkan SDK 1.4.357.0, Khronos gl.xml internal-format groups and objc2-metal 0.3.2. DXGI covers D3D10 through D3D12. API aliases count separately.\n\n';
report +=
  'These are selectable raw views. Headers, row pitch, tiling, palettes and container compression can limit automatic opening. Raw input must be tightly packed, linear and little-endian. A mapped name has a bounded decode test. It does not imply conformance testing on every GPU.\n\n';
report += '| API | Mapped names | Listed names |\n| --- | ---: | ---: |\n';
for (const [api, items] of Object.entries(enums)) {
  const names = Object.keys(items);
  report +=
    '| ' + api + ' | ' + names.filter((n) => catalog[api + ' · ' + n]).length + ' | ' + names.length + ' |\n';
}
for (const [api, items] of Object.entries(enums)) {
  report += '\n## ' + api + '\n\n| Name | ID | Storage or limitation |\n| --- | ---: | --- |\n';
  for (const [name, id] of Object.entries(items))
    report += '| ' + name + ' | ' + id + ' | ' + describe(api, name) + ' |\n';
}
fs.writeFileSync('formats.md', report.replaceAll('\n', process.platform === 'win32' ? '\r\n' : '\n'));
