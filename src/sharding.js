/**
 * Modul routing shard menggunakan Modulo Hash Sharding.
 * Kunci shard: mahasiswa.id (INTEGER)
 */
function getShardCount() {
  const count = parseInt(process.env.SHARD_COUNT || "3", 10);
  if (Number.isNaN(count) || count < 1 || count > 3) {
    throw new Error("SHARD_COUNT harus bernilai 1, 2, atau 3");
  }
  return count;
}

function getShardIndex(mahasiswaId, shardCount = getShardCount()) {
  const id = Number(mahasiswaId);
  if (!Number.isInteger(id) || id < 0) {
    throw new Error(`mahasiswaId tidak valid: ${mahasiswaId}`);
  }
  return id % shardCount;
}

function getAllShardIndices(shardCount = getShardCount()) {
  return Array.from({ length: shardCount }, (_, i) => i);
}

module.exports = {
  getShardCount,
  getShardIndex,
  getAllShardIndices,
};
