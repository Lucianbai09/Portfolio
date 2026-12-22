/* Identity page carousels: three cards across (one on phones), arrows cycle.
   Every card is built up front and only shown/hidden. The card just past each
   end of the view is "parked" (laid out but invisible, see .fav-card.parked)
   so its Spotify iframe or lazy image has already loaded when an arrow reveals
   it. A Spotify iframe is kept once created, since recreating it would stop
   playback */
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
        card.appendChild(iframe);
    }

    function makeCard(item) {
        const card = document.createElement('div');
        card.className = 'fav-card';
        if (item.embed) {
            card.classList.add('spotify-card');
            card.dataset.embed = item.embed;
            return card;
        }
        if (item.link) {
            card.classList.add('linked');
            card.addEventListener('click', () => window.open(item.link, '_blank'));
        }
        const img = item.image ? `<img src="/static/images/${item.image}" alt="${item.name}" loading="lazy">` : '';
        const sub = item.description ? `<div class="fav-card-sub">${item.description}</div>` : '';
        card.innerHTML = `<div class="fav-card-img">${img}</div>`
            + `<div class="fav-card-info"><div class="fav-card-title">${item.name}</div>${sub}</div>`;
        return card;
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
        });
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
    addEventListener('load', () => {
        parking = true;
        carousels.forEach(show);
    });
})();
