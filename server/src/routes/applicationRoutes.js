const express = require('express');
const { body, query } = require('express-validator');
const {
  getApplications,
  createApplication,
  getApplication,
  updateApplication,
  deleteApplication,
  getStats,
} = require('../controllers/applicationController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { STATUSES } = require('../models/Application');

const router = express.Router();
router.use(protect); // every application route requires a logged-in user

const applicationRules = [
  body('company').isString().bail().trim().notEmpty().withMessage('Company is required'),
  body('role').isString().bail().trim().notEmpty().withMessage('Role is required'),
  body('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('stipend')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Stipend must be a number of 0 or more'),
  body('jobUrl')
    .optional({ values: 'falsy' })
    .isString()
    .bail()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Job link must be a valid URL'),
  body('appliedDate')
    .optional({ values: 'falsy' })
    .isString()
    .bail()
    .isISO8601({ strict: true })
    .withMessage('Applied date must be a valid date'),
  body('deadline')
    .optional({ values: 'falsy' })
    .isString()
    .bail()
    .isISO8601({ strict: true })
    .withMessage('Deadline must be a valid date'),
];

router.get('/stats', getStats);
router
  .route('/')
  .get(
    query('search').optional().isString().isLength({ max: 200 }),
    query('status')
      .optional()
      .isString()
      .isIn(['', ...STATUSES]),
    query('sort').optional().isString().isIn(['newest', 'deadline', 'appliedDate']),
    validate,
    getApplications,
  )
  .post(applicationRules, validate, createApplication);
router
  .route('/:id')
  .get(getApplication)
  .put(applicationRules, validate, updateApplication)
  .delete(deleteApplication);

module.exports = router;
