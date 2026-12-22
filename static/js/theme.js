/* Theme button: cycles light -> brown -> dark and remembers the choice
   (the inline script at the top of <body> in base.html restores it).
   Where the browser has view transitions, the new theme spreads out from the
   button in a growing circle; elsewhere, or with reduced motion, it swaps at once */
(() => {
    const button = document.querySelector('.theme-toggle');
    const root = document.documentElement;

    function nextTheme() {
        const modes = ['', 'brown', 'dark'];
        const body = document.body.classList;
        const current = body.contains('dark') ? 'dark' : body.contains('brown') ? 'brown' : '';
        const next = modes[(modes.indexOf(current) + 1) % modes.length];
        body.remove('brown', 'dark');
        if (next) body.add(next);
        localStorage.setItem('theme', next);
    }

    button.addEventListener('click', () => {
        if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            nextTheme();
            return;
        }
        const r = button.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        // .theme-switching (style.css, 8. motion) turns off color transitions so the
        // new snapshot is already final, and keeps the navbar inside the circle
        root.classList.add('theme-switching');
        const transition = document.startViewTransition(nextTheme);
        transition.ready.then(() => {
            root.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
            );
        });
        transition.finished.finally(() => root.classList.remove('theme-switching'));
    });

    // a page loaded ahead of time (prerendered on hover, see base.html) or
    // brought back by the Back button can miss a theme picked since: catch up
    // as it's shown
    function applySaved() {
        const saved = localStorage.getItem('theme');
        const want = saved === 'brown' || saved === 'dark' ? saved : '';
        const body = document.body;
        if (want === (body.classList.contains('dark') ? 'dark' : body.classList.contains('brown') ? 'brown' : '')) return;
        body.style.transition = 'none'; // straight to the new colors, no fade
        body.classList.remove('brown', 'dark');
        if (want) body.classList.add(want);
        getComputedStyle(body).color; // settle them before the fade comes back
        body.style.transition = '';
    }
    document.addEventListener('prerenderingchange', applySaved);
    addEventListener('pageshow', e => { if (e.persisted) applySaved(); });
})();
