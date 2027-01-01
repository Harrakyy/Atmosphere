# Image produksi: build Next.js, lalu saat start jalankan migrasi + seed (idempoten) sebelum next start
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# env.ts memvalidasi saat build; nilai palsu ini hanya untuk build, nilai asli datang dari Coolify saat container jalan
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-only-secret-not-used-at-runtime-000000 \
    NEXT_TELEMETRY_DISABLED=1 npm run build

ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
# shortcut: seed jalan di setiap start (aman karena upsert/lewati yang sudah ada, tapi produk awal yang dihapus permanen akan muncul lagi); pindah ke langkah sekali jalan kalau itu mengganggu
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && npm start"]
