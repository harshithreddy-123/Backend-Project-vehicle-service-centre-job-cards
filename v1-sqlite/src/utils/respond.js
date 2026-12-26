// Every JSON response has the same shape: { success, data, meta? } or { success, error }
const ok = (res, data, meta) => res.status(200).json({ success: true, data, ...(meta && { meta }) });
const created = (res, data) => res.status(201).json({ success: true, data });
const noContent = (res) => res.status(204).end();

module.exports = { ok, created, noContent };
