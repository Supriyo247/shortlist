const { validationResult } = require('express-validator');

// Turns express-validator results into one clean 400 response.
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res
      .status(400)
      .json({
        message: errors.array()[0].msg,
        errors: errors.array().map(({ path, msg }) => ({ path, msg })),
      });
  }
  return next();
}

module.exports = { validate };
