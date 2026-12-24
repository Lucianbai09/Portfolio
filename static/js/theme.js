/* Theme button: cycles light -> brown -> dark and remembers the choice
   (the inline script at the top of <body> in base.html restores it).
   Where the browser has view transitions, the new theme spreads out from the
   button in a growing circle; elsewhere, or with reduced motion, it swaps at once.
   So does a scrolled phone or tablet: the circle works on a picture of the
   screen, which goes wrong there. Android slides its address bar back in over
   the navbar, and Safari's picture can miss the navbar altogether */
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

    let growing = false;    // clicked again mid-circle, the new colors just show up inside it
    button.addEventListener('click', () => {
        if (!document.startViewTransition || growing
            || matchMedia('(prefers-reduced-motion: reduce)').matches
            || (scrollY > 0 && matchMedia('(hover: none)').matches)) {
            nextTheme();
            return;
        }
        const r = button.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        growing = true;
        const transition = document.startViewTransition(nextTheme);
        transition.ready.then(() => {
            root.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
            );
        });
        transition.finished.finally(() => growing = false);
    });

    // a page loaded ahead of time (prerendered on hover, see base.html) or
    // brought back by the Back button can miss a theme picked since: catch up
    // as it's shown
    function applySaved() {
        const saved = localStorage.getItem('theme');
        setTheme(THEMES.includes(saved) ? saved : '');
    }
    document.addEventListener('prerenderingchange', applySaved);
    addEventListener('pageshow', e => { if (e.persisted) applySaved(); });
})();
