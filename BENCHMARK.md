# Hasil Benchmark Autocannon

Perintah yang digunakan:
1. `npx autocannon -c 20 -d 15 http://localhost:3000/customers/7` (Single-Shard)
2. `npx autocannon -c 20 -d 15 http://localhost:3000/customers` (Scatter-Gather)
3. `npx autocannon -c 20 -d 15 http://localhost:3000/products` (Replicated Read)

## Template Pencatatan (1, 2, dan 3 Shard)
Ubah `SHARD_COUNT` di `docker-compose.yml` menjadi `1`, `2`, lalu `3`, restart container, jalankan `npm run seed`, dan catat hasilnya di tabel berikut:

| Konfigurasi | Skenario | Requests/sec | Latensi Rata-rata (ms) | Latensi p99 (ms) |
|---|---|---:|---:|---:|
| 1 Shard | `/customers/7` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 1 Shard | `/customers` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 1 Shard | `/products` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 2 Shard | `/customers/7` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 2 Shard | `/customers` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 2 Shard | `/products` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 3 Shard | `/customers/7` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 3 Shard | `/customers` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
| 3 Shard | `/products` | _isi hasil_ | _isi hasil_ | _isi hasil_ |
