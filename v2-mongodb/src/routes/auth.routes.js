// ----------------------------------------------------------------------
// FILE : src/routes/auth.routes.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : URL rules for /api/auth: /register and /login are public; /me needs a token; /staff needs the manager role.
// USED BY : routes/index.js (path /api/auth)
// CALLS   : controllers/auth.controller.js, middleware/auth.js, middleware/validate.js
// ----------------------------------------------------------------------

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
