<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/ring-dark.svg">
  <img src="examples/ring-light.svg" alt="My year on GitHub as a ring of 368 bars" width="100%">
</picture>

# yearform

Your year on GitHub as a sculpture. Every piece is one day. The more you did, the taller and stronger in colour it gets.

**[Try it with your name and pick your colours](https://henriwtf.github.io/yearform/)**

## Shapes

The one above is `ring`. There are four more:

<table>
<tr><td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/infinity-dark.svg"><img src="examples/infinity-light.svg" alt="infinity" width="100%"></picture><br><code>infinity</code> half a year in each loop</td><td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/spiral-dark.svg"><img src="examples/spiral-light.svg" alt="spiral" width="100%"></picture><br><code>spiral</code> two turns, today is at the outer end</td></tr>
<tr><td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/river-dark.svg"><img src="examples/river-light.svg" alt="river" width="100%"></picture><br><code>river</code> from left to right</td><td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/skyline-dark.svg"><img src="examples/skyline-light.svg" alt="skyline" width="100%"></picture><br><code>skyline</code> weeks and weekdays, like the calendar on GitHub</td></tr>
</table>

## Colours

The one above is `ember`. You can use one of these, or up to eight colours of your own, from quiet to busy:

<table>
<tr><td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/color-github-dark.svg"><img src="examples/color-github-light.svg" alt="github" width="100%"></picture><br><code>github</code></td><td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/color-ocean-dark.svg"><img src="examples/color-ocean-light.svg" alt="ocean" width="100%"></picture><br><code>ocean</code></td><td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/color-sakura-dark.svg"><img src="examples/color-sakura-light.svg" alt="sakura" width="100%"></picture><br><code>sakura</code></td></tr>
<tr><td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/color-gold-dark.svg"><img src="examples/color-gold-light.svg" alt="gold" width="100%"></picture><br><code>gold</code></td><td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/color-mono-dark.svg"><img src="examples/color-mono-light.svg" alt="mono" width="100%"></picture><br><code>mono</code></td><td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="examples/color-own-dark.svg"><img src="examples/color-own-light.svg" alt="#f3e3c3,#e08a5b,#6b2fa0" width="100%"></picture><br><code>#f3e3c3,#e08a5b,#6b2fa0</code></td></tr>
</table>

`text` and `background` can be set too. Without them the text fits GitHub's dark and light mode and the background is transparent.

## Put it on your profile

Add this file to the repository that has the same name as you, as `.github/workflows/yearform.yml`:

```yaml
name: yearform
on:
  schedule: [{ cron: "17 4 * * *" }]
  workflow_dispatch:
permissions: { contents: write }
jobs:
  draw:
    runs-on: ubuntu-latest
    steps:
      - uses: henriwtf/yearform@v1
        with:
          shape: ring
          colors: ember
      - name: Push the pictures to the branch "yearform"
        run: |
          cd dist && git init -q -b yearform && git add .
          git -c user.name=yearform -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "Update"
          git push -qf "https://x-access-token:${{ github.token }}@github.com/${{ github.repository }}" yearform
```

Start it once by hand under Actions. After that it runs every night. Then put this in your README and replace `YOU` with your name:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/YOU/YOU/yearform/yearform-dark.svg">
  <img src="https://raw.githubusercontent.com/YOU/YOU/yearform/yearform-light.svg" alt="My year on GitHub" width="100%">
</picture>
```

The branch only ever has one commit, so your history stays clean.

## Try it on your computer

```bash
npx github:henriwtf/yearform torvalds --colors "#f3e3c3,#e08a5b,#6b2fa0"
```

This writes `yearform-dark.svg` and `yearform-light.svg`. It needs Node 20.17 or newer and has no dependencies.

| Command | Action | |
|---|---|---|
| `--shape infinity` | `shape` | one of the shapes above |
| `--colors ocean` | `colors` | a name, or colours like `#e9e2d5,#ee2f0d` |
| `--text "#c9b79c"` | `text` | colour of the text |
| `--background "#16130f"` | `background` | colour of the background |
| `--no-labels` | `labels: false` | without months and record day |
| `--no-stats` | `stats: false` | only the shape |
| `--no-animation` | | don't grow the days one by one |
| `--out folder` | `out` | where the files go |

## Where the numbers come from

Without a token it reads the calendar on your public profile. With one (the action has it anyway) it also shows commits, pull requests, reviews, issues, stars and the languages of the repositories you committed to. Languages only appear from 50 commits on, because below that they don't say much.

Private work only counts if you show private contributions on your profile. You see how many there were, never where.

## How it works

A shape is a line on the ground, one row in [`src/shapes.js`](src/shapes.js). The days are cut along that line with a gap between them, so they can't run into each other, not even in tight curves. Two pieces that cover each other in the picture are compared one by one to find out which stands in front. Sunlight is traced from every piece to the sun, so tall days throw a shadow on the ones behind them.

The labels look for free space, because every year looks different. A month always ends up closest to its own days. The tests check the gaps, the order and the labels for every shape.

If you have an idea for another shape, send it.
