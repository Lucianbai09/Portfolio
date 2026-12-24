/* Identity page carousels: three cards across (one on phones), arrows cycle.
   Every card is built up front and only shown/hidden. The card just past each
   end of the view is "parked" (laid out but invisible, see .fav-card.parked)
   so its Spotify iframe or lazy image has already loaded when an arrow reveals
   it. A Spotify iframe is kept once created, since recreating it would stop
   playback. Until its player is ready, a Spotify card shows a skeleton of
   one (.spotify-card.skeleton in style.css) */
(() => {
    // must match the 768px breakpoint in style.css
    const perView = () => (innerWidth <= 768 ? 1 : 3);
    // parking starts after page load so the cards in view load first
    let parking = false;

    function addEmbed(card) {
        const iframe = document.createElement('iframe');
        iframe.src = card.dataset.embed + '?utm_source=generator';
        iframe.setAttribute('scrolling', 'no');
        iframe.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture');
        // the player reveals itself on 'ready' (below); this is a fallback in
        // case that message never comes
        iframe.addEventListener('load', () => setTimeout(() => card.classList.remove('skeleton'), 4000), { once: true });
        card.appendChild(iframe);
    }

    // a Spotify player posts {type: 'ready'} once it has drawn itself. Its
    // iframe's load event comes earlier, while it's still a blank page
    addEventListener('message', e => {
        if (e.origin !== 'https://open.spotify.com' || e.data?.type !== 'ready') return;
        const iframe = [...document.querySelectorAll('.spotify-card iframe')].find(f => f.contentWindow === e.source);
        iframe?.parentElement.classList.remove('skeleton');
    });

    const esc = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);

    function makeCard(item) {
        const card = document.createElement('div');
        card.className = 'fav-card';
        if (item.embed) {
            card.classList.add('spotify-card', 'skeleton');
            // songs and artists lay their players out differently (style.css)
            if (item.embed.includes('/embed/track/')) card.classList.add('track');
            card.dataset.embed = item.embed;
            // the pointer over a player is out of this page's sight (it's
            // Spotify's page), so the card's ::after catches it at the edge to
            // start the hover tilt, then steps aside for the player (style.css)
            card.addEventListener('mouseenter', () => card.classList.add('pointer-in'));
            card.addEventListener('mouseleave', () => card.classList.remove('pointer-in'));
            return card;
        }
        if (item.link) {
            card.classList.add('linked');
            card.addEventListener('click', () => window.open(item.link, '_blank'));
        }
        const sub = item.description
            ? `<div class="fav-card-desc"><div class="fav-card-sub"><span>${esc(item.description)}</span></div>`
                + '<button class="fav-card-more" aria-expanded="false">...more</button></div>'
            : '';
        card.innerHTML = `<div class="fav-card-img"><img src="/static/images/${item.image}" alt="${esc(item.name)}" loading="lazy"></div>`
            + `<div class="fav-card-info"><div class="fav-card-title">${esc(item.name)}</div>${sub}</div>`;
        // the whole description toggles, not only the small button in it
        card.querySelector('.fav-card-desc')?.addEventListener('click', e => {
            if (!card.classList.contains('long')) return;
            e.stopPropagation(); // a linked card would open its link
            expand(card, !card.classList.contains('expanded'));
        });
        return card;
    }

    function expand(card, open) {
        const more = card.querySelector('.fav-card-more');
        if (!more) return;
        card.classList.toggle('expanded', open);
        more.textContent = open ? 'less' : '...more';
        more.setAttribute('aria-expanded', open);
    }

    // does the description run past two lines, and if so how much further does
    // it open (--grow): all of it, but never so far that the text covers more
    // than 3/4 of the card
    function measure(card) {
        const desc = card.querySelector('.fav-card-desc');
        if (!desc || !desc.offsetWidth) return;
        const line = parseFloat(getComputedStyle(desc).lineHeight);
        const sub = desc.firstChild, text = sub.firstChild;
        text.style.paddingRight = 0; // without the room .long makes for "less"
        const long = sub.scrollHeight > 2.5 * line;
        text.style.paddingRight = '';
        card.classList.toggle('long', long);
        if (!long) return expand(card, false);
        const rest = desc.parentElement.offsetHeight - desc.offsetHeight; // title, padding
        const most = card.clientHeight * 0.75 - rest;
        card.style.setProperty('--grow', Math.min(sub.scrollHeight, most) - 2 * line + 'px');
    }

    function show(c) {
        const n = c.cards.length, visible = perView();
        c.cards.forEach((card, i) => {
            const slot = (i - c.pos + n) % n;
            const shown = slot < visible;
            // the next card in from either arrow
            const parked = parking && !shown && (slot === visible || slot === n - 1);
            card.style.order = shown ? slot : '';
            card.style.display = shown || parked ? '' : 'none';
            card.classList.toggle('parked', parked);
            card.inert = !shown;
            if ((shown || parked) && card.dataset.embed && !card.firstChild) addEmbed(card);
            if (!shown) expand(card, false);
        });
        c.cards.forEach(measure);
    }

    // fade out, swap, fade in (the track's 0.15s opacity transition)
    function move(c, dir) {
        const n = c.cards.length;
        c.pos = (c.pos + dir + n) % n;
        c.track.style.opacity = '0';
        setTimeout(() => {
            show(c);
            c.track.style.opacity = '1';
        }, 150);
    }

    const carousels = [...document.querySelectorAll('.fav-carousel')].map(el => {
        const track = el.querySelector('.carousel-track');
        const cards = JSON.parse(el.dataset.items).map(makeCard);
        track.append(...cards);
        const c = { track, cards, pos: 0 };
        el.querySelector('.carousel-prev').addEventListener('click', () => move(c, -1));
        el.querySelector('.carousel-next').addEventListener('click', () => move(c, 1));
        show(c);
        return c;
    });

    addEventListener('resize', () => carousels.forEach(show));
    // the lines break elsewhere once the drawn font replaces the fallback
    document.fonts.ready.then(() => carousels.forEach(c => c.cards.forEach(measure)));
    addEventListener('load', () => {
        parking = true;
        carousels.forEach(show);
    });
})();
