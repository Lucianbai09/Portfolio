/* Memories page: the sidebar (active link follows the scroll, Timeline /
   Present tabs, kept vertically centered) and the drawn boxes that open on
   hover or click */
(() => {
    const items = [...document.querySelectorAll('.timeline-item')];
    const navLinks = document.querySelectorAll('.timeline-nav-link');
    const nav = document.querySelector('.timeline-nav');

    /* ---- sidebar ---- */

    const linksFor = id => document.querySelectorAll(`.timeline-nav-link[data-target="${id}"]`);

    function scrollToItem(id) {
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    let activeId;
    function setActive(id) {
        if (id === activeId) return;
        activeId = id;
        navLinks.forEach(link => link.classList.remove('active'));
        linksFor(id).forEach(link => {
            link.classList.add('active');
            reveal(link);
        });
    }

    // scroll the link's list (never the page) just enough to show it,
    // bringing the year heading along when the link starts a year
    function reveal(link) {
        const list = link.parentElement;
        if (list.hidden) return;
        const prev = link.previousElementSibling;
        const head = prev && prev.classList.contains('timeline-nav-year-link') ? prev : link;
        const base = list.getBoundingClientRect().top - list.scrollTop; // rect -> list content y
        const top = head.getBoundingClientRect().top - base;
        const bottom = link.getBoundingClientRect().bottom - base;
        if (top < list.scrollTop) {
            list.scrollTo({ top, behavior: 'smooth' });
        } else if (bottom > list.scrollTop + list.clientHeight) {
            list.scrollTo({ top: bottom - list.clientHeight, behavior: 'smooth' });
        }
    }

    // active = the last item whose top has crossed a line 35% down the
    // viewport; items too low to ever reach it share the last stretch of scroll
    function updateActive() {
        if (!items.length) return;
        const vh = innerHeight, sy = scrollY;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
        const trigger = vh * 0.35;
        const tops = items.map(el => el.getBoundingClientRect().top + sy);

        let firstUnreachable = tops.findIndex(top => top > maxScroll + trigger);
        if (firstUnreachable < 0) firstUnreachable = tops.length;

        let idx = 0;
        for (let i = 0; i < firstUnreachable; i++) {
            if (tops[i] <= sy + trigger) idx = i;
        }

        if (firstUnreachable < tops.length && firstUnreachable > 0) {
            const last = firstUnreachable - 1;
            const scrollAtLast = tops[last] - trigger;
            if (sy > scrollAtLast) {
                const span = maxScroll - scrollAtLast;
                const steps = tops.length - last;
                const progress = span > 0 ? Math.min(1, (sy - scrollAtLast) / span) : 1;
                idx = last + Math.min(Math.floor(progress * steps), steps - 1);
            }
        }
        setActive(items[idx].id);
    }

    // centered in the viewport, but never up under the sticky navbar; the
    // list may have changed height (resize, tab switch), so re-show the link
    function centerNav() {
        nav.style.top = Math.max(90, (innerHeight - nav.offsetHeight) / 2) + 'px';
        linksFor(activeId).forEach(reveal);
    }

    function showTab(tab) {
        document.getElementById('tab-timeline').hidden = tab !== 'timeline';
        document.getElementById('tab-present').hidden = tab !== 'present';
        document.querySelectorAll('.timeline-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        nav.classList.toggle('present-tab', tab === 'present'); // swaps the drawn box
        centerNav();
    }

    navLinks.forEach(link => {
        const id = link.dataset.target;
        link.addEventListener('click', e => {
            e.preventDefault();
            setActive(id);
            scrollToItem(id);
        });
        link.addEventListener('mouseenter', () => linksFor(id).forEach(l => l.classList.add('hover-highlight')));
        link.addEventListener('mouseleave', () => linksFor(id).forEach(l => l.classList.remove('hover-highlight')));
    });
    document.querySelectorAll('.timeline-nav-year-link').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            scrollToItem(link.getAttribute('href').slice(1));
        });
    });
    document.querySelectorAll('.timeline-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => showTab(btn.dataset.tab));
    });
    addEventListener('scroll', updateActive, { passive: true });
    addEventListener('resize', centerNav);
    updateActive();
    centerNav();

    /* ---- drawn boxes: the shut box grows to full size, then its two flaps
       swing open toward you. Closing is the same played backwards, and a
       box turned around midway reverses from wherever it is ---- */

    const GROW_MS = 200, FLAP_MS = 300;      // grow, then swing
    const TOTAL = GROW_MS + FLAP_MS, G = GROW_MS / TOTAL;
    // a flap turns its back (and is gone) at atan(750px perspective / 150px
    // half box) = ~79deg, so the swing ends just past that
    const FLAP_DEG = 82;
    const SPRING = 'cubic-bezier(0.34, 1.45, 0.64, 1)';   // grows a touch past full size
    const RISE = 'cubic-bezier(0.34, 1, 0.64, 1)';        // the same without the overshoot
    const SWING = 'cubic-bezier(0.45, 0, 0.55, 1)';
    const calm = matchMedia('(prefers-reduced-motion: reduce)');

    // the flap drawing in each theme (style.css picks it): ready before a switch
    for (const suffix of ['', '-light', '-dark']) new Image().src = `/static/svgs/Boxframe1${suffix}.svg`;

    // one box's open/close, as animations from shut (0) to open (TOTAL)
    function build(card) {
        const opt = { duration: TOTAL, fill: 'both' };
        const hold = (from, to, easing) => [from, { ...from, offset: G, easing }, to];
        const swing = deg => hold({ transform: 'rotateX(0deg)' }, { transform: `rotateX(${deg}deg)` }, SWING);
        const fade = [{ opacity: 1 }, { opacity: 1, offset: G + (1 - G) * 0.85 }, { opacity: 0 }];
        const [top, bottom] = card.querySelectorAll('.timeline-flap');
        return [
            card.animate([{ transform: 'scale(0.4)', easing: SPRING }, { transform: 'scale(1)', offset: G }, { transform: 'scale(1)' }], opt),
            // the space it takes keeps pace, minus the bounce, so the page below doesn't wobble
            card.animate([{ marginBottom: '-180px', easing: RISE }, { marginBottom: '0px', offset: G }, { marginBottom: '0px' }], opt),
            top.animate(swing(FLAP_DEG), opt),
            bottom.animate(swing(-FLAP_DEG), opt),
            top.animate(fade, opt),
            bottom.animate(fade, opt),
        ];
    }

    // a closing box shortens the page; scrolled to the bottom, the browser
    // would drag everything (background too) down to the new end. Hold the
    // height instead, and give it back once the freed space is off screen
    const timeline = document.querySelector('.timeline');
    const lastItem = items[items.length - 1];
    function holdHeight() {
        timeline.style.minHeight = `${timeline.offsetHeight}px`;
    }
    function releaseHeight() {
        if (!timeline.style.minHeight) return;
        const end = lastItem.getBoundingClientRect().bottom   // where the timeline would end
            + parseFloat(getComputedStyle(lastItem).marginBottom)
            + parseFloat(getComputedStyle(timeline).paddingBottom);
        const freed = timeline.getBoundingClientRect().bottom - end;
        const below = document.documentElement.scrollHeight - scrollY - innerHeight;
        if (freed <= below + 1) timeline.style.minHeight = '';
    }
    addEventListener('scroll', releaseHeight, { passive: true });

    const boxes = [...document.querySelectorAll('.timeline-card')].map(card => {
        let pinned = false; // opened by a click, so hover won't close it
        let open = false;
        let anims = null;   // while moving

        // at rest: the classes hold the end state, the animations go
        function settle() {
            card.classList.toggle('box-open', open);
            card.classList.remove('box-moving');
            if (anims) anims.forEach(a => a.cancel());
            anims = null;
            releaseHeight();
        }

        function animate(opening, hold = true) {
            if (open === opening) return;
            open = opening;
            if (!opening && hold) holdHeight();
            if (calm.matches) { settle(); return; }
            if (!anims) {
                anims = build(card);
                if (!opening) anims.forEach(a => { a.currentTime = TOTAL; });
                card.classList.add('box-moving');
            }
            anims.forEach(a => { a.playbackRate = opening ? 1 : -1; a.play(); });
            const moving = anims;
            Promise.all(moving.map(a => a.finished)).then(() => {
                // not if it has been turned around again since
                if (anims === moving && moving.every(a => a.playState === 'finished')) settle();
            }, () => {});
        }

        card.addEventListener('mouseenter', () => { if (!pinned) animate(true); });
        card.addEventListener('mouseleave', () => { if (!pinned) animate(false); });
        card.addEventListener('click', e => {
            if (e.target.closest('a[href]')) {
                // the image link only works once the box is fully open; while
                // it's shut (or on its way) the click opens the box instead.
                // A phone tap fires mouseenter right before click, so `open`
                // is already true then: it has to be at rest too
                if (open && !anims) return; // the link opens; the box stays
                e.preventDefault();
                pinned = true;
                animate(true);
                return;
            }
            pinned = !pinned;
            animate(pinned);
        });

        return {
            isOpen: () => open,
            setOpen(o) { pinned = o; animate(o, false); },
        };
    });

    // the title opens every box, or closes them all when they're all open
    document.querySelector('.memories-title').addEventListener('click', () => {
        const openAll = boxes.some(box => !box.isOpen());
        timeline.style.minHeight = ''; // too big a change to hold: let the page settle
        boxes.forEach(box => box.setOpen(openAll));
    });
})();
