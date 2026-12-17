#!/usr/bin/env bash
set -e

echo "=== Benchmark 1: Single-Shard Query (/customers/7) ==="
npx autocannon -c 20 -d 15 http://localhost:3000/customers/7

echo ""
echo "=== Benchmark 2: Scatter-Gather Query (/customers) ==="
npx autocannon -c 20 -d 15 http://localhost:3000/customers

echo ""
echo "=== Benchmark 3: Replicated Table Query (/products) ==="
npx autocannon -c 20 -d 15 http://localhost:3000/products
