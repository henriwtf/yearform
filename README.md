<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/ring-dark.svg">
  <img src="examples/ring-light.svg" alt="My last year on GitHub as a ring, one bar per day" width="100%">
</picture>

# yearform

Draws your last year on GitHub as a ring, one bar per day. The more you did on a day, the taller the bar.

Almost all of my code is private, so my profile was basically some green squares and a "trust me". It's still a "trust me", but now it looks better. The first version was a knot. We don't talk about the knot.

**[Try it with your name](https://henriwtf.github.io/yearform/)**. You can pick the colours there, and the page writes the two files below for you.

## Put it on your profile

You need the repository that is called exactly like you. Add this file to it as `.github/workflows/yearform.yml`:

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

Then open Actions and start it once by hand. After that it runs every night and puts the new pictures on a branch called `yearform`. That branch only ever has one commit, so nothing piles up.

In your README you show them like this, with your name instead of `YOU`:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/YOU/YOU/yearform/yearform-dark.svg">
  <img src="https://raw.githubusercontent.com/YOU/YOU/yearform/yearform-light.svg" alt="My year on GitHub" width="100%">
</picture>
```

## Other shapes

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/shapes-dark.svg">
  <img src="examples/shapes-light.svg" alt="The same year as an infinity sign, a spiral, a river and a skyline" width="100%">
</picture>

In `skyline` every row is a weekday, like in the calendar on GitHub.

## Colours

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/colors-dark.svg">
  <img src="examples/colors-light.svg" alt="The ring in green, blue, pink, gold, grey and in three colours of my own" width="100%">
</picture>

The red one at the top is called `ember`. For your own colours, write two to eight of them from quiet to busy.

## Everything you can set

```yaml
with:
  shape: ring             # infinity, spiral, river, skyline
  colors: ember           # github, ocean, sakura, gold, mono or "#e9e2d5,#ee2f0d"
  text: "#c9b79c"         # without it, the text fits dark and light mode
  background: "#16130f"   # without it, there is no background
  labels: false           # no months and no record day
  stats: false            # no numbers below
```

It also runs on your computer, without installing anything but Node. This writes the two pictures into the folder you're in:

```bash
npx github:henriwtf/yearform torvalds --shape spiral --colors ocean
```

Here you switch things off with `--no-labels`, `--no-stats` and `--no-animation`.

## What it counts

It counts what GitHub counts. If you show private contributions on your profile, they're in there too, but only how many, never where. Languages show up once you have 50 public commits in the year. Below that you'd only find out in which language I last fixed a typo.

On your computer it only reads the public calendar. Set `GITHUB_TOKEN` if you also want pull requests, stars and languages. The action has a token anyway.

## How it works

The days are cut along a line, with a small gap between them, so they never run into each other, not even in a tight curve. The computer then checks for every pair which one stands in front, and for every bar whether another one keeps the sun off it.

The bars were the easy part. The hard part was writing "Oct" next to October, because every year has its gaps somewhere else. Each month looks for a free spot that is closer to its own days than to any other month. The tests try that with quiet years, full years and one with a single day in it.

There are no dependencies. A new shape is about one line in [`src/shapes.js`](src/shapes.js), so if you have a good one, send it to me. Just no knots.
