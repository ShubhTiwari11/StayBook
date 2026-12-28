// Reject offsets rather than silently moving a reservation to a different day.
module.exports = chain => chain.isString().bail()
  .matches(/^\d{4}-\d{2}-\d{2}$/).bail()
  .isISO8601({ strict: true }).withMessage('Use a valid calendar date (YYYY-MM-DD)')
  .toDate();
