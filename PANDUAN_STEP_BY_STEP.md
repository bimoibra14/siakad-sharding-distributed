# Panduan Step-by-Step Pengujian

1. Jalankan `docker compose up -d --build`.
2. Jalankan `docker compose exec app npm run seed`.
3. Cek health: `curl http://localhost:3000/health`.
4. Uji single-shard: `curl http://localhost:3000/customers/7`.
5. Uji scatter-gather: `curl http://localhost:3000/customers`.
6. Uji replicated read: `curl http://localhost:3000/products`.
7. Uji agregasi lintas shard: `curl http://localhost:3000/stats`.
8. Uji Saga sukses: `curl -X POST http://localhost:3000/transfer-krs -H "Content-Type: application/json" -d '{"from_id":3,"to_id":7,"sks":3}'`.
9. Uji Saga kompensasi: `curl -X POST http://localhost:3000/transfer-krs -H "Content-Type: application/json" -d '{"from_id":3,"to_id":9999,"sks":3}'`.
10. Uji kegagalan node: `docker stop siakad-shard1`, lalu ulangi langkah 4–6, kemudian `docker start siakad-shard1`.
