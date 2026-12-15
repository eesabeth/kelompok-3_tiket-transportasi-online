-- AlterTable
ALTER TABLE "Landmark" ADD COLUMN     "wilayah" TEXT;

-- AlterTable
ALTER TABLE "LandmarkTitik" ADD COLUMN     "durasiMenit" INTEGER,
ADD COLUMN     "geometriJalan" TEXT,
ADD COLUMN     "jarakJalanKm" DOUBLE PRECISION,
ADD COLUMN     "sumberRute" TEXT;
