/* Navbar easter egg: hovering the name and tagline (or tabbing onto them)
   scribbles them out with a pen and writes them in Chinese, the name first;
   leaving scribbles them back to English. Changing course mid-scribble undoes
   it. A pointer still on them across a page change (clicking the name) keeps
   the Chinese. Reduced motion: a plain fade instead. */
(() => {
    const brand = document.querySelector('.nav-brand');
    if (!brand) return;

    const SVG = 'http://www.w3.org/2000/svg';
    const STAGGER_MS = 250;            // the tagline follows the name
    // the pen's pace: a base plus a little per pixel, so the longer line
    // takes longer rather than going faster (about 0.5s for either)
    const scribbleMs = (w) => 300 + 1.6 * w;
    const HOLD_MS = 100;               // the crossed-out line stays a moment
    const FADE_MS = 160, WRITE_MS = 380;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');

    // a fast back-and-forth pen scribble across a w x h line of text, new
    // each time: straight strokes leaning forward, the turns rounded off
    function scribblePath(w, h) {
        const top = h * 0.24, bot = h * 0.8, jitter = h * 0.06, step = h * 0.24;
        const pts = [];
        let up = Math.random() < 0.5;
        for (let x = -3; x < w + 3; x += step * (0.75 + Math.random() * 0.5), up = !up)
            pts.push([x + (up ? step * 0.35 : 0), (up ? top : bot) + (Math.random() - 0.5) * 2 * jitter]);
        pts.push([w + 3, up ? top : bot]);

        const xy = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
        const toward = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        let d = `M${xy(pts[0])}`;
        for (let i = 1; i < pts.length - 1; i++)
            d += ` L${xy(toward(pts[i], pts[i - 1], 0.3))} Q${xy(pts[i])} ${xy(toward(pts[i], pts[i + 1], 0.3))}`;
        return d + ` L${xy(pts[pts.length - 1])}`;
    }

    // the path is measured as length 1: one dash that long, drawn in by
    // sliding it from just before the path's start (the gap, longer than the
    // path, keeps a round pen cap from showing as a dot there)
    const HIDDEN = 1.05;

    function scribbleOver(el, thickness) {
        // letter-spacing also trails the last character: leave that out
        const w = el.offsetWidth - (parseFloat(getComputedStyle(el).letterSpacing) || 0);
        const h = el.offsetHeight;
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('class', 'flip-scribble');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('width', w);
        svg.setAttribute('height', h);
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', scribblePath(w, h));
        path.setAttribute('pathLength', '1');
        path.setAttribute('stroke-dasharray', '1 2');
        path.setAttribute('stroke-dashoffset', HIDDEN);
        path.setAttribute('stroke-width', thickness);
        svg.append(path);
        el.append(svg);
        return { path, w };
    }

    const done = (anim) => anim.finished.catch(() => {});

    // one line (name or tagline) and the language it shows
    function line(el) {
        const langs = { en: el.querySelector('.flip-en'), zh: el.querySelector('.flip-zh') };
        const thickness = el.classList.contains('nav-name') ? 2.2 : 1.5;
        let shown = 'en', want = 'en', busy = false, draw = null;

        async function run() {
            busy = true;
            while (want !== shown) {
                const from = langs[shown], next = shown === 'en' ? 'zh' : 'en', to = langs[next];

                // the pen scribbles the shown language out (set() can reverse it)
                if (!calm.matches) {
                    const { path, w } = scribbleOver(from, thickness);
                    draw = path.animate({ strokeDashoffset: [HIDDEN, 0] },
                        { duration: scribbleMs(w), easing: 'cubic-bezier(.25, .1, .75, .9)', fill: 'forwards' });
                    await done(draw);
                    draw = null;
                    if (want === shown) {           // undone: nothing changes
                        path.parentNode.remove();
                        break;
                    }
                }

                // it fades, and the other language writes itself in, left to right
                from.style.opacity = '0';
                await done(from.animate({ opacity: [1, 0] }, calm.matches ? 200
                    : { duration: FADE_MS, delay: HOLD_MS, fill: 'backwards' }));
                from.querySelector('.flip-scribble')?.remove();
                to.style.opacity = '1';
                await done(calm.matches
                    ? to.animate({ opacity: [0, 1] }, 200)
                    : to.animate({ clipPath: ['inset(-30% 100% -30% -8px)', 'inset(-30% -8px -30% -8px)'] },
                        { duration: WRITE_MS, easing: 'ease-out' }));
                shown = next;
            }
            busy = false;
        }

        return {
            set(lang) {
                want = lang;
                if (draw) {                         // mid-scribble: carry on, or undo it
                    if ((draw.playbackRate > 0) !== (want !== shown)) draw.reverse();
                } else if (!busy) {
                    run();
                }
            },
            // straight to a language, no animation (after a page change)
            jump(lang) {
                if (busy) return;
                shown = want = lang;
                langs.en.style.opacity = lang === 'en' ? '1' : '0';
                langs.zh.style.opacity = lang === 'zh' ? '1' : '0';
            },
        };
    }

    const name = line(brand.querySelector('.nav-name'));
    const tagline = line(brand.querySelector('.nav-tagline'));
    let hovered = false, focused = false, timer;

    function update() {
        const lang = hovered || focused ? 'zh' : 'en';
        clearTimeout(timer);
        name.set(lang);
        timer = setTimeout(() => tagline.set(lang), STAGGER_MS);
        try { sessionStorage.setItem('brand-zh', hovered ? '1' : ''); } catch {}
    }

    brand.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;  // a tap just goes home
        hovered = true;
        update();
    });
    brand.addEventListener('pointerleave', () => {
        if (!hovered) return;
        hovered = false;
        update();
    });
    brand.addEventListener('focus', () => {
        if (!brand.matches(':focus-visible')) return;
        focused = true;
        update();
    });
    brand.addEventListener('blur', () => {
        if (!focused) return;
        focused = false;
        update();
    });

    // the pointer was on it as the last page left (or as this one was left
    // for the back/forward cache): start in Chinese, and let the first move
    // say whether it is still there
    function restore() {
        let wasOn = false;
        try { wasOn = sessionStorage.getItem('brand-zh') === '1'; } catch {}
        if (wasOn && !hovered) {
            hovered = true;
            name.jump('zh');
            tagline.jump('zh');
        }
        if (hovered) {
            addEventListener('pointermove', (e) => {
                if (hovered && !brand.contains(e.target)) {
                    hovered = false;
                    update();
                }
            }, { once: true });
        }
    }

    // a prerendered page runs this before it is shown: wait until it is
    if (document.prerendering) document.addEventListener('prerenderingchange', restore, { once: true });
    else restore();
    addEventListener('pageshow', (e) => { if (e.persisted) restore(); });
})();
