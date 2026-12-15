-- Data lama tanpa keterangan tetap netral.
CREATE TYPE "JenisKelamin" AS ENUM ('PEREMPUAN', 'LAKI_LAKI');
ALTER TABLE "User" ADD COLUMN "jenisKelamin" "JenisKelamin";
ALTER TABLE "Penumpang" ADD COLUMN "jenisKelamin" "JenisKelamin";
