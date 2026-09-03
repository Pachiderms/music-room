/*
  Warnings:

  - A unique constraint covering the columns `[playlistId,userId]` on the table `MusicTrackVote` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `playlistId` to the `MusicTrackVote` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "MusicTrackVote" ADD COLUMN     "playlistId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "MusicTrackVote_playlistId_userId_key" ON "MusicTrackVote"("playlistId", "userId");
