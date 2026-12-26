const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const schema = require('../validators/vehicles.schema');
const vehicles = require('../controllers/vehicles.controller');

router.use(authenticate);

router.route('/')
  .get(authorize('manager', 'customer'), vehicles.list)
  .post(authorize('manager', 'customer'), validate({ body: schema.create }), vehicles.create);

router.route('/:id')
  .get(authorize('manager', 'customer'), validate({ params: idParam }), vehicles.get)
  .put(authorize('manager'), validate({ params: idParam, body: schema.update }), vehicles.update)
  .delete(authorize('manager'), validate({ params: idParam }), vehicles.remove);

module.exports = router;
