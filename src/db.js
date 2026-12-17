const { Pool } = require("pg");
const { getShardCount, getShardIndex } = require("./sharding");

const pools = {};

function buildPools() {
  const count = getShardCount();
  for (let i = 0; i < count; i++) {
    const envKey = `SHARD_${i}_URL`;
    const connectionString =
      process.env[envKey] ||
      `postgres://siakad:siakadpass@localhost:${5433 + i}/siakad`;
    pools[i] = new Pool({
      connectionString,
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 3000,
    });
  }
}

buildPools();

function getPool(shardIndex) {
  if (!pools[shardIndex]) {
    throw new Error(`Pool untuk shard ${shardIndex} tidak ditemukan`);
  }
  return pools[shardIndex];
}

function getPoolByMahasiswaId(mahasiswaId) {
  const idx = getShardIndex(mahasiswaId);
  return { shardIndex: idx, pool: getPool(idx) };
}

async function queryAllShards(sql, params = []) {
  const count = getShardCount();
  const tasks = [];
  for (let i = 0; i < count; i++) {
    tasks.push(
      getPool(i)
        .query(sql, params)
        .then((res) => ({ shard: i, status: "ok", rows: res.rows }))
        .catch((err) => ({ shard: i, status: "error", error: err.message, rows: [] }))
    );
  }
  return Promise.all(tasks);
}

async function checkShardsHealth() {
  const results = await queryAllShards("SELECT 1 AS ok");
  return results.map((r) => ({
    shard: r.shard,
    healthy: r.status === "ok",
    error: r.error || null,
  }));
}

async function closeAllPools() {
  const count = getShardCount();
  await Promise.all(
    Array.from({ length: count }, (_, i) => pools[i] && pools[i].end())
  );
}

module.exports = {
  getPool,
  getPoolByMahasiswaId,
  queryAllShards,
  checkShardsHealth,
  closeAllPools,
};
