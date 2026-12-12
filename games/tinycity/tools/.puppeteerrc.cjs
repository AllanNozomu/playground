// Keep puppeteer's Chrome inside tools/ (ignored by git), not in the home folder.
const { join } = require('path');
module.exports = { cacheDirectory: join(__dirname, '.cache') };
