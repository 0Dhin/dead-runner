# The music

Drop MP3s here named `track-1.mp3`, `track-2.mp3`, `track-3.mp3`… and the
build finds them (`src/audio/music.ts` reads this folder through one glob,
the way `ui/art.ts` reads the portraits). They play in that order, looping,
with a crossfade between them; a new track is a new file and nothing else.

Nothing else in the app knows where these files are: Vite hashes each one
into `/assets/` and the player is handed the URLs. A file is fetched only
when it is about to play, and streamed — never decoded whole into memory.

**Every file here needs a row in `ASSETS.md`** before it ships: where it
came from, under what license, and what that license allows. That is the
release gate for anything binary in this repo, and music is the first thing
here that is not the repo's own.
