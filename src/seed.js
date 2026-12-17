require("dotenv").config();
const { getShardCount, getShardIndex } = require("./sharding");
const { getPool, closeAllPools } = require("./db");

const MATA_KULIAH = [
  { id: 1, kode: "IF101", nama: "Algoritma & Pemrograman", sks: 3, kuota: 40 },
  { id: 2, kode: "IF102", nama: "Struktur Data", sks: 3, kuota: 40 },
  { id: 3, kode: "IF201", nama: "Basis Data Terdistribusi", sks: 3, kuota: 35 },
  { id: 4, kode: "IF202", nama: "Komputasi Paralel", sks: 3, kuota: 35 },
  { id: 5, kode: "IF301", nama: "Sistem Operasi", sks: 3, kuota: 40 },
  { id: 6, kode: "IF302", nama: "Jaringan Komputer", sks: 3, kuota: 40 },
  { id: 7, kode: "IF303", nama: "Machine Learning", sks: 3, kuota: 30 },
  { id: 8, kode: "IF304", nama: "Cloud Computing", sks: 3, kuota: 30 },
  { id: 9, kode: "IF401", nama: "Computer Vision", sks: 3, kuota: 25 },
  { id: 10, kode: "IF402", nama: "Keamanan Siber", sks: 3, kuota: 30 },
];

const PRODI_LIST = [
  "Teknik Informatika",
  "Sistem Informasi",
  "Ilmu Komputer",
  "Rekayasa Perangkat Lunak",
];

async function seed() {
  const shardCount = getShardCount();
  console.log(`Seeding ${shardCount} shard(s)...`);

  // 1. Replikasi tabel mata_kuliah ke semua shard
  for (let s = 0; s < shardCount; s++) {
    const pool = getPool(s);
    for (const mk of MATA_KULIAH) {
      await pool.query(
        `INSERT INTO mata_kuliah (id, kode, nama, sks, kuota)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           kode = EXCLUDED.kode,
           nama = EXCLUDED.nama,
           sks = EXCLUDED.sks,
           kuota = EXCLUDED.kuota`,
        [mk.id, mk.kode, mk.nama, mk.sks, mk.kuota]
      );
    }
    console.log(`  [Shard ${s}] Replikasi ${MATA_KULIAH.length} mata kuliah selesai.`);
  }

  // 2. Shard 60 mahasiswa berdasarkan id % shardCount
  const TOTAL_MHS = 60;
  for (let id = 1; id <= TOTAL_MHS; id++) {
    const s = getShardIndex(id, shardCount);
    const pool = getPool(s);
    const nim = `2026${String(id).padStart(4, "0")}`;
    const nama = `Mahasiswa ${id}`;
    const prodi = PRODI_LIST[id % PRODI_LIST.length];
    const angkatan = 2022 + (id % 5);
    const ipk = Number((2.5 + ((id * 17) % 150) / 100).toFixed(2));
    const sksLulus = 40 + (id % 80);

    await pool.query(
      `INSERT INTO mahasiswa (id, nim, nama, prodi, angkatan, ipk, sks_lulus)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         nim = EXCLUDED.nim,
         nama = EXCLUDED.nama,
         prodi = EXCLUDED.prodi,
         angkatan = EXCLUDED.angkatan,
         ipk = EXCLUDED.ipk,
         sks_lulus = EXCLUDED.sks_lulus`,
      [id, nim, nama, prodi, angkatan, Math.min(ipk, 4.0), sksLulus]
    );

    // Tambah 1 KRS awal per mahasiswa
    const mkId = ((id - 1) % MATA_KULIAH.length) + 1;
    await pool.query(
      `INSERT INTO krs (mahasiswa_id, mata_kuliah_id, semester, status)
       SELECT $1, $2, '2026/2027-Ganjil', 'AKTIF'
       WHERE NOT EXISTS (
         SELECT 1 FROM krs WHERE mahasiswa_id = $1 AND mata_kuliah_id = $2
       )`,
      [id, mkId]
    );
  }

  console.log(`Seeding ${TOTAL_MHS} mahasiswa selesai di ${shardCount} shard.`);
  await closeAllPools();
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
