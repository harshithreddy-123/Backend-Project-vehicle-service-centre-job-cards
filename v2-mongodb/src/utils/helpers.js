// ----------------------------------------------------------------------
// FILE : src/utils/helpers.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Small pure helpers: round2 (money), normaliseReg (TS 09 -> TS09), escapeLike (SQL LIKE), escapeRegex (Mongo), isoDay (date -> YYYY-MM-DD).
// USED BY : controllers and services
// ----------------------------------------------------------------------

const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const normaliseReg = (value) => value.toUpperCase().replace(/[\s-]/g, '');
const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&'); // SQL LIKE wildcards
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // MongoDB regex search
const isoDay = (date) => date.toISOString().slice(0, 10);

module.exports = { round2, normaliseReg, escapeLike, escapeRegex, isoDay };
