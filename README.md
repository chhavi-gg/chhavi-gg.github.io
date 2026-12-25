# chhavi-gg.github.io

[![Projects standing up one by one on a floor of dots](preview.gif)](https://chhavi-gg.github.io/)

My front page: **[chhavi-gg.github.io](https://chhavi-gg.github.io/)**. Click the floor to place a project, then click the project to open it. It works like placing something in a room with AR.

## How it works

The whole floor is one file, [floor.js](floor.js), made with [three.js](https://threejs.org).

1. A line goes from your pointer into the scene, and a target sits where it meets the floor.
2. A click puts the next project there and sends a ripple through the dots.
3. It draws only while something moves, so it's gentle on your battery.

If a browser can't show 3D, the floor is hidden and the same projects are listed below it.

## Run it yourself

```bash
python -m http.server
```

Open http://localhost:8000.

[MIT licence](LICENSE)
