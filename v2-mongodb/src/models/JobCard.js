const { Schema, model } = require('mongoose');
const { computeTotals } = require('../services/invoiceFile');

const STATUSES = ['open', 'assigned', 'in_progress', 'completed', 'closed', 'invoice_generated', 'cancelled'];
const ACTIVE = ['open', 'assigned', 'in_progress', 'completed'];

// Embedded: tasks and part lines are small and only ever read with their job card
const taskSchema = new Schema({
  description: { type: String, required: true, trim: true, maxlength: 200 },
  labourCharge: { type: Number, required: true, min: 0.01 },
  status: { type: String, enum: ['pending', 'done'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
});

const partLineSchema = new Schema(
  {
    part: { type: Schema.Types.ObjectId, ref: 'Part', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0.01 }, // price at the time of use
  },
  { _id: false },
);

// Referenced: vehicles and mechanics live on their own and are shared by many job cards
const jobCardSchema = new Schema({
  code: { type: String, unique: true, sparse: true }, // JC1001, used in the invoice file name
  vehicle: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  mechanic: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  complaint: { type: String, required: true, trim: true, maxlength: 500 },
  odometerKm: { type: Number, required: true, min: 0 },
  status: { type: String, enum: STATUSES, default: 'open', index: true },
  openedAt: { type: Date, default: Date.now },
  closedAt: { type: Date, default: null },
  tasks: [taskSchema],
  parts: [partLineSchema],
  billAmount: { type: Number, default: 0 }, // kept up to date so it can be sorted on
}, {
  optimisticConcurrency: true, // save() fails if someone else changed the card since it was read
});

// A vehicle can have only one job card that is still active
jobCardSchema.index({ vehicle: 1 }, { unique: true, partialFilterExpression: { status: { $in: ACTIVE } } });

jobCardSchema.pre('save', function () {
  this.billAmount = computeTotals(this.tasks, this.parts).total;
});

const JobCard = model('JobCard', jobCardSchema);
JobCard.STATUSES = STATUSES;
JobCard.ACTIVE = ACTIVE;
module.exports = JobCard;
