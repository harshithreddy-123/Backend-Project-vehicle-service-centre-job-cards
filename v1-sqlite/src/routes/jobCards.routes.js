// ----------------------------------------------------------------------
// FILE : src/routes/jobCards.routes.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : URL -> login check -> role check -> Joi validate -> controller for /api/job-cards. Also mounts the parts-used lines and the tasks sub-routes.
// USED BY : routes/index.js (path /api/job-cards)
// CALLS   : controllers/jobCards.controller.js, controllers/partLines.controller.js, routes/tasks.routes.js
// ----------------------------------------------------------------------

const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const schema = require('../validators/jobCards.schema');
const jobCards = require('../controllers/jobCards.controller');
const partLines = require('../controllers/partLines.controller');

const EVERYONE = ['manager', 'mechanic', 'customer'];
const STAFF = ['manager', 'mechanic'];

router.use(authenticate);

router.route('/')
  .get(authorize(...EVERYONE), validate({ query: schema.query }), jobCards.list)
  .post(authorize('manager'), validate({ body: schema.create }), jobCards.create);

router.route('/:id')
  .get(authorize(...EVERYONE), validate({ params: idParam }), jobCards.get)
  .put(authorize('manager'), validate({ params: idParam, body: schema.update }), jobCards.update)
  .delete(authorize('manager'), validate({ params: idParam }), jobCards.remove);

router.patch('/:id/status', authorize(...STAFF), validate({ params: idParam, body: schema.status }), jobCards.changeStatus);
router.patch('/:id/assign', authorize('manager'), validate({ params: idParam, body: schema.assign }), jobCards.assign);
router.patch('/:id/close', authorize('manager'), validate({ params: idParam }), jobCards.close);

// Parts used on a job card
router.post('/:id/parts', authorize(...STAFF), validate({ params: idParam, body: schema.partLine }), partLines.add);
router.delete('/:id/parts/:partId', authorize(...STAFF), validate({ params: schema.partParams }), partLines.remove);

router.use('/:id/tasks', require('./tasks.routes'));

module.exports = router;
