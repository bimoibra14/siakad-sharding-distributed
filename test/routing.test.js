const test = require("node:test");
const assert = require("node:assert/strict");
const { getShardIndex, getAllShardIndices } = require("../src/sharding");

test("getShardIndex memetakan ID ke 3 shard dengan konsisten", () => {
  assert.equal(getShardIndex(3, 3), 0);
  assert.equal(getShardIndex(7, 3), 1);
  assert.equal(getShardIndex(8, 3), 2);
});

test("getShardIndex memetakan ID ke 2 shard", () => {
  assert.equal(getShardIndex(4, 2), 0);
  assert.equal(getShardIndex(7, 2), 1);
});

test("getAllShardIndices mengembalikan indeks lengkap", () => {
  assert.deepEqual(getAllShardIndices(3), [0, 1, 2]);
});
