// ----------------------------------------------------------------------
// FILE : src/models/Vehicle.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Vehicle: customer link, regNumber (unique, uppercase), make, model, year (1980+), fuelType.
// USED BY : vehicles controller, job cards, models/index.js
// ----------------------------------------------------------------------

const { Schema, model } = require('mongoose');

const vehicleSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    regNumber: { type: String, required: true, unique: true, uppercase: true, match: /^[A-Z0-9]{6,12}$/ },
    make: { type: String, required: true, trim: true, maxlength: 40 },
    model: { type: String, required: true, trim: true, maxlength: 40 },
    year: { type: Number, required: true, min: 1980 },
    fuelType: { type: String, required: true, enum: ['petrol', 'diesel', 'cng', 'electric', 'hybrid'] },
  },
  { timestamps: true },
);

module.exports = model('Vehicle', vehicleSchema);
