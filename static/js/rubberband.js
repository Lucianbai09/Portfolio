/* Phones: pulling up past the bottom of the page stretches it a little,
   less the further it goes, and it springs back when let go; a fling into
   the bottom bounces the same way. The top is left to the browser, for
   pull-to-refresh. iPhones and iPads already bounce natively, so this stays
   off there. Gestures inside an inner scroller, sideways swipes and moves
   something else has claimed (holding the hero's pokemon) are left alone. */
(() => {
    const touchScreen = matchMedia('(hover: none) and (pointer: coarse)').matches;
    const iOS = CSS.supports('-webkit-touch-callout', 'none');
    if (!touchScreen || iOS || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const root = document.documentElement;
    const maxScroll = () => root.scrollHeight - innerHeight;
    const atBottom = () => scrollY >= maxScroll() - 1;

    // the browser's own overscroll (Android's stretch) would stack with this
    // at the bottom, but turning it off for the page turns off pull-to-refresh
    // too: so it's off only in the lower half of the page
    let nativeOff = null;
    function nativeOverscroll() {
        const off = scrollY > 0 && scrollY > maxScroll() / 2;
        if (off !== nativeOff) root.style.overscrollBehaviorY = (nativeOff = off) ? 'none' : '';
    }
    nativeOverscroll();

    // what moves: the page and footer (the navbar is stuck to the top of the
    // screen down there, so it stays put)
    const movers = () => [...document.querySelectorAll('body > .page, body > .footer')];

    // the classic rubber band: gives easily at first, then less and less.
    // pull: finger travel up past the bottom (px); the page moves up by less
    const K = 0.55;
    const stretch = (pull) => -(1 - 1 / (pull * K / innerHeight + 1)) * innerHeight;
    const unstretch = (offset) => (1 / (1 - Math.min(-offset / innerHeight, 0.9)) - 1) * innerHeight / K;

    let pull = 0;
    let springs = [];           // running spring-backs / bounces

    function place(offset) {
        for (const el of movers()) el.style.translate = offset ? `0 ${offset.toFixed(1)}px` : '';
    }

    // let go: back to rest, a touch past it and settling
    function release() {
        const offset = stretch(pull);
        pull = 0;
        place(0);
        if (offset) springs = movers().map((el) => el.animate({ translate: [`0 ${offset}px`, '0 0'] },
            { duration: 500, easing: 'cubic-bezier(.3, 1.3, .55, 1)' }));
    }

    // a fling arriving at the bottom: carries on a little past it, then back
    function bounce(offset) {
        springs = movers().map((el) => el.animate([
            { translate: '0 0', easing: 'cubic-bezier(.2, .7, .4, 1)' },
            { translate: `0 ${offset}px`, offset: 0.3, easing: 'cubic-bezier(.4, 0, .4, 1)' },
            { translate: '0 0' },
        ], { duration: 600 }));
    }

    // a finger landing mid-spring catches the page where it is
    function catchSpring() {
        if (!springs.some((a) => a.playState === 'running')) return 0;
        const t = getComputedStyle(document.querySelector('body > .page')).translate;
        const offset = t === 'none' ? 0 : parseFloat(t.split(' ')[1] || '0');
        springs.forEach((a) => a.cancel());
        springs = [];
        place(offset);
        return offset;
    }

    function inScroller(el) {
        for (; el && el !== document.body; el = el.parentElement) {
            const oy = getComputedStyle(el).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return true;
        }
        return false;
    }

    // per touch: null until its first real move says whose it is; 'mine'
    // (began as a pull at the bottom: this script has it, every move
    // cancelled so the page doesn't also scroll), 'scroll' (the browser's,
    // though scrolling into the bottom and on still stretches) or 'off'
    let mode = null, touching = false, x0 = 0, y0 = 0, lastY = 0;

    addEventListener('touchstart', (e) => {
        touching = true;
        if (e.touches.length > 1) {             // a pinch
            mode = 'off';
            if (pull) release();
            return;
        }
        const t = e.touches[0];
        x0 = t.clientX;
        y0 = lastY = t.clientY;
        mode = inScroller(e.target) ? 'off' : null;
        const caught = catchSpring();
        if (caught) {
            pull = unstretch(caught);
            mode = 'mine';
        }
    }, { passive: true });

    addEventListener('touchmove', (e) => {
        if (mode === 'off' || e.touches.length > 1) return;
        if (e.defaultPrevented) {               // claimed by something else
            mode = 'off';
            if (pull) release();
            return;
        }
        const t = e.touches[0], up = lastY - t.clientY;     // + while the finger moves up
        lastY = t.clientY;

        if (mode === null) {
            const dx = t.clientX - x0, upAll = y0 - t.clientY;
            if (Math.abs(dx) < 4 && Math.abs(upAll) < 4) return;
            if (Math.abs(dx) > Math.abs(upAll)) { mode = 'off'; return; }   // sideways
            if (!(upAll > 0 && atBottom())) { mode = 'scroll'; return; }
            mode = 'mine';
            pull = upAll;
        } else if (mode === 'mine') {
            if (pull + up <= 0) {
                // pushed back down past the edge: from here on it's a normal scroll
                pull = 0;
                place(0);
                mode = 'scroll';
                return;
            }
            pull += up;
        } else {                                // 'scroll'
            if (!pull) {
                if (!(up > 0 && atBottom())) return;
                pull = up;
            } else if (up >= 0) {
                pull += up;
            } else {
                // turning back: the browser scrolls this touch, so just let go
                release();
                mode = 'off';
                return;
            }
        }
        if (mode === 'mine' && e.cancelable) e.preventDefault();
        place(stretch(pull));
    }, { passive: false });

    function touchEnd(e) {
        if (e.touches.length) return;
        touching = false;
        mode = null;
        if (pull) release();
    }
    addEventListener('touchend', touchEnd, { passive: true });
    addEventListener('touchcancel', touchEnd, { passive: true });

    // flings: the speed a scroll arrives at the bottom with, finger already up
    let prevY = scrollY, prevT = performance.now(), v = 0, vBefore = 0;
    addEventListener('scroll', () => {
        nativeOverscroll();
        const now = performance.now(), y = scrollY, max = maxScroll();
        if (now - prevT > 100) {
            v = vBefore = 0;                    // after a pause: a jump, not a fling
        } else if (now > prevT) {
            vBefore = v;
            v = (y - prevY) / (now - prevT);    // px per ms, + is down the page
        }
        // the last step often stops short at the edge: take the faster
        const speed = Math.max(Math.abs(v), Math.abs(vBefore));
        if (!touching && !pull && speed > 0.6 && v > 0 && y >= max - 1 && prevY < max - 1)
            bounce(-Math.min(speed * 25, 60));
        prevY = y;
        prevT = now;
    }, { passive: true });
})();
