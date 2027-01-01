// ----------------------------------------------------------------------
// FILE : src/models/Counter.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : Running number store (jobCard, invoice), because MongoDB has no auto-increment.
// USED BY : invoices controller (invoice number), jobCards controller (job card code)
// ----------------------------------------------------------------------

// Gives invoices a running number (MongoDB has no auto-increment)
const { Schema, model } = require('mongoose');

module.exports = model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));
