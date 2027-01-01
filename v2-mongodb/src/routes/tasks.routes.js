// ----------------------------------------------------------------------
// FILE : src/routes/tasks.routes.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Task URLs, mounted at /api/job-cards/:id/tasks. mergeParams lets it read :id from the job card route.
// USED BY : routes/jobCards.routes.js
// CALLS   : controllers/tasks.controller.js, middleware/auth.js, middleware/validate.js
// ----------------------------------------------------------------------

// Mounted at /job-cards/:id/tasks. authenticate already ran in jobCards.routes.
const router = require('express').Router({ mergeParams: true });
const { authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schema = require('../validators/tasks.schema');
const tasks = require('../controllers/tasks.controller');

const EVERYONE = ['manager', 'mechanic', 'customer'];
const STAFF = ['manager', 'mechanic'];

router.route('/')
  .get(authorize(...EVERYONE), validate({ params: schema.listParams }), tasks.list)
  .post(authorize(...STAFF), validate({ params: schema.listParams, body: schema.create }), tasks.create);

router.route('/:taskId')
  .get(authorize(...EVERYONE), validate({ params: schema.params }), tasks.get)
  .put(authorize(...STAFF), validate({ params: schema.params, body: schema.update }), tasks.update)
  .patch(authorize(...STAFF), validate({ params: schema.params, body: schema.update }), tasks.update) // spec name
  .delete(authorize(...STAFF), validate({ params: schema.params }), tasks.remove);

module.exports = router;
