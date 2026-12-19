const viewer = require('./extension');
exports.activate = (context) =>
  viewer.activate(
    context,
    require('./history'),
    require('./diagnostics').createLog(),
    require('node:crypto').webcrypto,
    require('node:fs/promises'),
  );
