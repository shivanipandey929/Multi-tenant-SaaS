/**
 * Escape user input before constructing a RegExp to prevent ReDoS or regex injection.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { escapeRegex };
