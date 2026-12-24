/* Theme button: cycles light -> brown -> dark and remembers the choice
   (the inline script at the top of <body> in base.html restores it).
   Where the browser has view transitions, the new theme spreads out from the
   button in a growing circle; elsewhere, or with reduced motion, it swaps at once */
(() => {
    const button = document.querySelector('.theme-toggle');
    const root = document.documentElement;
    const body = document.body;
    const THEMES = ['', 'brown', 'dark'];   // '' = light, no class

    const current = () => THEMES.find(t => t && body.classList.contains(t)) || '';
    function setTheme(theme) {
        body.classList.remove('brown', 'dark');
        if (theme) body.classList.add(theme);
    }

    function nextTheme() {
        const next = THEMES[(THEMES.indexOf(current()) + 1) % THEMES.length];
        setTheme(next);
        localStorage.setItem('theme', next);
    }

    button.addEventListener('click', () => {
        // clicked again mid-circle: the new colors just show up inside it
        if (!document.startViewTransition || root.classList.contains('theme-switching')
            || matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
        const want = THEMES.includes(saved) ? saved : '';
        if (want === current()) return;
        body.style.transition = 'none'; // straight to the new colors, no fade
        setTheme(want);
        getComputedStyle(body).color; // settle them before the fade comes back
        body.style.transition = '';
    }
    document.addEventListener('prerenderingchange', applySaved);
    addEventListener('pageshow', e => { if (e.persisted) applySaved(); });
})();
