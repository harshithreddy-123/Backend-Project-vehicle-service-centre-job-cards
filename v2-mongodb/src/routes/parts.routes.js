// ----------------------------------------------------------------------
// FILE : src/routes/parts.routes.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : URL rules for /api/parts: CRUD plus POST /parts/import (multipart file field "file" or raw text/csv body).
// USED BY : routes/index.js (path /api/parts)
// CALLS   : controllers/parts.controller.js, middleware/upload.js, middleware/auth.js, middleware/validate.js
// ----------------------------------------------------------------------

const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const schema = require('../validators/parts.schema');
const parts = require('../controllers/parts.controller');
const upload = require('../middleware/upload');

router.use(authenticate);

// CSV import: multipart/form-data with a "file" field (Postman or the web UI),
// or the raw CSV body with Content-Type: text/csv. The service reads it as a stream.
router.post('/import', authorize('manager'), upload, parts.importCsv);

router.route('/')
  .get(authorize('manager', 'mechanic'), validate({ query: schema.listQuery }), parts.list)
  .post(authorize('manager'), validate({ body: schema.create }), parts.create);

router.route('/:id')
  .get(authorize('manager', 'mechanic'), validate({ params: idParam }), parts.get)
  .put(authorize('manager'), validate({ params: idParam, body: schema.update }), parts.update)
  .delete(authorize('manager'), validate({ params: idParam }), parts.remove);

module.exports = router;
