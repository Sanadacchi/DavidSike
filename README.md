# David Sike, photographer portfolio

## Run it

```powershell
npm install
npm run dev
```

Then open http://localhost:5173. Add `?skip` to the address to jump straight to the main page.

## The intro (≈21 s, with a Skip button)

1. **Call time.** Spike-tape marks appear and each letter of "David Sike" steps onto its mark, a little grey and out of place.
2. **Prep.** Each letter gets its own crew member: a makeup brush on the D, a powder puff on the a, a tape-measure fitting on the v, a comb on the i, pins on the d, a steamer that smooths out the wrinkled S, a lint roller on the second i, scissors snipping a loose thread off the k, and finishing spray with a sparkle on the e. Then a reflector bounces light across the whole name.
3. **The camera.** A real-time 3D Canon EOS R50 comes in from the right. It powers on, and its rear screen shows a live view of the name. The pop-up flash rises, the zoom ring turns, the main dial clicks, the half-press finds focus (green AF box), and then the shutter button presses and the flash fires.
4. **The print.** The shot becomes an instant print. It shrinks into its frame and gets shaken: a vertex shader bends the paper and lights the bends. Then a handwritten caption writes itself on, and the print drops onto the camera's back screen, which becomes the main page.

## The main page: Through the R50

Built from direction 2 in Figma (values in `design/through-the-r50-spec.md`). The back of the camera is the site.

| Control | On the camera | In a shoot |
| --- | --- | --- |
| Control dial, arrow keys, wheel, swipe | next or previous shoot | next or previous photo |
| SET, Enter, or the screen | open the shoot | show the whole photo |
| MENU, M | the mode dial menu | the mode dial menu |
| Play button, Space | play the shoot like a film | play the shoot |
| INFO, I | hide the handwritten notes | show the whole photo |
| Q, Esc, Back | | back to the camera |

Every view has its own address (`#shoot/knightz`, `#menu/events`), and those links skip the intro. Clicking the name on the camera view replays the intro.

## The admin panel

`/admin` is where David adds, edits, reorders and removes shoots and photos, and changes the About, Contact and menu text. There is no database: Publish makes one commit on `main`, and Netlify rebuilds the site from it.

- **Photos** are resized in the browser to a 1600px copy and a thumbnail, with the camera settings and histogram read from the file. The original is not uploaded, and the copies carry no EXIF, so no location data.
- **Publishing** goes through two Netlify functions (`netlify/functions/`), which hold the GitHub token. If the site changed since the panel was opened, publishing stops instead of overwriting.
- **After a publish, run `git pull`** before working on the code, because the panel commits to `main`.

It needs two environment variables in Netlify, and a new deploy after setting them:

| Name | What |
| --- | --- |
| `ADMIN_PASSWORD` | The passcode, 8 characters or more. Changing it signs everyone out |
| `GITHUB_TOKEN` | A fine-grained token for this repository only, with Contents set to read and write |

Never put either of them in this repository. It is public.

To try the panel on a computer, set both in the terminal before `npm run dev`. Publishing from there changes the real site.

### Adding photos from the computer instead

1. Run `git pull`, put the originals in `photos-original/` and run `npm run photos`. It writes web copies to `public/photos/` and the camera settings and histograms to `src/main/photos.json`. Photos added in the panel are kept.
2. List the file names under a shoot in `src/main/content.json`.

## Put it online

On Netlify, import the repository. `netlify.toml` already sets the build command (`npm run build`) and the publish folder (`dist`).

## Where things live

| Path | What |
| --- | --- |
| `blender/build_r50.py` | Builds the R50 and its kit lens procedurally in Blender and exports `public/models/canon_r50.glb` |
| `blender/render_views.py` | Studio preview renders of the model (`blender/renders/`) |
| `src/intro/Intro.tsx` | The director: one GSAP timeline for the whole intro |
| `src/intro/NameStage.tsx` | The letters and the prep sequence |
| `src/intro/Props.tsx` | Hand-drawn SVG props |
| `src/intro/CameraScene.tsx` | React Three Fiber scene, materials and part animation |
| `src/intro/lcd.ts` | Draws the camera's rear screen (live view and review) |
| `src/main/MainPage.tsx` | The camera, playback and menu views and all the controls |
| `src/main/ModeDial.tsx` | The mode dial menu |
| `src/main/Frame.tsx` | The photo on the camera screen: fit, wipes and film |
| `src/main/content.json` | Shoots, their order and the text on the site |
| `src/main/content.ts` | The rules that content must follow, shared by the site, the panel and the functions |
| `src/admin/` | The admin panel |
| `netlify/` | Sign-in and publishing |
| `scripts/photos.mjs` | Web copies, camera settings and histograms from the originals |
| `src/intro/PolaroidScene.tsx` | The print: texture, bending shader and caption |

Rebuild the camera after editing the script:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/build_r50.py -- public/models/canon_r50.glb blender/canon_r50.blend
```

Animatable parts in the GLB (node names): `ShutterButton`, `MainDial`, `ModeDial`, `PopupFlash`, `LensZoomRing`, `PowerLever`, `ScreenAssembly` (the vari-angle screen, hinged), `LCDScreen`, `QuickControlDial`, `SetButton`, `MenuButton`, `InfoButton`, `AELockButton`, `AFPointButton`, `QButton`, `PlaybackButton`, `MovieButton`, `ISOButton` and `LensReleaseButton`.

Note: use Node 20.19 or newer (22 is a good choice). On older versions a fresh `npm install` leaves out a part that Vite 8 needs.

All photographs © David Sike.
