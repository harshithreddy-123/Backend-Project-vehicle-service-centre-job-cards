const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false }, // never returned by default
    role: { type: String, required: true, enum: ['manager', 'mechanic', 'customer'] },
  },
  { timestamps: true },
);

module.exports = model('User', userSchema);
