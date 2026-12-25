const express = require('express');
const { body } = require('express-validator');
const {
  getApplications, createApplication, getApplication,
  updateApplication, deleteApplication, getStats,
} = require('../controllers/applicationController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { STATUSES } = require('../models/Application');

const router = express.Router();
router.use(protect); // every application route requires a logged-in user

const applicationRules = [
  body('company').trim().notEmpty().withMessage('Company is required'),
  body('role').trim().notEmpty().withMessage('Role is required'),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('stipend').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Stipend must be a number of 0 or more'),
  body('jobUrl').optional({ values: 'falsy' }).isURL().withMessage('Job link must be a valid URL'),
  body('appliedDate').optional({ values: 'falsy' }).isISO8601().withMessage('Applied date must be a valid date'),
  body('deadline').optional({ values: 'falsy' }).isISO8601().withMessage('Deadline must be a valid date'),
];

router.get('/stats', getStats);
router.route('/')
  .get(getApplications)
  .post(applicationRules, validate, createApplication);
router.route('/:id')
  .get(getApplication)
  .put(applicationRules, validate, updateApplication)
  .delete(deleteApplication);

module.exports = router;
