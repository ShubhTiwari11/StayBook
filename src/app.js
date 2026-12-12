const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Security and request parsing middleware.
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false }));

app.use('/api', apiRoutes);

// 404 for unmatched routes, then the single central error handler.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
