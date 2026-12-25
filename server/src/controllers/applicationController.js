const Application = require('../models/Application');
const asyncHandler = require('../utils/asyncHandler');

const EDITABLE_FIELDS = [
  'company',
  'role',
  'location',
  'stipend',
  'status',
  'appliedDate',
  'deadline',
  'jobUrl',
  'notes',
];

function pickFields(body) {
  const data = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) data[field] = body[field] === '' ? null : body[field];
  }
  return data;
}

// GET /api/applications?search=&status=&sort=deadline|appliedDate|newest
const getApplications = asyncHandler(async (req, res) => {
  const { search = '', status = '', sort = 'newest' } = req.query;
  const filter = { user: req.user._id };

  if (status) filter.status = status;
  if (search.trim()) {
    const pattern = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }, { location: pattern }];
  }

  const sortOptions = {
    deadline: { deadline: 1 },
    appliedDate: { appliedDate: -1 },
    newest: { createdAt: -1 },
  };

  const applications = await Application.find(filter).sort(sortOptions[sort] || sortOptions.newest);
  res.json({ count: applications.length, applications });
});

// POST /api/applications
const createApplication = asyncHandler(async (req, res) => {
  const application = await Application.create({ ...pickFields(req.body), user: req.user._id });
  res.status(201).json({ application });
});

// GET /api/applications/:id
const getApplication = asyncHandler(async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  return res.json({ application });
});

// PUT /api/applications/:id
const updateApplication = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    pickFields(req.body),
    { returnDocument: 'after', runValidators: true },
  );
  if (!application) return res.status(404).json({ message: 'Application not found' });
  return res.json({ application });
});

// DELETE /api/applications/:id
const deleteApplication = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  return res.json({ message: 'Application deleted' });
});

// GET /api/applications/stats
const getStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [byStatus, upcoming] = await Promise.all([
    Application.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({
      user: req.user._id,
      deadline: { $gte: now, $lte: inSevenDays },
      status: { $nin: ['Rejected'] },
    })
      .sort({ deadline: 1 })
      .limit(5),
  ]);

  const counts = { Saved: 0, Applied: 0, OA: 0, Interview: 0, Offer: 0, Rejected: 0 };
  byStatus.forEach(({ _id, count }) => {
    counts[_id] = count;
  });
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  res.json({ total, counts, upcoming });
});

module.exports = {
  getApplications,
  createApplication,
  getApplication,
  updateApplication,
  deleteApplication,
  getStats,
};
