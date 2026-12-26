const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schema = require('../validators/auth.schema');
const auth = require('../controllers/auth.controller');

router.post('/register', validate({ body: schema.register }), auth.register);
router.post('/login', validate({ body: schema.login }), auth.login);
router.get('/me', authenticate, auth.me);

router.route('/staff')
  .all(authenticate, authorize('manager'))
  .get(auth.listStaff)
  .post(validate({ body: schema.staff }), auth.createStaff);

module.exports = router;
