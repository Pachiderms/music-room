/*
  Warnings:

  - A unique constraint covering the columns `[title,ownerId]` on the table `Playlist` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Playlist_title_ownerId_key" ON "Playlist"("title", "ownerId");
