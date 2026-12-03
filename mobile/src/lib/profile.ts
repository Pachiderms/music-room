// Saisie des genres musicaux : « rock, jazz ,  rock » -> ["rock", "jazz"]. Sans React Native.

export const MAX_GENRES = 20;
export const MAX_GENRE_LENGTH = 40;

export function parseGenres(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of text.split(",")) {
    const genre = part.trim().slice(0, MAX_GENRE_LENGTH);
    const key = genre.toLowerCase();
    if (!genre || seen.has(key)) continue;
    seen.add(key);
    result.push(genre);
    if (result.length === MAX_GENRES) break;
  }
  return result;
}
