const QRCode = require('/opt/node24/lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode');
const QRErrorCorrectLevel = require('/opt/node24/lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel');
const url = process.argv[2];
const q = new QRCode(-1, QRErrorCorrectLevel.M); q.addData(url); q.make();
const n = q.getModuleCount(), m = 4; let p = '';
for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c + m} ${r + m}h1v1h-1z`;
process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" width="220" height="220"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#000"/></svg>`);
