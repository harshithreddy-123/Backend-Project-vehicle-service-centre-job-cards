// ----------------------------------------------------------------------
// FILE : src/models/Part.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : Part: partCode (unique, uppercase), name, unitPrice (0+), stockQty (0+).
// USED BY : parts controller, part lines, models/index.js
// ----------------------------------------------------------------------

const { Schema, model } = require('mongoose');

const partSchema = new Schema(
  {
    partCode: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 30 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    unitPrice: { type: Number, required: true, min: 0.01 },
    stockQty: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

module.exports = model('Part', partSchema);
