# SIAKAD Terdistribusi (`siakad-sharding-distributed`)

Aplikasi web **Sistem Informasi Akademik (SIAKAD)** berbasis **database terdistribusi** menggunakan Node.js, Express, PostgreSQL 16, dan Docker Compose dengan **3 shard** (`shard0`, `shard1`, `shard2`).

## Fitur Utama
1. **3 Shard PostgreSQL via Docker Compose** (`shard0:5433`, `shard1:5434`, `shard2:5435`).
2. **Strategi Fragmentasi & Replikasi**:
   - **Sharded (Horizontal Hash Partitioning `mahasiswa_id % SHARD_COUNT`)**: tabel `mahasiswa` dan `krs` (co-located agar join lokal tetap cepat).
   - **Replicated (Full Replication di setiap shard)**: tabel `mata_kuliah` (read-heavy, jarang berubah).
3. **Query Pola Terdistribusi**:
   - Single-shard: `GET /mahasiswa/:id` (alias: `GET /customers/:id`)
   - Scatter-gather: `GET /mahasiswa` (alias: `GET /customers`)
   - Replicated read with failover: `GET /mata-kuliah` (alias: `GET /products`)
   - Cross-shard aggregation: `GET /stats`
4. **Transaksi Lintas Shard (Saga Pattern)**: `POST /transfer-krs` dengan mekanisme kompensasi otomatis jika salah satu shard gagal.
5. **Pengujian Kegagalan Node & Analisis CAP/PACELC** terdokumentasi di laporan PDF.

## Cara Menjalankan
```bash
# 1. Jalankan 3 shard PostgreSQL + aplikasi Node.js
docker compose up -d --build

# 2. Seed data awal (60 mahasiswa & 10 mata kuliah tereplikasi)
docker compose exec app npm run seed

# 3. Jalankan unit test routing shard
npm test

# 4. Jalankan benchmark autocannon
bash scripts/benchmark.sh
```
