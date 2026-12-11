// Puts new software on a pony egg (an ESP32-S3) over USB, with Espressif's
// esptool-js. The files and their places come from latest.json, written by
// tools/publish.py in the curbie-egg repository. What the egg has saved is
// in a part of its memory that is not touched.
const box = document.getElementById('egg');
const go = document.getElementById('eggGo');
const again = document.getElementById('eggAgain');
const bar = document.getElementById('eggBar');
const EGG = { usbVendorId: 0x303a };

function show(state) {
    box.querySelectorAll('[data-state]').forEach(p => { p.hidden = p.dataset.state !== state; });
    go.hidden = state !== null;
    again.hidden = !['notfound', 'busy', 'offline', 'failed'].includes(state);
    bar.hidden = state !== 'writing';
}

function progress(part) {
    const percent = Math.floor(part * 100);
    bar.firstElementChild.style.width = percent + '%';
    bar.setAttribute('aria-valuenow', percent);
}

async function load() {
    const get = async name => {
        const answer = await fetch('assets/ponyegg/' + name, { cache: 'no-cache' });
        if (!answer.ok) throw new Error(name + ': ' + answer.status);
        return answer;
    };
    const { parts } = await (await get('latest.json')).json();
    return Promise.all(parts.map(async p => ({
        address: p.address,
        data: new Uint8Array(await (await get(p.file)).arrayBuffer()),
    })));
}

const stay = e => e.preventDefault();

async function update() {
    let port;
    try {
        port = await navigator.serial.requestPort({ filters: [EGG] });
    } catch { show('notfound'); return; }
    show('connecting');
    let files, tool;
    try {
        [files, tool] = await Promise.all([load(), import('./esptool.js')]);
    } catch (e) { console.error(e); show('offline'); return; }

    const transport = new tool.Transport(port);
    window.addEventListener('beforeunload', stay);
    try {
        // The egg's USB has no speed to set; asking for another one only opens the port again.
        const loader = new tool.ESPLoader({ transport, baudrate: 115200 });
        const chip = await loader.main();
        if (!/ESP32-S3/.test(chip)) throw new Error('Not an egg: ' + chip);
        progress(0);
        show('writing');
        const all = files.reduce((n, f) => n + f.data.length, 0);
        await loader.writeFlash({
            fileArray: files, flashMode: 'keep', flashFreq: 'keep', flashSize: 'keep',
            eraseAll: false, compress: true,
            reportProgress: (i, written, total) => {
                const before = files.slice(0, i).reduce((n, f) => n + f.data.length, 0);
                progress((before + files[i].data.length * written / total) / all);
            },
        });
        // The library's own 'hard_reset' only lets go of the reset line, and the
        // egg would stay dark: press it for a moment, then let go.
        await transport.setDTR(false);
        await transport.setRTS(true);
        await new Promise(r => setTimeout(r, 100));
        await transport.setRTS(false);
        show('done');
    } catch (e) {
        console.error(e);
        show(e && (e.name === 'NetworkError' || e.name === 'InvalidStateError') ? 'busy' : 'failed');
    } finally {
        window.removeEventListener('beforeunload', stay);
        try { await transport.disconnect(); } catch { /* the cable is out */ }
    }
}

go.addEventListener('click', update);
again.addEventListener('click', update);

// Two ways: the button where the browser can talk to USB (Chrome, Edge), and
// in every browser the file to drag onto the egg as a drive.
function way(id) {
    for (const w of ['wayFile', 'wayButton']) document.getElementById(w).hidden = w !== id;
}
const others = document.querySelectorAll('.egg-other');
others.forEach(b => b.addEventListener('click', () => way(b.dataset.way)));
// The video shows the way with the file, so its link opens that one.
document.querySelector('a[href="#video"]').addEventListener('click', e => {
    e.preventDefault();
    way('wayFile');
    setTimeout(() => document.getElementById('video').scrollIntoView({ block: 'center' }));
});

const touchOnly = /iPhone|iPad|Android/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // an iPad says it is a Mac
if (touchOnly) {
    document.getElementById('eggPhone').hidden = false;
    document.querySelector('.egg-two > div').hidden = true;   // only the video
}
else if ('serial' in navigator) {
    others.forEach(b => { b.hidden = false; });
    way('wayButton');
}

// The video has no sound: its subtitles follow the language of the page.
function subtitles(lang) {
    const tracks = document.getElementById('eggFilm').textTracks;
    for (const t of tracks) t.mode = t.language.slice(0, 2) === lang ? 'showing' : 'disabled';
}
subtitles(window.getSiteLang ? window.getSiteLang() : 'en');
document.addEventListener('natladev:langchange', e => subtitles(e.detail.lang));
