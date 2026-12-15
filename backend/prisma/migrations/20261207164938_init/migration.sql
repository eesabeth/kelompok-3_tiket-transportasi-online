-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PENUMPANG', 'ADMIN');

-- CreateEnum
CREATE TYPE "JenisTransportasi" AS ENUM ('KERETA', 'BUS');

-- CreateEnum
CREATE TYPE "JenisTitik" AS ENUM ('STASIUN', 'TERMINAL', 'AGEN', 'POOL', 'LAINNYA');

-- CreateEnum
CREATE TYPE "StatusPemesanan" AS ENUM ('MENUNGGU_PEMBAYARAN', 'MENUNGGU_VERIFIKASI', 'DIKONFIRMASI', 'SELESAI', 'DITOLAK', 'DIBATALKAN', 'KEDALUWARSA');

-- CreateEnum
CREATE TYPE "SumberData" AS ENUM ('ACCESS_SCREENSHOT', 'SUMBER_WEB', 'SIMULASI');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'PENUMPANG',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Operator" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis" "JenisTransportasi" NOT NULL,

    CONSTRAINT "Operator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Titik" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "kode" TEXT,
    "jenis" "JenisTitik" NOT NULL,
    "kota" TEXT NOT NULL,
    "wilayah" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Titik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Layanan" (
    "id" SERIAL NOT NULL,
    "operatorId" INTEGER NOT NULL,
    "jenis" "JenisTransportasi" NOT NULL,
    "nama" TEXT NOT NULL,
    "nomor" TEXT,
    "kelasTersedia" TEXT[],
    "statusData" TEXT NOT NULL,
    "sumber" TEXT[],
    "catatan" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Layanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RuteTitik" (
    "id" SERIAL NOT NULL,
    "layananId" INTEGER NOT NULL,
    "titikId" INTEGER NOT NULL,
    "urutan" INTEGER NOT NULL,
    "bisaNaik" BOOLEAN NOT NULL,
    "bisaTurun" BOOLEAN NOT NULL,

    CONSTRAINT "RuteTitik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Perjalanan" (
    "id" SERIAL NOT NULL,
    "layananId" INTEGER NOT NULL,
    "kelas" TEXT NOT NULL,
    "waktuBerangkat" TIMESTAMPTZ(3) NOT NULL,
    "durasiMenit" INTEGER NOT NULL,
    "kapasitas" INTEGER NOT NULL,
    "hargaPenuh" INTEGER NOT NULL,
    "sumberJadwal" "SumberData" NOT NULL,

    CONSTRAINT "Perjalanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pemesanan" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "perjalananId" INTEGER NOT NULL,
    "asalTitikId" INTEGER NOT NULL,
    "tujuanTitikId" INTEGER NOT NULL,
    "asalUrutan" INTEGER NOT NULL,
    "tujuanUrutan" INTEGER NOT NULL,
    "waktuNaik" TIMESTAMPTZ(3) NOT NULL,
    "waktuTurun" TIMESTAMPTZ(3) NOT NULL,
    "jumlahPenumpang" INTEGER NOT NULL,
    "hargaPerOrang" INTEGER NOT NULL,
    "totalHarga" INTEGER NOT NULL,
    "status" "StatusPemesanan" NOT NULL DEFAULT 'MENUNGGU_PEMBAYARAN',
    "batasBayar" TIMESTAMPTZ(3) NOT NULL,
    "buktiBayarPath" TEXT,
    "buktiDiunggahPada" TIMESTAMPTZ(3),
    "alasanPenolakan" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Pemesanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Penumpang" (
    "id" SERIAL NOT NULL,
    "pemesananId" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "nomorIdentitas" TEXT NOT NULL,
    "kodeTiket" TEXT,

    CONSTRAINT "Penumpang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogStatus" (
    "id" SERIAL NOT NULL,
    "pemesananId" INTEGER NOT NULL,
    "dariStatus" "StatusPemesanan",
    "keStatus" "StatusPemesanan" NOT NULL,
    "aksi" TEXT NOT NULL,
    "olehUserId" INTEGER,
    "catatan" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogStatus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Landmark" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "alias" TEXT[],
    "kota" TEXT NOT NULL,
    "kategori" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,

    CONSTRAINT "Landmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LandmarkTitik" (
    "landmarkId" INTEGER NOT NULL,
    "titikId" INTEGER NOT NULL,
    "peringkat" INTEGER NOT NULL,
    "keterangan" TEXT NOT NULL,

    CONSTRAINT "LandmarkTitik_pkey" PRIMARY KEY ("landmarkId","titikId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Operator_nama_key" ON "Operator"("nama");

-- CreateIndex
CREATE INDEX "Titik_wilayah_idx" ON "Titik"("wilayah");

-- CreateIndex
CREATE UNIQUE INDEX "Titik_jenis_nama_kota_key" ON "Titik"("jenis", "nama", "kota");

-- CreateIndex
CREATE UNIQUE INDEX "RuteTitik_layananId_urutan_key" ON "RuteTitik"("layananId", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "RuteTitik_layananId_titikId_key" ON "RuteTitik"("layananId", "titikId");

-- CreateIndex
CREATE INDEX "Perjalanan_layananId_waktuBerangkat_idx" ON "Perjalanan"("layananId", "waktuBerangkat");

-- CreateIndex
CREATE UNIQUE INDEX "Pemesanan_kode_key" ON "Pemesanan"("kode");

-- CreateIndex
CREATE INDEX "Pemesanan_status_idx" ON "Pemesanan"("status");

-- CreateIndex
CREATE INDEX "Pemesanan_perjalananId_status_idx" ON "Pemesanan"("perjalananId", "status");

-- CreateIndex
CREATE INDEX "Pemesanan_waktuNaik_idx" ON "Pemesanan"("waktuNaik");

-- CreateIndex
CREATE UNIQUE INDEX "Penumpang_kodeTiket_key" ON "Penumpang"("kodeTiket");

-- AddForeignKey
ALTER TABLE "Layanan" ADD CONSTRAINT "Layanan_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "Operator"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuteTitik" ADD CONSTRAINT "RuteTitik_layananId_fkey" FOREIGN KEY ("layananId") REFERENCES "Layanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuteTitik" ADD CONSTRAINT "RuteTitik_titikId_fkey" FOREIGN KEY ("titikId") REFERENCES "Titik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Perjalanan" ADD CONSTRAINT "Perjalanan_layananId_fkey" FOREIGN KEY ("layananId") REFERENCES "Layanan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pemesanan" ADD CONSTRAINT "Pemesanan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pemesanan" ADD CONSTRAINT "Pemesanan_perjalananId_fkey" FOREIGN KEY ("perjalananId") REFERENCES "Perjalanan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pemesanan" ADD CONSTRAINT "Pemesanan_asalTitikId_fkey" FOREIGN KEY ("asalTitikId") REFERENCES "Titik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pemesanan" ADD CONSTRAINT "Pemesanan_tujuanTitikId_fkey" FOREIGN KEY ("tujuanTitikId") REFERENCES "Titik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Penumpang" ADD CONSTRAINT "Penumpang_pemesananId_fkey" FOREIGN KEY ("pemesananId") REFERENCES "Pemesanan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogStatus" ADD CONSTRAINT "LogStatus_pemesananId_fkey" FOREIGN KEY ("pemesananId") REFERENCES "Pemesanan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogStatus" ADD CONSTRAINT "LogStatus_olehUserId_fkey" FOREIGN KEY ("olehUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandmarkTitik" ADD CONSTRAINT "LandmarkTitik_landmarkId_fkey" FOREIGN KEY ("landmarkId") REFERENCES "Landmark"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandmarkTitik" ADD CONSTRAINT "LandmarkTitik_titikId_fkey" FOREIGN KEY ("titikId") REFERENCES "Titik"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
