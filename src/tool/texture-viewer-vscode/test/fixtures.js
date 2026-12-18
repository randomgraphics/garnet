function dds(w, h, depth, layers, mips, fmt, data, cube = false) {
  const b = Buffer.alloc(148);
  b.write('DDS ');
  b.write('DX10', 84);
  for (const [offset, v] of [
    [4, 124],
    [8, 0x2100f | (depth > 1 ? 0x800000 : 0)],
    [12, h],
    [16, w],
    [20, 4 * w],
    [24, depth > 1 ? depth : 0],
    [28, mips],
    [76, 32],
    [80, 4],
    [108, 0x401008],
    [112, cube ? 0xfe00 : depth > 1 ? 0x200000 : 0],
    [128, fmt],
    [132, depth > 1 ? 4 : 3],
    [136, cube ? 4 : 0],
    [140, layers],
  ])
    b.writeUInt32LE(v, offset);
  return Buffer.concat([b, data]);
}
function cube() {
  const chunks = [];
  for (let f = 0; f < 6; f++)
    for (let m = 0; m < 5; m++)
      chunks.push(Buffer.alloc((16 >> m) ** 2 * 4, Buffer.from([f * 48, m * 60, 120, 255])));
  return dds(16, 16, 1, 1, 5, 28, Buffer.concat(chunks), true);
}
module.exports = { dds, cube };
