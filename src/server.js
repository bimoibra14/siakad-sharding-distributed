require("dotenv").config();
const app = require("./app");
const { getShardCount } = require("./sharding");
const { closeAllPools } = require("./db");

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`SIAKAD Terdistribusi berjalan di http://localhost:${PORT} (${getShardCount()} shard)`);
});

process.on("SIGTERM", async () => {
  console.log("Menutup server dan koneksi database...");
  server.close(async () => {
    await closeAllPools();
    process.exit(0);
  });
});
