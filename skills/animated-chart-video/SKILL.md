---
name: animated-chart-video
description: Makes an animated chart video from a CSV with HyperFrames. Draws a bar chart, a line chart or a bar chart race where every frame is calculated from the data, with the title, the source and one highlighted series on screen. Use for "make an animated chart", "chart video from this CSV", "bar chart race", "animate this data", "data video" or "turn these numbers into a video".
---

# Animated chart video

A `chart.json` names the CSV, the columns and the title. `build.mjs` draws the chart and renders it. `<skill>` is this folder.

## Setup, once

Needs Node 22+ and `ffmpeg`. Nothing to install: HyperFrames runs through `npx`.

## Steps

1. **Read the CSV** and ask what the video must show, where the data comes from and where it will be published (16:9, 9:16 or 1:1). Never invent, fill in or round data to fit a story.
2. **Pick the chart**: `bar` to compare up to 12 values, `line` for up to 6 series over time, `race` for a ranking that changes over time.
3. **Write `chart.json`** next to the CSV (start from `examples/`). The title says what the data shows, and only that. Highlight one series.
4. **Build**: `node <skill>/scripts/build.mjs chart.json --check`. It prints the final values on screen: compare them with the CSV.
5. **Render**: add `--render`. The file is `video/chart.mp4`. Look at a few frames before handing it over.

Never publish the video. The user does.

## chart.json

| Field | What it is |
| --- | --- |
| `type` | `bar`, `line` or `race` |
| `data` | Path to the CSV, from this file |
| `x` | Column with the labels or periods, already in order |
| `y` | `bar` only: column with the values |
| `series` | `line` and `race`: columns to draw; all of them by default |
| `title`, `subtitle`, `source` | Text on screen; `title` and `source` are required |
| `highlight` | Bar or series in the accent color |
| `decimals`, `prefix`, `suffix` | How numbers are written |
| `sort` | `bar` only: `false` keeps the order of the CSV |
| `top` | `race` only: how many bars show, 8 by default |
| `seconds`, `hold` | Length of the animation, and of the still at the end |
| `format` | `16:9` (default), `9:16` or `1:1` |
| `brand` | `background`, `surface`, `ink`, `muted`, `accent` as `#RRGGBB`, and `font` |

`line` and `race` need one row per period and one column per series. Between two periods the values shown are interpolated. Charts start at zero, so negative values stop the build. The video is silent.
