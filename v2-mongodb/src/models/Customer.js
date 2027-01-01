// ----------------------------------------------------------------------
// FILE : src/models/Customer.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Customer profile: optional link to a login user (empty for walk-ins), name, phone (unique), email, address.
// USED BY : customers controller, auth controller, models/index.js
// ----------------------------------------------------------------------

const { Schema, model } = require('mongoose');

const customerSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' }, // empty for walk-in customers
    name: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true, unique: true, match: /^[6-9]\d{9}$/ },
    email: { type: String, default: null },
    address: { type: String, default: null, maxlength: 200 },
  },
  { timestamps: true },
);

// One profile per login, ignoring walk-ins that have no login
customerSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } });

module.exports = model('Customer', customerSchema);
