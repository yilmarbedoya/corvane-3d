# Corvane

A pre-sale website for a residential tower, built around one real-time 3D scene. Scrolling assembles the building, opens a floor to show its plan, and walks you into a room to look at the sea.

![Corvane: the tower on the bay](docs/preview.gif)

[Open it in the browser](https://yilmarbedoya.github.io/corvane-3d/)

**This is a concept.** The building, the bay, the prices and the availability are invented. It was not made for a client.

## What a buyer can do

- See the tower and pick any of its sixteen homes by floor.
- Open the ninth floor and read the plan with the furniture in place.
- Stand in the living room and check the view from the chosen height.
- Move the sun through the year and see the shade it leaves.
- Review a payment schedule for the home they picked.

| The plan | The view |
|---|---|
| ![The ninth floor plan](docs/2-plan.jpg) | ![The view through the arches](docs/4-view.jpg) |

## How it is built

Plain HTML, CSS and JavaScript modules with [three.js](https://threejs.org). No framework and no build step.

- `world.js` builds the whole scene in code: tower, terrain, sea, sky and furniture. There are no 3D model files to download.
- `app.js` connects the scroll, the residence picker, the sun and the payments to the scene.
- `index.html` holds the content, so the page can be read before the 3D arrives.
- With reduced motion turned on in the system, the page respects it.

Run it with any static server:

```bash
npx serve .
```

## Checked and not checked

Checked in Chromium at desktop, tablet and phone sizes. Not yet measured on a physical phone.

## Credits and use

Designed and directed by Yilmar Bedoya, built with AI-assisted development. The code is public to be read as a portfolio piece; ask before reusing the design.
