const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const schema = require('../validators/customers.schema');
const customers = require('../controllers/customers.controller');

router.use(authenticate);

router.route('/')
  .get(authorize('manager'), customers.list)
  .post(authorize('manager'), validate({ body: schema.create }), customers.create);

// A customer can reach only their own profile (checked in the controller)
router.route('/:id')
  .get(authorize('manager', 'customer'), validate({ params: idParam }), customers.get)
  .put(authorize('manager', 'customer'), validate({ params: idParam, body: schema.update }), customers.update)
  .delete(authorize('manager'), validate({ params: idParam }), customers.remove);

module.exports = router;
