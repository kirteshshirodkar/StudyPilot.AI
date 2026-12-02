/*
  Warnings:

  - A unique constraint covering the columns `[plannedSessionId]` on the table `StudySession` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "PlannedSessionStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED');

-- AlterTable
ALTER TABLE "StudySession" ADD COLUMN     "plannedSessionId" TEXT;

-- CreateTable
CREATE TABLE "PlannedStudySession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subjectId" TEXT,
    "topicId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "scheduledStartAt" TIMESTAMP(3) NOT NULL,
    "scheduledEndAt" TIMESTAMP(3) NOT NULL,
    "status" "PlannedSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlannedStudySession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlannedStudySession_userId_scheduledStartAt_idx" ON "PlannedStudySession"("userId", "scheduledStartAt");

-- CreateIndex
CREATE INDEX "PlannedStudySession_userId_status_idx" ON "PlannedStudySession"("userId", "status");

-- CreateIndex
CREATE INDEX "PlannedStudySession_subjectId_idx" ON "PlannedStudySession"("subjectId");

-- CreateIndex
CREATE INDEX "PlannedStudySession_topicId_idx" ON "PlannedStudySession"("topicId");

-- CreateIndex
CREATE UNIQUE INDEX "StudySession_plannedSessionId_key" ON "StudySession"("plannedSessionId");

-- AddForeignKey
ALTER TABLE "StudySession" ADD CONSTRAINT "StudySession_plannedSessionId_fkey" FOREIGN KEY ("plannedSessionId") REFERENCES "PlannedStudySession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedStudySession" ADD CONSTRAINT "PlannedStudySession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedStudySession" ADD CONSTRAINT "PlannedStudySession_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedStudySession" ADD CONSTRAINT "PlannedStudySession_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;
