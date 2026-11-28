# Altar of Fashion AR


A web-based augmented reality layer for **Altar of Fashion**, the Decentered Arts 2027 lookbook of 8 designers. Tap the NFC sticker on the printed lookbook, point your phone at a photo marked with a portal hint, and the look comes alive.

No app needed. It runs in Safari (iPhone) and Chrome (Android).

## How it works

1. **Tap:** an NFC sticker on the lookbook opens this page in the phone's browser.
2. **Begin:** one tap turns on the camera and the sound.
3. **Trigger:** the camera recognizes a printed photo.
4. **Portal:** the portal hint snaps to the photo's corners and the video opens over it.

Built with [MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 (image recognition) and [three.js](https://threejs.org) 0.160 (drawing the video over the camera view), hosted on GitHub Pages.

## Shared vocabulary

| Term | Meaning |
| --- | --- |
| NFC sticker | The tap point on the lookbook that opens this page |
| Trigger | The printed photo (or page) the camera recognizes |
| Portal | Where a look's video and sound play once its trigger is found |
| Portal hint | The hand-drawn bracket marking a photo that comes alive |
| Runway reveal | Each designer's full-page group photo |

## Folder structure

```
index.html            the page
app.js                camera, triggers and portals
config.json           which trigger opens which portal
lib/                  MindAR and three.js, bundled so versions never change
d1-calixta/
  triggers/           d1-calixta-triggers-photo.mind (compiled triggers)
  portals/            d1-calixta-portal-p06-v01-mute.mp4 ...
```

## File naming

`designer-type-page-version-sound`, hyphens only. Page numbers are printed book pages (the cover and inside cover are not counted).

| File | Meaning |
| --- | --- |
| `d1-calixta-triggers-photo.mind` | Designer 1's compiled photo triggers |
| `d1-calixta-portal-p06-v01-mute.mp4` | Portal video for page 6, version 1, no audio |
| `d1-calixta-portal-p09-v01-sound.mov` | Portal video for page 9, version 1, with audio |
| `d1-calixta-portal-p06-v01.m4a` | Separate sonic signature for page 6 |

Never overwrite a version; add the next `-v` number. Which version plays is set in `config.json`.

## Adding a designer

1. Compile that designer's trigger photos, in page order, with the [MindAR compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile).
2. Add a `d2-name/` folder with `triggers/` and `portals/`, named as above.
3. Add the designer's triggers and portals to `config.json`.

The target order inside each compiled file must match page order.

## Testing

- Open the page on a phone and point it at the printed lookbook.
- Add `?debug` to the address to see which trigger is found.
- Add `?mode=page` to test whole-page triggers (needs `d1-calixta-triggers-page.mind`).

Works on iPhone XS and newer (Safari) and Android phones with NFC (Chrome). Rule of thumb: if a phone can tap to pay, it can tap to open the Altar of Fashion AR.

## Credits and rights

- Lookbook: Decentered Arts, *Altar of Fashion*
- Designers: Calixta Lehman and the 2026 Decentered Fashion Incubator designers
- Video: Rhea
- Sound: Rahsaan
- Concept, design and build: Lisa Niedermeyer

The code in this repository may be reused. The photos, videos and sound belong to their creators and Decentered Arts and are shared here only to power this experience; please don't reuse them without permission.

MindAR and three.js are open source under the MIT License.
