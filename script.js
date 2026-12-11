// Respect the user's motion preferences
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile nav toggle
const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.querySelector('.nav-links');
if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
        const open = navMenu.classList.toggle('open');
        navToggle.setAttribute('aria-expanded', String(open));
    });
    navMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('open');
            navToggle.setAttribute('aria-expanded', 'false');
        });
    });
}

// Smooth scroll for nav links (skip link excluded — default jump is correct for it)
document.querySelectorAll('a[href^="#"]:not(.skip-link)').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        }
    });
});

// Add animation on scroll for work cards (skipped if reduced motion is preferred)
if (!prefersReducedMotion) {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    document.querySelectorAll('.work-card').forEach(card => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(10px)';
        card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(card);
    });
}

// The ClearPage videos follow the site language
// (assets/clearpage/video/<name>-<lang>.mp4 and its poster).
(function () {
    const tours = document.querySelectorAll('video[data-tour]');
    if (!tours.length) return;
    const set = lang => tours.forEach(video => {
        // data-tour-dir names another app's folder (default: ClearPage's).
        const dir = video.dataset.tourDir || 'assets/clearpage/video/';
        const base = dir + video.dataset.tour + '-' + lang;
        if (video.getAttribute('src') === base + '.mp4') return;
        video.poster = base + '.jpg';
        video.src = base + '.mp4';
    });
    if (window.getSiteLang) set(window.getSiteLang());
    document.addEventListener('natladev:langchange', e => set(e.detail.lang));
})();

// Signature: in every heading, b, d, p and q keep their ClearPage letter-anchor
// colors. Headings are wrapped again after a language switch rewrites them.
// These spans have no data-auto, so turning the letter-anchor preference off
// leaves them in place.
(function () {
    const CLASS = { b: 'a-b', d: 'a-d', p: 'a-p', q: 'a-q' };
    const SELECTOR = 'h1, h2, h3';

    function wrap(heading) {
        const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                if (!/[bdpq]/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
                return node.parentNode.closest('.anchor') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            }
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(node => {
            const fragment = document.createDocumentFragment();
            node.nodeValue.split(/([bdpq])/).forEach(part => {
                if (CLASS[part]) {
                    const span = document.createElement('span');
                    span.className = 'anchor ' + CLASS[part];
                    span.textContent = part;
                    fragment.appendChild(span);
                } else if (part) {
                    fragment.appendChild(document.createTextNode(part));
                }
            });
            node.parentNode.replaceChild(fragment, node);
        });
    }

    const run = () => document.querySelectorAll(SELECTOR).forEach(wrap);
    run();

    let queued = false;
    new MutationObserver(records => {
        if (queued) return;
        if (!records.some(r => (r.target.nodeType === 1 ? r.target : r.target.parentNode)?.closest?.(SELECTOR))) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; run(); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();

// Reading ruler, as in ClearPage: on all the text of the page a soft band
// sits under the line the pointer is on. Pointer devices only; the band is a CSS
// pseudo-element moved with custom properties, so translations that rewrite
// the text never lose it.
(function () {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    // Every paragraph and list item of the page, except the navigation, the
    // footer, small chips and anything that already draws its own ::before.
    const SKIP = 'nav, footer, .navbar, .section-nav, .prefs-panel, .prefs-banner, .hero-facts, .who-chips, .tags, .readers-ideas, .tour-tabs, .showcase-list, .new-tabs, .sec-kicker, .ai-eyebrow, .team-role, .newsletter-badge, button';
    const MIN_WIDTH = 160;
    document.querySelectorAll('p, li').forEach(p => {
        if (p.closest(SKIP) || p.querySelector('p, ul, ol')) return;
        const cs = getComputedStyle(p);
        if (cs.position !== 'static' && cs.position !== 'relative') return;
        const before = getComputedStyle(p, '::before').content;
        if (before && before !== 'none' && before !== 'normal') return;
        if (p.getBoundingClientRect().width && p.getBoundingClientRect().width < MIN_WIDTH) return;
        p.classList.add('has-ruler');
        p.addEventListener('mousemove', e => {
            const cs = getComputedStyle(p);
            const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.6;
            const padTop = parseFloat(cs.paddingTop) || 0;
            const y = e.clientY - p.getBoundingClientRect().top - padTop;
            const line = Math.max(0, Math.floor(y / lh));
            p.style.setProperty('--ruler-y', (padTop + line * lh) + 'px');
            p.style.setProperty('--ruler-h', lh + 'px');
            p.classList.add('ruler-on');
        });
        p.addEventListener('mouseleave', () => p.classList.remove('ruler-on'));
    });
})();

// Syllables, as in ClearPage: a few words are shown split into syllables,
// each one in its own color with a small dot between them. The word itself
// stays one word for screen readers and search.
(function () {
    const WORDS = {
        dyslexia: [3, 3, 1, 1], dyscalculia: [3, 3, 2, 2, 1],
        dislexia: [3, 2, 3], discalculia: [3, 3, 2, 3],
        legasthenie: [2, 3, 3, 3], dyskalkulie: [3, 3, 2, 3]
    };
    const SELECTOR = '.cp-brut .who-lead, .cp-brut .sec-kicker, .cp-brut .hero-app-tag';
    const PATTERN = new RegExp('(' + Object.keys(WORDS).join('|') + ')', 'gi');
    const HAS_WORD = new RegExp(Object.keys(WORDS).join('|'), 'i');

    function split(el) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
            acceptNode: n => (HAS_WORD.test(n.nodeValue) && !n.parentNode.closest('.syl-word'))
                ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(node => {
            const fragment = document.createDocumentFragment();
            node.nodeValue.split(PATTERN).forEach(part => {
                const lengths = WORDS[part.toLowerCase()];
                if (!lengths) { if (part) fragment.appendChild(document.createTextNode(part)); return; }
                const word = document.createElement('span');
                word.className = 'syl-word';
                let i = 0;
                lengths.forEach(len => {
                    const s = document.createElement('span');
                    s.className = 'syl';
                    s.textContent = part.slice(i, i + len);
                    i += len;
                    word.appendChild(s);
                });
                fragment.appendChild(word);
            });
            node.parentNode.replaceChild(fragment, node);
        });
    }

    const run = () => document.querySelectorAll(SELECTOR).forEach(split);
    run();
    let queued = false;
    new MutationObserver(records => {
        if (queued) return;
        if (!records.some(r => (r.target.nodeType === 1 ? r.target : r.target.parentNode)?.closest?.(SELECTOR))) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; run(); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
