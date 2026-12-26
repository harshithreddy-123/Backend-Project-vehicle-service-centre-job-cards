const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/customers', require('./customers.routes'));
router.use('/vehicles', require('./vehicles.routes'));
router.use('/job-cards', require('./jobCards.routes'));
router.use('/parts', require('./parts.routes'));
router.use('/invoices', require('./invoices.routes'));

module.exports = router;
