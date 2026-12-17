const express = require("express");
const crypto = require("crypto");
const { getShardCount, getShardIndex } = require("./sharding");
const {
  getPool,
  getPoolByMahasiswaId,
  queryAllShards,
  checkShardsHealth,
} = require("./db");

const app = express();
app.use(express.json());

// Dashboard web sederhana untuk inspeksi
app.get("/", async (req, res) => {
  const health = await checkShardsHealth();
  res.json({
    app: "SIAKAD Terdistribusi (Distributed Database)",
    shard_count: getShardCount(),
    shards: health,
    endpoints: {
      single_shard: "GET /mahasiswa/:id (alias: GET /customers/:id)",
      scatter_gather: "GET /mahasiswa (alias: GET /customers)",
      replicated: "GET /mata-kuliah (alias: GET /products)",
      cross_shard_aggregation: "GET /stats",
      cross_shard_saga: "POST /transfer-krs",
      health: "GET /health",
    },
  });
});

// 1. Health Check (CAP/Availability monitoring)
app.get("/health", async (req, res) => {
  const shards = await checkShardsHealth();
  const allHealthy = shards.every((s) => s.healthy);
  res.status(allHealthy ? 200 : 207).json({
    status: allHealthy ? "healthy" : "degraded",
    shard_count: getShardCount(),
    shards,
  });
});

// 2. Single-Shard Query: GET /mahasiswa/:id (dan alias /customers/:id untuk autocannon)
async function handleGetMahasiswaById(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: "ID harus berupa bilangan bulat positif" });
  }
  try {
    const { shardIndex, pool } = getPoolByMahasiswaId(id);
    const result = await pool.query("SELECT * FROM mahasiswa WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Data tidak ditemukan", shard: shardIndex });
    }
    res.json({
      strategy: "single-shard",
      shard: shardIndex,
      data: result.rows[0],
    });
  } catch (err) {
    res.status(503).json({
      error: "Shard target sedang tidak tersedia",
      detail: err.message,
    });
  }
}

app.get("/mahasiswa/:id", handleGetMahasiswaById);
app.get("/customers/:id", handleGetMahasiswaById);

// 3. Scatter-Gather Query: GET /mahasiswa (dan alias /customers untuk autocannon)
async function handleGetAllMahasiswa(req, res) {
  const results = await queryAllShards(
    "SELECT * FROM mahasiswa ORDER BY id ASC"
  );
  const rows = results.flatMap((r) =>
    r.rows.map((row) => ({ ...row, _shard: r.shard }))
  );
  rows.sort((a, b) => a.id - b.id);

  const failedShards = results
    .filter((r) => r.status === "error")
    .map((r) => ({ shard: r.shard, error: r.error }));

  res.status(failedShards.length > 0 ? 206 : 200).json({
    strategy: "scatter-gather",
    partial: failedShards.length > 0,
    failed_shards: failedShards,
    total: rows.length,
    data: rows,
  });
}

app.get("/mahasiswa", handleGetAllMahasiswa);
app.get("/customers", handleGetAllMahasiswa);

// 4. Replicated Table Query: GET /mata-kuliah (dan alias /products untuk autocannon)
// Menggunakan failover ke shard lain jika shard utama gagal (High Availability)
async function handleGetMataKuliah(req, res) {
  const shardCount = getShardCount();
  let lastError = null;
  for (let s = 0; s < shardCount; s++) {
    try {
      const result = await getPool(s).query(
        "SELECT * FROM mata_kuliah ORDER BY id ASC"
      );
      return res.json({
        strategy: "replicated-read",
        served_by_shard: s,
        total: result.rows.length,
        data: result.rows,
      });
    } catch (err) {
      lastError = err;
    }
  }
  res.status(503).json({
    error: "Seluruh shard tidak tersedia",
    detail: lastError ? lastError.message : "unknown",
  });
}

app.get("/mata-kuliah", handleGetMataKuliah);
app.get("/products", handleGetMataKuliah);

