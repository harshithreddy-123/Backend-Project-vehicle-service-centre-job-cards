// ----------------------------------------------------------------------
// FILE : src/utils/respond.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : The only place that writes a JSON reply: ok (200), created (201), noContent (204). Shape: { success, data, meta? } or { success: false, error }.
// USED BY : controllers
// ----------------------------------------------------------------------

// Every JSON response has the same shape: { success, data, meta? } or { success, error }
const ok = (res, data, meta) => res.status(200).json({ success: true, data, ...(meta && { meta }) });
const created = (res, data) => res.status(201).json({ success: true, data });
const noContent = (res) => res.status(204).end();

module.exports = { ok, created, noContent };
