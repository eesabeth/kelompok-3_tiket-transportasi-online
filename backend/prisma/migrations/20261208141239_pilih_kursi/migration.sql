-- Pilih kursi (SPEC §2, §3.1, KEPUTUSAN #13).
-- 1. Penumpang.kodeKursi wajib. Ditambahkan nullable dulu supaya migrasi berhasil di database yang sudah berisi.
ALTER TABLE "Penumpang" ADD COLUMN "kodeKursi" TEXT;

-- 2. Penumpang yang sudah ada sebelum migrasi diberi kursi unik per perjalanan, berurutan menurut id, mengikuti denah:
--    kereta n -> "<n/120 + 1>-<(n%120)/4 + 1><A..D>" (3 gerbong x 30 baris x 4), bus n -> "<n/4 + 1><A..D>" (n 28, 29 -> 8A, 8B).
--    Unik per perjalanan berarti tidak ada kursi ganda walaupun segmennya diabaikan. Data dev diisi ulang dengan seed sesudahnya.
WITH urut AS (
  SELECT p.id,
         l.jenis,
         ROW_NUMBER() OVER (PARTITION BY m."perjalananId" ORDER BY p.id) - 1 AS n
  FROM "Penumpang" p
  JOIN "Pemesanan" m ON m.id = p."pemesananId"
  JOIN "Perjalanan" j ON j.id = m."perjalananId"
  JOIN "Layanan" l ON l.id = j."layananId"
)
UPDATE "Penumpang" p
SET "kodeKursi" = CASE
  WHEN u.jenis = 'KERETA'
    THEN ((u.n / 120) + 1)::text || '-' || (((u.n % 120) / 4) + 1)::text || substr('ABCD', (u.n % 4)::int + 1, 1)
  ELSE ((u.n / 4) + 1)::text || substr('ABCD', (u.n % 4)::int + 1, 1)
END
FROM urut u
WHERE u.id = p.id;

ALTER TABLE "Penumpang" ALTER COLUMN "kodeKursi" SET NOT NULL;

-- 3. Kapasitas perjalanan = kapasitas denah jenis layanannya (kereta 360, bus 30).
UPDATE "Perjalanan" j
SET "kapasitas" = CASE l.jenis WHEN 'KERETA' THEN 360 ELSE 30 END
FROM "Layanan" l
WHERE l.id = j."layananId";
