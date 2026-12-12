const { query } = require('express-validator');

const reportRangeValidator = [
  query('from')
    .optional()
    .isISO8601()
    .withMessage('from must be a valid date (YYYY-MM-DD)')
    .toDate(),
  query('to')
    .optional()
    .isISO8601()
    .withMessage('to must be a valid date (YYYY-MM-DD)')
    .toDate(),
  query()
    .custom((value) => {
      if (value.from && value.to && new Date(value.from) >= new Date(value.to)) {
        throw new Error('"to" must be after "from"');
      }
      return true;
    }),
];

module.exports = { reportRangeValidator };
