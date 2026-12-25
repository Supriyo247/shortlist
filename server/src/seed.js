require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Application = require('./models/Application');

// Creates a demo account with sample data so the app can be explored immediately.
// Demo login: demo@shortlist.dev / demo1234
async function seed() {
  await connectDB();

  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed disabled in production');
  const existing = await User.findOne({ email: 'demo@shortlist.dev' }).select('+password');
  if (existing && !(await existing.comparePassword('demo1234')))
    throw new Error('Demo email already in use');
  const demo =
    existing ||
    (await User.create({
      name: 'Demo User',
      email: 'demo@shortlist.dev',
      password: 'demo1234',
    }));
  await Application.deleteMany({ user: demo._id });

  const day = 24 * 60 * 60 * 1000;
  const now = Date.now();
  await Application.insertMany([
    {
      user: demo._id,
      company: 'Kite',
      role: 'ML Engineer',
      location: 'Hyderabad',
      stipend: 60000,
      status: 'Interview',
      appliedDate: new Date(now - 12 * day),
      deadline: new Date(now),
      notes: 'Round 2 today: DSA + project discussion.',
    },
    {
      user: demo._id,
      company: 'Forma',
      role: 'Software Engineer',
      location: 'Bengaluru',
      stipend: 50000,
      status: 'Applied',
      appliedDate: new Date(now - 5 * day),
      deadline: new Date(now + 3 * day),
      notes: 'Applied through careers page.',
    },
    {
      user: demo._id,
      company: 'Beacon',
      role: 'Full Stack Engineer',
      location: 'Pune',
      stipend: 45000,
      status: 'Saved',
      appliedDate: new Date(now - 2 * day),
      deadline: new Date(now + 5 * day),
      notes: 'Tailor resume before applying.',
    },
    {
      user: demo._id,
      company: 'Orbit',
      role: 'Backend Developer',
      location: 'Remote',
      stipend: 70000,
      status: 'Offer',
      appliedDate: new Date(now - 25 * day),
      deadline: new Date(now + 1 * day),
      notes: 'Offer received, decision pending.',
    },
    {
      user: demo._id,
      company: 'Atlas',
      role: 'AI Engineer',
      location: 'Mumbai',
      stipend: 55000,
      status: 'OA',
      appliedDate: new Date(now - 4 * day),
      deadline: new Date(now + 2 * day),
      notes: 'OA link received, 2 coding questions.',
    },
    {
      user: demo._id,
      company: 'Cedar',
      role: 'Product Engineer',
      location: 'Remote',
      stipend: 40000,
      status: 'Rejected',
      appliedDate: new Date(now - 30 * day),
      notes: 'Rejected after OA. Revise DP.',
    },
  ]);

  console.log('Seed complete. Demo login: demo@shortlist.dev / demo1234');
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
