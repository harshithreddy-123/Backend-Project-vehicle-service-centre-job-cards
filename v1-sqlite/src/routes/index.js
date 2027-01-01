// ----------------------------------------------------------------------
// FILE : src/routes/index.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Joins all route groups under /api. One line per resource: path -> route file. Add new resources here.
// USED BY : app.js
// ----------------------------------------------------------------------

const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/customers', require('./customers.routes'));
router.use('/vehicles', require('./vehicles.routes'));
router.use('/job-cards', require('./jobCards.routes'));
router.use('/parts', require('./parts.routes'));
router.use('/invoices', require('./invoices.routes'));

module.exports = router;
