/* Home hero: six pokemon wander inside the drawn box (hit-tested against its
   actual shape). When the mouse comes in (or on a quick tap) they notice:
   nearest first, each stops, hops and pops a "!", facing the pointer for a
   moment. Press and hold the hero (mouse, or a still touch) to call them:
   they sit in a ring around the pointer facing forward, and wander off
   again on release */
(() => {
    const hero = document.querySelector('.hero.sketch-box');
    if (!hero || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const MONS = ['venusaur', 'jolteon', 'gengar', 'lucario', 'latios', 'lapras'];
    const DIRS = ['front', 'back', 'left', 'right'];
    const INSET = 10;              // .hero.sketch-box --sketch-inset in style.css
    const MARGIN = 10, STEP = 8;   // gap kept from the line; perimeter sample step

    // 2x desktop, 1.5x phones (whole device px at 2-3x dpr)
    const scaleNow = () => (matchMedia('(max-width: 768px)').matches ? 1.5 : 2);

    let W, H, alpha, aw, ah;
    const mons = [];

    /* ---- the box shape ---- */

    const shapes = {
        fill: new Image(), stroke: new Image(),
        mFill: new Image(), mStroke: new Image(),
    };

    // rasterize the drawing at hero size; alpha > 127 = inside
    function buildShape() {
        W = hero.offsetWidth;
        H = hero.offsetHeight;
        alpha = null;
        // phones swap in the squarer drawing (the 480px query in style.css)
        const mobile = matchMedia('(max-width: 480px)').matches;
        aw = W + 2 * INSET;
        ah = H + 2 * INSET;
        const c = document.createElement('canvas');
        c.width = aw;
        c.height = ah;
        const ctx = c.getContext('2d');
        try {
            ctx.drawImage(mobile ? shapes.mFill : shapes.fill, 0, 0, aw, ah);
            // punch the line out so "inside" stops at its inner edge
            ctx.globalCompositeOperation = 'destination-out';
            ctx.drawImage(mobile ? shapes.mStroke : shapes.stroke, 0, 0, aw, ah);
            const d = ctx.getImageData(0, 0, aw, ah).data;
            // blank center = svg didn't rasterize -> keep the rect fallback
            if (d[((ah >> 1) * aw + (aw >> 1)) * 4 + 3]) alpha = d;
        } catch (e) { }
    }

    function inside(x, y) {
        // no shape map: stay well inside the wobbly border
        if (!alpha) return x > 24 && y > 24 && x < W - 24 && y < H - 24;
        x = (x + INSET) | 0;
        y = (y + INSET) | 0;
        return x >= 0 && y >= 0 && x < aw && y < ah && alpha[(y * aw + x) * 4 + 3] > 127;
    }

    // does a w*h box at (x,y) fit? samples its (margin-grown) perimeter
    function fits(x, y, w, h) {
        const x0 = x - MARGIN, y0 = y - MARGIN, x1 = x + w + MARGIN, y1 = y + h + MARGIN;
        for (let i = x0; ; i = Math.min(i + STEP, x1)) {
            if (!inside(i, y0) || !inside(i, y1)) return false;
            if (i === x1) break;
        }
        for (let i = y0; ; i = Math.min(i + STEP, y1)) {
            if (!inside(x0, i) || !inside(x1, i)) return false;
            if (i === y1) break;
        }
        return true;
    }

    /* ---- wandering ---- */

    function spawn(i, w, h) {
        // try the sprite's own cell of a 3x2 grid first so they spread out
        for (let t = 0; t < 60; t++) {
            const x = t < 40 ? (i % 3 + Math.random()) / 3 * (W - w) : Math.random() * (W - w);
            const y = t < 40 ? ((i / 3 | 0) + Math.random()) / 2 * (H - h) : Math.random() * (H - h);
            if (fits(x, y, w, h)) return { x, y };
        }
        return { x: (W - w) / 2, y: (H - h) / 2 };
    }

    function turn(m) {
        const a = Math.random() * 2 * Math.PI, speed = 12 + Math.random() * 24;
        m.vx = Math.cos(a) * speed;
        m.vy = Math.sin(a) * speed;
        m.turnT = 2 + Math.random() * 4;
    }

    function addMon(name, i) {
        const frames = {};
        let left = DIRS.length * 2;
        for (const d of DIRS) {
            for (const f of [1, 2]) {
                const im = new Image();
                im.onload = im.onerror = () => { if (!--left) ready(); };
                im.src = `/static/sprites/${name}sprites/${name}${d}${f}.png`;
                frames[d + f] = im;
            }
        }
        function ready() {
            // box = widest/tallest frame, so no tail pokes out
            let nw = 0, nh = 0;
            for (const im of Object.values(frames)) {
                nw = Math.max(nw, im.naturalWidth);
                nh = Math.max(nh, im.naturalHeight);
            }
            if (!nw) return;
            const s = scaleNow();
            const el = document.createElement('img');
            el.className = 'hero-sprite';
            el.alt = '';
            el.width = nw;   // fixed box (see .hero-sprite object-fit)
            el.height = nh;
            el.src = frames.front1.src;
            hero.appendChild(el);
            // its "!" for when it notices you (.hero-mark in style.css)
            const mark = document.createElement('span');
            mark.className = 'hero-mark';
            mark.textContent = '!';
            mark.setAttribute('aria-hidden', 'true');
            hero.appendChild(mark);
            const p = spawn(i, nw * s, nh * s);
            const m = {
                el, frames, mark, x: p.x, y: p.y, nw, nh, w: nw * s, h: nh * s, s,
                frame: 1, frameT: Math.random(), cur: 'front1', noticeT: null, markAt: null, again: false,
            };
            turn(m);
            mons.push(m);
            slotsDirty = true;
        }
    }

    const facing = (dx, dy) => (Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'front' : 'back'));

    function wander(m, dt) {
        if ((m.turnT -= dt) < 0) turn(m);
        let nx = m.x + m.vx * dt, ny = m.y + m.vy * dt;
        if (!fits(nx, m.y, m.w, m.h)) { m.vx = -m.vx; nx = m.x; }
        if (!fits(nx, ny, m.w, m.h)) { m.vy = -m.vy; ny = m.y; }
        m.x = nx;
        m.y = ny;
        if (!fits(m.x, m.y, m.w, m.h)) { // stranded by a resize: drift home
            m.x += (W / 2 - m.x) * dt;
            m.y += (H / 2 - m.y) * dt;
        }
        return facing(m.vx, m.vy);
    }

    /* ---- calling: where they sit ---- */

    let call = null;   // pointer (client px) while held, else null
    let slotsDirty = false, fx = 0, fy = 0;

    function ring(px, py, R, a0, step, n) {
        const out = [];
        for (let k = 0; k < n; k++) {
            out.push([px + R * Math.cos(a0 + k * step), py + R * Math.sin(a0 + k * step)]);
        }
        return out;
    }

    // spot centers around (px,py): a full ring if it fits; near an edge the
    // widest arc that does (a little wider if needed). Right at an edge or in
    // a corner one arc would get huge, so they fill arcs from the inside out
    // instead: a couple tucked in close, a small smile behind
    function formation(px, py) {
        const n = mons.length;
        let bw = 0, bh = 0;
        for (const m of mons) {
            bw = Math.max(bw, m.w);
            bh = Math.max(bh, m.h);
        }
        const D = Math.max(bw, bh);   // neighbour spacing: boxes don't overlap
        const R0 = n > 1 ? Math.max(D, D / (2 * Math.sin(Math.PI / n))) : D;
        const ok = c => fits(c[0] - bw / 2, c[1] - bh / 2, bw, bh);
        const gap = R => 2 * Math.asin(Math.min(1, D / (2 * R)));   // packed

        // longest run of radius-R spots that fit (wrapping): its span, middle
        const N = 60, da = 2 * Math.PI / N;   // 6deg; 60 divides by 1..6
        function arc(R) {
            const valid = [];
            for (let j = 0; j < N; j++) {
                valid[j] = ok([px + R * Math.cos(j * da), py + R * Math.sin(j * da)]);
            }
            let best = 0, end = 0, run = 0;
            for (let j = 0; j < 2 * N; j++) {
                run = valid[j % N] ? run + 1 : 0;
                if (run > best) { best = run; end = j; }
            }
            return { full: best === 2 * N, span: (best - 1) * da, mid: (end - (best - 1) / 2) * da };
        }

        for (let R = R0; R <= R0 * 1.5; R += D / 6) {
            const a = arc(R);
            // flat hexagon: one each side, two above, two below
            if (a.full) return ring(px, py, R, 0, 2 * Math.PI / n, n);
            if ((n - 1) * gap(R) > a.span) continue;
            const step = n > 1 ? Math.min(a.span / (n - 1), 2 * Math.PI / n) : 0;
            const spots = ring(px, py, R, a.mid - step * (n - 1) / 2, step, n);
            if (spots.every(ok)) return spots;
        }

        const out = [];
        for (let R = R0; out.length < n && R < W + H; R += D) {
            const a = arc(R), step = gap(R);
            if (a.span < 0) continue;
            const k = Math.min(n - out.length, Math.floor(a.span / step) + 1);
            out.push(...ring(px, py, R, a.mid - step * (k - 1) / 2, step, k).filter(ok));
        }
        // a box too small for n makes them share
        for (let i = 0; out.length < n; i++) {
            const o = out[i] || [px, py];
            out.push([o[0] + 6, o[1] + 4]);
        }
        return out;
    }

    // least total walking (brute force, n <= 6 -> 720 orders): no crossed
    // paths, and small pointer moves keep everyone on the same spot
    function assign(slots) {
        const n = mons.length, used = [], p = [];
        let best = Infinity, bestP = [];
        const d = mons.map(m => slots.map(s => Math.hypot(m.x + m.w / 2 - s[0], m.y + m.h / 2 - s[1])));
        (function pick(i, sum) {
            if (sum >= best) return;
            if (i === n) { best = sum; bestP = p.slice(); return; }
            for (let k = 0; k < n; k++) {
                if (used[k]) continue;
                used[k] = true;
                p[i] = k;
                pick(i + 1, sum + d[i][k]);
                used[k] = false;
            }
        })(0, 0);
        mons.forEach((m, i) => {
            const s = slots[bestP[i]];
            m.tx = s[0] - m.w / 2;
            m.ty = s[1] - m.h / 2;
        });
    }

    // head for the assigned spot; null once sitting on it
    function walkTo(m, dt) {
        const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
        // faster from far off, easing in as they arrive (the far ones of a
        // scattered group come in ~20% sooner than at 300 / 100 + 0.8d)
        const v = Math.min(300, 110 + d) * m.s / 2 * dt;
        if (d <= v) { m.x = m.tx; m.y = m.ty; return null; }
        let nx = m.x + dx / d * v, ny = m.y + dy / d * v;
        // slide along a wobble in the border; if sliding gets nowhere,
        // squeeze through (the spot itself is inside)
        if (!fits(nx, ny, m.w, m.h) && fits(m.x, m.y, m.w, m.h)) {
            if (Math.abs(nx - m.x) > v / 3 && fits(nx, m.y, m.w, m.h)) ny = m.y;
            else if (Math.abs(ny - m.y) > v / 3 && fits(m.x, ny, m.w, m.h)) nx = m.x;
        }
        m.x = nx;
        m.y = ny;
        // little shuffles while following the pointer: keep facing you
        return d < 12 ? 'front' : facing(dx, dy);
    }

    /* ---- noticing you ---- */

    // the mouse comes into the hero (or a quick tap): nearest first, each
    // stops, hops, pops its "!" and turns to the pointer, then wanders on.
    // m.noticeT: seconds into that (negative while waiting its turn), or null.
    // Coming back in soon after (past the short cooldown that stops edge
    // wiggles spamming it) catches some still showing the last "!": they
    // keep standing (m.again) and pop it again when their turn comes
    const NOTICE_S = 1.1;   // = the .hero-mark animation in style.css
    const HOP_S = 0.28, COOLDOWN_MS = 800;
    let look = null, lastNotice = -Infinity;   // pointer (client px)

    function notice(x, y) {
        const now = performance.now();
        if (call || now - lastNotice < COOLDOWN_MS) return;
        lastNotice = now;
        look = { x, y };
        const r = hero.getBoundingClientRect();
        for (const m of mons) {
            const d = Math.hypot(x - r.left - (m.x + m.w / 2), y - r.top - (m.y + m.h / 2));
            if (m.noticeT !== null && m.noticeT >= 0) m.again = true;
            m.noticeT = -Math.min(0.45, d / 1500) - Math.random() * 0.06;
        }
    }

    function stopNoticing(m) {
        m.noticeT = null;
        m.markAt = null;
        m.again = false;
        m.mark.classList.remove('on');
    }

    // the "!" stands over its head, or beside it (right, else left) when the
    // line is too close above; picked once, before the hop, then it follows
    function placeMark(m, y, lift) {
        const head = y + (m.nh - m.frames[m.cur].naturalHeight) * m.s;
        const w = m.mark.offsetWidth, h = m.mark.offsetHeight;
        const spots = [
            [m.x + m.w / 2, -2],
            [m.x + m.w + w / 2 + 2, h],
            [m.x - w / 2 - 2, h],
        ];
        if (!m.markAt) {
            m.markAt = spots.find(([ax, dy]) => fits(ax - w / 2, head - lift + dy - h, w, h)) || spots[0];
        }
        m.mark.style.translate = `${Math.round(m.markAt[0])}px ${Math.round(head + m.markAt[1])}px`;
    }

    // standing, turned to the pointer, a hop at the start: [direction, lift px]
    // (before the start only when m.again: standing, waiting to pop again)
    function noticing(m, r) {
        const t = m.noticeT;
        if (t >= 0) {
            if (m.again) {
                // drop .on and flush styles, so re-adding it restarts the pop
                m.again = false;
                m.markAt = null;
                m.mark.classList.remove('on');
                void m.mark.offsetWidth;
            }
            m.mark.classList.add('on');
        }
        const dir = look
            ? facing(look.x - r.left - (m.x + m.w / 2), look.y - r.top - (m.y + m.h / 2))
            : 'front';
        return [dir, t >= 0 && t < HOP_S ? -Math.sin(Math.PI * t / HOP_S) * 5 * m.s : 0];
    }

    /* ---- every frame ---- */

    // lower on screen = in front: tree order, since all share z-index -1
    let order = [];
    function depthSort() {
        const sorted = mons.slice().sort((a, b) => a.y + a.h - (b.y + b.h));
        if (sorted.length === order.length && sorted.every((m, i) => m === order[i])) return;
        for (const m of sorted) hero.appendChild(m.el);
        order = sorted;
    }

    function tick(dt) {
        let r;
        const rect = () => r || (r = hero.getBoundingClientRect());
        if (call && mons.length) {
            // dragged off the box: gather at the nearest edge
            rect();
            const px = Math.max(12, Math.min(W - 12, call.x - r.left));
            const py = Math.max(12, Math.min(H - 12, call.y - r.top));
            if (slotsDirty || Math.abs(px - fx) + Math.abs(py - fy) > 3) {
                fx = px;
                fy = py;
                slotsDirty = false;
                assign(formation(px, py));
            }
        }
        for (const m of mons) {
            // a call cuts the "!" short
            if (m.noticeT !== null && (call || (m.noticeT += dt) >= NOTICE_S)) {
                stopNoticing(m);
                if (!call) turn(m);
            }
            let dir, lift = 0, still = false;
            if (call) {
                dir = walkTo(m, dt);
                if (!dir) { dir = 'front'; still = true; }   // sitting
            } else if (m.noticeT !== null && (m.noticeT >= 0 || m.again)) {
                [dir, lift] = noticing(m, rect());
                still = true;
            } else {
                dir = wander(m, dt);   // also while waiting its turn to notice
            }
            if (still) {
                m.frame = 1;
                m.frameT = 0;
            } else if ((m.frameT -= dt) < 0) {
                m.frame = 3 - m.frame;
                m.frameT = call ? 0.14 : 0.28;
            }
            if (dir + m.frame !== m.cur) {
                m.cur = dir + m.frame;
                m.el.src = m.frames[m.cur].src;
            }
            // whole-px snap so pixel art doesn't shimmer
            const x = Math.round(m.x), y = Math.round(m.y + lift);
            m.el.style.transform = `translate(${x}px,${y}px) scale(${m.s})`;
            if (m.noticeT !== null && m.noticeT >= 0) placeMark(m, y, Math.round(lift));
        }
        depthSort();
    }

    /* ---- input: hover, press and hold ---- */

    // mouse / pen coming in; the touch "tap" is in touchend below
    hero.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'touch') notice(e.clientX, e.clientY);
    });
    hero.addEventListener('pointermove', e => {
        if (e.pointerType !== 'touch') look = { x: e.clientX, y: e.clientY };
    });

    const HOLD_MS = 200, SLOP = 10, EAT_MS = 500;
    let touchId = null, holdTimer = 0, tx0, ty0, eatClick = false;

    function startCall(x, y, t0) {
        call = { x, y, t0 };
        slotsDirty = true;
        hero.classList.add('hero-calling');
    }

    function endCall() {
        if (!call) return;
        // a long hold that ends on a link shouldn't also open it
        if (performance.now() - call.t0 > EAT_MS) {
            eatClick = true;
            setTimeout(() => { eatClick = false; }, 400);
        }
        call = null;
        hero.classList.remove('hero-calling');
        mons.forEach(turn);
    }

    // mouse / pen: straight away (touch has its own path below)
    hero.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch' || e.button !== 0 || call) return;
        startCall(e.clientX, e.clientY, performance.now());
    });
    addEventListener('pointermove', e => {
        if (!call || e.pointerType === 'touch') return;
        if (!(e.buttons & 1)) { endCall(); return; } // missed the release
        call.x = e.clientX;
        call.y = e.clientY;
    });
    addEventListener('pointerup', e => { if (e.pointerType !== 'touch') endCall(); });
    addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') endCall(); });
    addEventListener('blur', () => { cancelTouch(); endCall(); });

    // touch: only after a still hold, so a swipe over the hero still scrolls;
    // once holding, dragging moves the gathering point instead of the page
    const ours = e => Array.from(e.changedTouches).find(t => t.identifier === touchId);
    function cancelTouch() {
        clearTimeout(holdTimer);
        holdTimer = 0;
        touchId = null;
        endCall();
    }
    hero.addEventListener('touchstart', e => {
        if (touchId !== null || e.touches.length > 1) { cancelTouch(); return; } // pinch
        const t = e.changedTouches[0], t0 = performance.now();
        touchId = t.identifier;
        tx0 = t.clientX;
        ty0 = t.clientY;
        holdTimer = setTimeout(() => {
            holdTimer = 0;
            startCall(tx0, ty0, t0);
        }, HOLD_MS);
    }, { passive: true });
    hero.addEventListener('touchmove', e => {
        const t = ours(e);
        if (!t) return;
        if (call) {
            if (e.cancelable) e.preventDefault();
            call.x = t.clientX;
            call.y = t.clientY;
        } else if (Math.abs(t.clientX - tx0) + Math.abs(t.clientY - ty0) > SLOP) {
            cancelTouch(); // it's a scroll
        }
    }, { passive: false });
    hero.addEventListener('touchend', e => {
        const t = ours(e);
        if (!t) return;
        if (holdTimer) notice(t.clientX, t.clientY);   // let go before the hold: a tap
        cancelTouch();
    });
    hero.addEventListener('touchcancel', e => { if (ours(e)) cancelTouch(); });

    // while holding: no text selection, link dragging or long-press menu
    for (const type of ['selectstart', 'dragstart', 'contextmenu']) {
        hero.addEventListener(type, e => { if (call || touchId !== null) e.preventDefault(); });
    }
    // on document, not the hero: a click listener would make phones flash a
    // tap highlight over the whole box
    document.addEventListener('click', e => {
        if (!eatClick || !hero.contains(e.target)) return;
        eatClick = false;
        e.preventDefault();
        e.stopPropagation();
    }, true);

    /* ---- start ---- */

    let pending = 4;
    for (const im of Object.values(shapes)) {
        im.onload = im.onerror = () => {
            if (--pending) return;
            buildShape();
            MONS.forEach(addMon);
            let last;
            requestAnimationFrame(function loop(t) {
                tick(Math.min((t - (last || t)) / 1000, 0.05));
                last = t;
                requestAnimationFrame(loop);
            });
        };
    }
    shapes.fill.src = '/static/svgs/Herobox-fill.svg';
    shapes.stroke.src = '/static/svgs/Herobox.svg';
    shapes.mFill.src = '/static/svgs/Mobileherobox-fill.svg';
    shapes.mStroke.src = '/static/svgs/Mobileherobox.svg';

    // the hero can resize without a window resize (webfont swap)
    let resizeTimer;
    new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (hero.offsetWidth === W && hero.offsetHeight === H) return;
            const ow = W, oh = H, s = scaleNow();
            buildShape();
            for (const m of mons) {
                m.s = s;
                m.w = m.nw * s;
                m.h = m.nh * s;
                m.x *= W / ow;
                m.y *= H / oh;
            }
            slotsDirty = true;
        }, 100);
    }).observe(hero);
})();
