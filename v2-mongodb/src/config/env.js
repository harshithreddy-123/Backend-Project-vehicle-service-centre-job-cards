const path = require('node:path');

const root = path.resolve(__dirname, '../..');
require('dotenv').config({ path: path.join(root, '.env'), quiet: true });

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
}

const fromRoot = (value, fallback) => path.resolve(root, value || fallback);

module.exports = {
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vehicle_service',
  invoiceDir: fromRoot(process.env.INVOICE_DIR, 'storage/invoices'),
  logDir: fromRoot(process.env.LOG_DIR, 'logs'),
};
