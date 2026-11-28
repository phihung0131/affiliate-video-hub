#!/usr/bin/env bash
# Tạo D1 nếu chưa có rồi ghi database_id thật vào wrangler.toml (chạy trong CI)
set -euo pipefail
NAME=affiliate-video-hub
ID=$(npx wrangler d1 list --json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const a=JSON.parse(s);const x=a.find(d=>d.name==='$NAME');process.stdout.write(x?x.uuid:'')})")
if [ -z "$ID" ]; then
  npx wrangler d1 create "$NAME" >/dev/null
  ID=$(npx wrangler d1 list --json | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const a=JSON.parse(s);process.stdout.write(a.find(d=>d.name==='$NAME').uuid)})")
fi
sed -i "s/^database_id = .*/database_id = \"$ID\"/" wrangler.toml
echo "D1 id: $ID"
