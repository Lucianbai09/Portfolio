/* Loading skeletons (looks: "loading skeletons" in style.css, 8. motion).
   - Drawings (box outlines and fills, doodles, the memories box frames):
     if they haven't all arrived 100ms after the page is in, html.skeleton
     turns every drawn box into a soft blank box until they have, instead of
     the page showing up half drawn. Quicker loads never see it.
   - Photos: img.skeleton shimmers until that photo has loaded.
   carousel.js does the same for the Spotify players (.spotify-card.skeleton).
   Runs at the end of <body>; the checks wait for the page's own scripts */
(() => {
    const root = document.documentElement;

    function watchImage(img) {
        if (img.complete) return;
        img.classList.add('skeleton');
        const done = () => img.classList.remove('skeleton');
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
    }

    // every image file the drawn things on screen use, url -> whether CSS
    // fetches it as a mask
    function drawings() {
        const files = new Map();
        const add = (value, mask) => {
            for (const m of value.matchAll(/url\(\s*['"]?([^'")]+)/g)) files.set(m[1], mask);
        };
        document.querySelectorAll('.sketch-box, .doodle, .timeline-card-box').forEach(el => {
            if (!el.getClientRects().length) return; // not shown at this screen size
            const style = getComputedStyle(el);
            add(style.getPropertyValue('--sketch-stroke'), true);
            add(style.getPropertyValue('--sketch-fill'), true);
            add(style.getPropertyValue('--doodle'), true);
            add(el.style.backgroundImage, false); // memories box frames (timeline.js)
        });
        return files;
    }

    // asks the same way the CSS does (masks are fetched in CORS mode), so it
    // shares the CSS's download instead of making a second one
    const load = (url, mask) => new Promise(resolve => {
        const img = new Image();
        if (mask) img.crossOrigin = 'anonymous';
        img.onload = img.onerror = resolve;
        img.src = url;
    });

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('img').forEach(watchImage);

        const showing = setTimeout(() => root.classList.add('skeleton'), 100);
        const finish = () => {
            clearTimeout(showing);
            root.classList.remove('skeleton');
        };
        Promise.all([...drawings()].map(([url, mask]) => load(url, mask))).then(finish);
        setTimeout(finish, 8000); // a drawing that never answers can't keep it up
    });
})();
