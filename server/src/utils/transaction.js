const mongoose = require('mongoose');

/**
 * Execute multi-write operations inside an ACID MongoDB transaction when
 * connected to a replica set (e.g., Atlas), and fall back cleanly on standalone
 * single-node dev/test instances that do not support multi-document transactions.
 */
async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    if (
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('does not support transactions')
    ) {
      return await work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = { withTransaction };
