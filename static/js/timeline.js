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

    /* ---- drawn boxes: 4 frames stepped in sync with the card's steps(3) scale ---- */

    const STEP_MS = 105; // 0.315s / 3 in style.css

    function frameUrl(f) {
        const theme = document.body.classList;
        // brown mode uses the original drawings
        const suffix = theme.contains('dark') ? '-dark' : theme.contains('brown') ? '' : '-light';
        return `/static/svgs/Boxframe${f}${suffix}.svg`;
    }
    for (const suffix of ['', '-light', '-dark']) { // preload every frame of every theme
        for (let f = 1; f <= 4; f++) new Image().src = `/static/svgs/Boxframe${f}${suffix}.svg`;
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
        const overlay = card.querySelector('.timeline-card-box');
        let pinned = false; // opened by a click, so hover won't close it
        let open = false;
        let timers = [];

        function setFrame(f) {
            overlay.style.backgroundImage = `url('${frameUrl(f)}')`;
            card.dataset.frame = f;
            card.classList.toggle('lid-closed', f === 1);
        }

        function animate(opening, hold = true) {
            if (open === opening) return;
            open = opening;
            timers.forEach(clearTimeout);
            if (!opening && hold) holdHeight();
            card.classList.toggle('box-open', opening);
            card.classList.add('box-art');
            // 0 = fully open: hide the drawing, show the real card
            const seq = opening ? [2, 3, 4, 0] : [4, 3, 2, 1];
            timers = seq.map((f, i) => setTimeout(() => {
                if (f) setFrame(f);
                else card.classList.remove('box-art');
            }, i * STEP_MS));
            timers.push(setTimeout(releaseHeight, seq.length * STEP_MS));
        }

        setFrame(1);
        card.classList.add('box-art');
        card.addEventListener('mouseenter', () => { if (!pinned) animate(true); });
        card.addEventListener('mouseleave', () => { if (!pinned) animate(false); });
        card.addEventListener('click', e => {
            if (e.target.closest('a[href]')) return; // the image link opens; the box stays
            pinned = !pinned;
            animate(pinned);
        });

        return {
            isOpen: () => open,
            setOpen(o) { pinned = o; animate(o, false); },
            repaint() { if (card.classList.contains('box-art')) setFrame(+card.dataset.frame); },
        };
    });

    // theme change: redraw the frames that are showing
    new MutationObserver(() => boxes.forEach(box => box.repaint()))
        .observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // the title opens every box, or closes them all when they're all open
    document.querySelector('.memories-title').addEventListener('click', () => {
        const openAll = boxes.some(box => !box.isOpen());
        timeline.style.minHeight = ''; // too big a change to hold: let the page settle
        boxes.forEach(box => box.setOpen(openAll));
    });
})();
