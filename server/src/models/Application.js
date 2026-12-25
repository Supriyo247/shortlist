const mongoose = require('mongoose');

const STATUSES = ['Saved', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: [true, 'Company is required'], trim: true, maxlength: 80 },
    role: { type: String, required: [true, 'Role is required'], trim: true, maxlength: 80 },
    location: { type: String, trim: true, maxlength: 80, default: '' },
    stipend: { type: Number, min: [0, 'Stipend cannot be negative'], default: null },
    status: { type: String, enum: STATUSES, default: 'Applied' },
    appliedDate: { type: Date, default: Date.now },
    deadline: { type: Date, default: null },
    jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true }
);

// Compound indexes match the dashboard's main queries: a user's applications
// filtered by stage, and a user's upcoming deadlines.
applicationSchema.index({ user: 1, status: 1 });
applicationSchema.index({ user: 1, deadline: 1 });
// Prevent duplicate applications per user, case-insensitive on company and role.
applicationSchema.index(
  { user: 1, company: 1, role: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
