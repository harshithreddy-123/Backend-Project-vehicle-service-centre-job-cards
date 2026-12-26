const { Schema, model } = require('mongoose');

const partSchema = new Schema(
  {
    partCode: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 30 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    unitPrice: { type: Number, required: true, min: 0 },
    stockQty: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

module.exports = model('Part', partSchema);
