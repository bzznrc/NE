# Photos and privacy

Keep all original photos, chat screenshots and camera exports outside this
repository, including its ignored folders. Use them as private references
for the illustrated cast and locations. Keep the approved drawings and their
creation notes in `art-source/`. The two early interface designs now live in
`art-source/ui/`. The illustrated group icon, matcha and sunset selfie are
visible before login.

## Current release

The photo registry in [storyPhotos.ts](../src/content/storyPhotos.ts) is empty.
Modena, the Vonder party and Osaka skip their photo sequences until newly
selected images are available. Gameplay screenshots and recordings belong in
[gameplay/](gameplay/). Generated local reviews go in `tests/results/`.

## Adding a future memory

1. Use a new photo approved for players. Keep the full-resolution original
   outside the project. Export only a suitably sized PNG or WebP with location,
   camera and other embedded metadata removed.
2. Place the export in `public/assets/memories/` and register its path relative
   to `public/` under the existing slot in `approvedPhotos`. Update the expected
   approved slots in [the playback tests](../scripts/test-script-playback.mjs).
3. Refresh the runtime map with `node scripts/asset-usage.mjs --runtime-map`.
   Run `npm run check` and inspect the actual image in the scene. The checks
   flag unregistered public files and EXIF or XMP metadata. A photo without
   metadata still needs visual review.
4. Rebuild the relevant packages. Keep private reference material out of every
   build. Players can keep a copy of any image they receive. The Vite build
   also serves game artwork as separate files.

Before committing, review the staged file list and inspect new images. The
ignore rules cover common camera filenames and private folders, but renaming
an image can bypass them.
