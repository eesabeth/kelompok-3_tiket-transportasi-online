-- CreateEnum
CREATE TYPE "ModaRute" AS ENUM ('BERKENDARA', 'JALAN_KAKI');

-- AlterTable
ALTER TABLE "LandmarkTitik" ADD COLUMN     "modaRute" "ModaRute";
