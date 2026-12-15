-- AlterTable
ALTER TABLE "LandmarkTitik" ALTER COLUMN "keterangan" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Titik" ADD COLUMN     "koordinatPusatArea" BOOLEAN NOT NULL DEFAULT false;