// 5. Cross-Shard Aggregation: GET /stats
app.get("/stats", async (req, res) => {
  const results = await queryAllShards(
    `SELECT COUNT(*)::int AS jumlah_mhs,
            COALESCE(SUM(ipk), 0)::float AS sum_ipk,
            COALESCE(AVG(ipk), 0)::float AS avg_ipk,
            COALESCE(SUM(sks_lulus), 0)::int AS total_sks
     FROM mahasiswa`
  );

  let totalMhs = 0;
  let sumIpk = 0;
  let totalSks = 0;
  const perShard = [];

  for (const r of results) {
    if (r.status === "ok" && r.rows[0]) {
      const row = r.rows[0];
      totalMhs += row.jumlah_mhs;
      sumIpk += row.sum_ipk;
      totalSks += row.total_sks;
      perShard.push({ shard: r.shard, ...row, status: "ok" });
    } else {
      perShard.push({ shard: r.shard, status: "error", error: r.error });
    }
  }

  res.json({
    strategy: "cross-shard-aggregation",
    total_mahasiswa: totalMhs,
    rata_rata_ipk: totalMhs > 0 ? Number((sumIpk / totalMhs).toFixed(2)) : 0,
    total_sks_lulus: totalSks,
    per_shard: perShard,
  });
});

// 6. Cross-Shard Transaction (Saga Pattern dengan Kompensasi)
// Memindahkan alokasi kuota/SKS mahasiswa dari from_id ke to_id (bisa beda shard)
app.post("/transfer-krs", async (req, res) => {
  const { from_id, to_id, sks } = req.body;
  const fromId = Number(from_id);
  const toId = Number(to_id);
  const jumlahSks = Number(sks);

  if (!Number.isInteger(fromId) || !Number.isInteger(toId) || !Number.isInteger(jumlahSks) || jumlahSks <= 0) {
    return res.status(400).json({ error: "from_id, to_id, dan sks (positif) wajib diisi" });
  }

  const txId = crypto.randomUUID();
  const srcShard = getShardIndex(fromId);
  const dstShard = getShardIndex(toId);
  const srcPool = getPool(srcShard);
  const dstPool = getPool(dstShard);

  // Step 1: Log Saga STARTED di source shard
  await srcPool.query(
    `INSERT INTO saga_log (tx_id, tx_type, source_shard, target_shard, payload, status)
     VALUES ($1, 'TRANSFER_SKS', $2, $3, $4, 'STARTED')`,
    [txId, srcShard, dstShard, JSON.stringify({ fromId, toId, jumlahSks })]
  );

  try {
    // Step 2: Debet SKS dari mahasiswa asal di source shard
    const deb = await srcPool.query(
      `UPDATE mahasiswa
       SET sks_lulus = sks_lulus - $1
       WHERE id = $2 AND sks_lulus >= $1
       RETURNING id, sks_lulus`,
      [jumlahSks, fromId]
    );
    if (deb.rows.length === 0) {
      throw new Error("Mahasiswa asal tidak ditemukan atau SKS tidak mencukupi");
    }

    // Step 3: Kredit SKS ke mahasiswa tujuan di target shard
    const cred = await dstPool.query(
      `UPDATE mahasiswa
       SET sks_lulus = sks_lulus + $1
       WHERE id = $2
       RETURNING id, sks_lulus`,
      [jumlahSks, toId]
    );
    if (cred.rows.length === 0) {
      throw new Error("Mahasiswa tujuan tidak ditemukan di target shard (memicu kompensasi)");
    }

    // Step 4: Mark Saga COMPLETED
    await srcPool.query(
      `UPDATE saga_log SET status = 'COMPLETED', updated_at = CURRENT_TIMESTAMP WHERE tx_id = $1`,
      [txId]
    );

    return res.json({
      tx_id: txId,
      pattern: "SAGA",
      status: "COMPLETED",
      source_shard: srcShard,
      target_shard: dstShard,
      from: deb.rows[0],
      to: cred.rows[0],
    });
  } catch (err) {
    // Kompensasi: kembalikan SKS ke mahasiswa asal
    try {
      await srcPool.query(
        `UPDATE mahasiswa SET sks_lulus = sks_lulus + $1 WHERE id = $2`,
        [jumlahSks, fromId]
      );
      await srcPool.query(
        `UPDATE saga_log
         SET status = 'COMPENSATED', error_message = $2, updated_at = CURRENT_TIMESTAMP
         WHERE tx_id = $1`,
        [txId, err.message]
      );
    } catch (compErr) {
      await srcPool.query(
        `UPDATE saga_log
         SET status = 'FAILED_COMPENSATION', error_message = $2, updated_at = CURRENT_TIMESTAMP
         WHERE tx_id = $1`,
        [txId, compErr.message]
      ).catch(() => {});
    }

    return res.status(409).json({
      tx_id: txId,
      pattern: "SAGA",
      status: "COMPENSATED",
      error: err.message,
      source_shard: srcShard,
      target_shard: dstShard,
    });
  }
});

module.exports = app;
