const fs = require('node:fs/promises');
const path = require('node:path');
const env = require('../config/env');

async function append(file, line) {
  try {
    await fs.mkdir(env.logDir, { recursive: true });
    await fs.appendFile(path.join(env.logDir, file), `${line}\n`);
  } catch (err) {
    console.error('Could not write the log file:', err.message);
  }
}

function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const line = `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ` +
      `${Date.now() - start}ms user=${req.user?.id ?? '-'}`;
    console.log(line);
    append('requests.log', line);
  });
  next();
}

// Client errors get one line; server errors also get the stack trace
function logError(err, req, status) {
  const detail = status >= 500 ? err.stack : err.message;
  return append('error.log', `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${status} ${detail}`);
}

module.exports = { requestLogger, logError };
