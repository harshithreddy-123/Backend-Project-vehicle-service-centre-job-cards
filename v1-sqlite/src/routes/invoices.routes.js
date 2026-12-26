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
