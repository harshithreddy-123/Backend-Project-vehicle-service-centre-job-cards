// ----------------------------------------------------------------------
// FILE : src/app.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Builds the Express app: request log, JSON body, /api routes, web UI, 404 and error handler.
// USED BY : server.js
// CALLS   : routes/index.js, middleware/logger.js, middleware/errorHandler.js
// ----------------------------------------------------------------------

const path = require('node:path');
const express = require('express');
const routes = require('./routes');
const { requestLogger } = require('./middleware/logger');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');

app.use(requestLogger);
app.use(express.json());

app.get('/health', (req, res) => res.json({ success: true, data: { status: 'up' } }));
app.use('/api', routes);

// The small web UI (plain HTML, CSS and JavaScript) is served from /public
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(notFound);
app.use(errorHandler); // must stay last

module.exports = app;
