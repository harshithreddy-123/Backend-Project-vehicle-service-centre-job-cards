const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const normaliseReg = (value) => value.toUpperCase().replace(/[\s-]/g, '');
const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&'); // SQL LIKE wildcards
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // MongoDB regex search
const isoDay = (date) => date.toISOString().slice(0, 10);

module.exports = { round2, normaliseReg, escapeLike, escapeRegex, isoDay };
