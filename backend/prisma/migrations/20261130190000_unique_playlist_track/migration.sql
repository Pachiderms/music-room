-- Issue #10 : un même morceau ne doit figurer qu'une fois dans une playlist.
-- Les doublons existants sont fusionnés avant d'ajouter la contrainte.

-- 1. Pour chaque (playlist, morceau), on garde l'entrée la plus ancienne.
CREATE TEMP TABLE "_dup_map" AS
SELECT "id" AS "dupId",
       FIRST_VALUE("id") OVER (
         PARTITION BY "playlistId", "trackId"
         ORDER BY "createdAt", "id"
       ) AS "keepId"
FROM "PlaylistItem";

DELETE FROM "_dup_map" WHERE "dupId" = "keepId";

-- 2. Les votes des doublons passent sur l'entrée conservée (un utilisateur n'a qu'un vote par
--    playlist : aucun conflit possible avec la contrainte (itemId, userId)).
UPDATE "MusicTrackVote" v
SET "itemId" = m."keepId"
FROM "_dup_map" m
WHERE v."itemId" = m."dupId";

-- 3. Suppression des doublons.
DELETE FROM "PlaylistItem" WHERE "id" IN (SELECT "dupId" FROM "_dup_map");

DROP TABLE "_dup_map";

-- 4. Renumérotation des positions (1, 2, 3...) par playlist, dans l'ordre actuel.
UPDATE "PlaylistItem" i
SET "position" = r."rn"
FROM (
  SELECT "id", ROW_NUMBER() OVER (
           PARTITION BY "playlistId" ORDER BY "position", "createdAt", "id"
         ) AS "rn"
  FROM "PlaylistItem"
) r
WHERE i."id" = r."id" AND i."position" <> r."rn";

-- CreateIndex
CREATE UNIQUE INDEX "PlaylistItem_playlistId_trackId_key" ON "PlaylistItem"("playlistId", "trackId");
