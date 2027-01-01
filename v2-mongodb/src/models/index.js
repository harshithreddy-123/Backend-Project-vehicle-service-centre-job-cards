// ----------------------------------------------------------------------
// FILE : src/models/index.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Loads all 7 Mongoose models in one place, so each controller can write require("../models").
// USED BY : db/database.js, controllers, services/access.js
// ----------------------------------------------------------------------

module.exports = {
  User: require('./User'),
  Customer: require('./Customer'),
  Vehicle: require('./Vehicle'),
  JobCard: require('./JobCard'),
  Part: require('./Part'),
  Invoice: require('./Invoice'),
  Counter: require('./Counter'),
};
