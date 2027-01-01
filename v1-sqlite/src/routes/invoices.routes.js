// ----------------------------------------------------------------------
// FILE : src/routes/invoices.routes.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : URL rules for /api/invoices. Manager and own customer can read and download; manager can create, mark paid and void.
// USED BY : routes/index.js (path /api/invoices)
// CALLS   : controllers/invoices.controller.js, middleware/auth.js, middleware/validate.js
// ----------------------------------------------------------------------

const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const schema = require('../validators/invoices.schema');
const invoices = require('../controllers/invoices.controller');

router.use(authenticate);

router.route('/')
  .get(authorize('manager', 'customer'), invoices.list)
  .post(authorize('manager'), validate({ body: schema.create }), invoices.create);

router.route('/:id')
  .get(authorize('manager', 'customer'), validate({ params: idParam }), invoices.get)
  .put(authorize('manager'), validate({ params: idParam, body: schema.update }), invoices.update)
  .delete(authorize('manager'), validate({ params: idParam }), invoices.remove);

router.get('/:id/download', authorize('manager', 'customer'), validate({ params: idParam }), invoices.download);
router.get('/:id/file', authorize('manager', 'customer'), validate({ params: idParam }), invoices.download); // older name

module.exports = router;
