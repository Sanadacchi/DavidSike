# Through the R50: design values

Figma file key `ZYGv89XTcgnnYDo4tylfWy`, frames 1440x900: 2A Landing `4:18`, 2B Playback `4:48`, 2C Mode dial menu `4:74`.

## Camera renders
Transparent PNGs, rendered from `blender/canon_r50.blend`.
- `r50-back-cutout.png`: 2640x1960, straight-on, orthographic
- `r50-dial-cutout.png`: 2400x1500, from above, mode labels hidden

Fractions of the back render, from its top left:
- LCD: x 0.1116 to 0.657, y 0.3571 to 0.8469
- Control dial: centre (0.780, 0.546), radius 0.085 of the width

## Placement
- 2A: back render at x160 y56, 1120 wide
- 2B: back render at x-173 y-406, 1907 wide (2A to 2B is one zoom of the same image)
- 2C: dial render at x-133 y-228, 2100 wide. A 600px disc centred at (1060, 540) covers the dial top and carries the labels. It also hides a shading flaw in the render.

## Style
- Fonts: Bodoni Moda Medium, DM Mono, Caveat Bold
- Colours: ink #0B0B0C, grease pencil #D8261C, safelight #FF3B22

## Data
- Shutter, aperture, ISO and lens come from each photo's EXIF. The histogram is computed from the photo.
- The Mr aun file checked has no EXIF, so allow for missing values.
- Capture dates on some files look wrong, so leave dates out.
- "Stories" on the dial is a placeholder section name, not one of David's folders.
- These frames do not cover mobile.
