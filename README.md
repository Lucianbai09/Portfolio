# Lucian Bai portfolio

Personal portfolio website built with Flask (Jinja2), HTML, CSS, and JavaScript.

## Run locally

```
pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5000 in your browser.

## Structure

- `data.py`: all the content (timeline entries, carousel cards)
- `app.py`: the routes that render it
- `templates/`: `base.html` (navbar, footer, shared macros) and one template per page
- `static/css/style.css`: one stylesheet in layers: tokens, base, drawn art, frame, then each page, then breakpoints
- `static/js/`: on every page `theme.js`, `brand.js` (navbar easter egg), `skeleton.js` (loading shapes) and `rubberband.js` (phone overscroll), plus one script per page: `sprites.js` (home), `timeline.js` (memories), `carousel.js` (identity)
- `static/svgs/`: the hand-drawn Excalidraw boxes, each `Name.svg` paired with a `Name-fill.svg`

## Deploy

Hosted on [Vercel](https://vercel.com) — `vercel.json` routes `/static/*` to the CDN
and everything else to the Flask app. Push to `main` to deploy.
