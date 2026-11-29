import Genius from "genius-lyrics";
import { cleanGeniusLyrics, type ReferenceExcerpt } from "~/lib/lyrics/style";

const SONGS_PER_ARTIST = 3;
const LINES_PER_SONG = 12;

/**
 * Short excerpts from a few songs per artist, only from songs actually credited to that artist.
 * They feed the style-card analysis and are never stored or sent with suggestions.
 */
export async function fetchExcerpts(artists: string[]): Promise<ReferenceExcerpt[]> {
  const token = process.env.GENIUS_ACCESS_TOKEN;
  if (!token || !artists.length) return [];
  const client = new Genius.Client(token);

  const perArtist = await Promise.all(
    artists.map(async (artist) => {
      try {
        const songs = await client.songs.search(artist);
        const own = songs
          .filter((s) => s.artist.name.toLowerCase().includes(artist.toLowerCase()))
          .slice(0, SONGS_PER_ARTIST);
        const excerpts = await Promise.all(
          own.map(async (song) => ({
            title: song.title,
            artist: song.artist.name,
            lines: cleanGeniusLyrics(await song.lyrics()).slice(0, LINES_PER_SONG),
          })),
        );
        return excerpts.filter((e) => e.lines.length > 0);
      } catch (error) {
        console.error(`Genius lookup failed for ${artist}:`, error instanceof Error ? error.message : error);
        return [];
      }
    }),
  );
  return perArtist.flat();
}
