
(() => {
    'use strict';
    const $ = id => document.getElementById(id), root = document.documentElement;
    let theme; try { theme = localStorage.getItem('hn-theme') } catch (e) { }; if (!['light', 'dark'].includes(theme)) theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    function setTheme(t) { theme = t; root.dataset.theme = t; $('theme-toggle').setAttribute('aria-label', 'Switch to ' + (t === 'dark' ? 'light' : 'dark') + ' theme'); try { localStorage.setItem('hn-theme', t) } catch (e) { } } setTheme(theme); $('theme-toggle').addEventListener('click', () => setTheme(theme === 'dark' ? 'light' : 'dark'));
    if ($('sim')) {
        const workers = [...document.querySelectorAll('.worker')]; let health = [true, true, true]; const capacity = 60;
        function render() { const load = Number($('load').value), count = health.filter(Boolean).length; const served = Math.min(load, count * capacity), dropped = load - served, base = count ? Math.floor(served / count) : 0; let extra = count ? served % count : 0; workers.forEach((w, i) => { const on = health[i], n = on ? base + (extra > 0 ? 1 : 0) : 0; if (on && extra > 0) extra--; w.setAttribute('aria-pressed', String(on)); w.querySelector('strong').textContent = on ? n + '/s' : 'OFF'; w.querySelector('small').textContent = on ? 'Healthy · 60/s max' : 'Offline · click to restore'; $('route' + i).classList.toggle('off', !on); $('route' + i).classList.toggle('idle', on && load === 0) }); $('incoming').textContent = load + ' req/s'; $('load-value').textContent = load + ' req/s'; $('healthy').textContent = count + '/3'; $('served').textContent = served; $('dropped').textContent = dropped; $('spare').textContent = count * capacity - served + '/s'; $('sim-state').textContent = count === 0 ? 'No healthy workers' : dropped ? 'Capacity exceeded' : count < 3 ? 'Degraded' : 'All workers healthy'; $('sim-state').classList.toggle('degraded', count < 3 || dropped > 0); $('sim-explanation').textContent = count === 0 ? 'No healthy workers. This model drops all incoming requests.' : dropped ? `${count} healthy worker${count === 1 ? '' : 's'} can serve ${served} requests/s; ${dropped}/s exceed available capacity.` : count < 3 ? 'Traffic is redistributed across the remaining healthy workers. Available capacity is sufficient.' : 'All requests fit within available capacity.'; $('fail-worker').disabled = count === 0 }
        workers.forEach((w, i) => w.addEventListener('click', () => { health[i] = !health[i]; render() })); $('load').addEventListener('input', render); $('fail-worker').addEventListener('click', () => { const i = health.lastIndexOf(true); if (i >= 0) health[i] = false; render() }); $('reset-sim').addEventListener('click', () => { health = [true, true, true]; $('load').value = 100; render() }); render();
    }
    const dialog = $('terminal'), out = $('terminal-output'), input = $('terminal-input'); function openTerm() { if (!dialog.open) { dialog.showModal(); input.focus() } } function closeTerm() { if (dialog.open) dialog.close() }
    $('open-terminal').addEventListener('click', openTerm); $('close-terminal').addEventListener('click', closeTerm); document.addEventListener('keydown', e => { if (e.key === '~' && !e.altKey && !e.ctrlKey && !e.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !e.target.isContentEditable) { e.preventDefault(); dialog.open ? closeTerm() : openTerm() } }); function line(t) { const p = document.createElement('p'); p.textContent = t; out.append(p); out.scrollTop = out.scrollHeight }
    const pages = { experience: '/work/', work: '/work/', papers: '/research/', research: '/research/', lab: '/lab/', projects: '/projects/', now: '/about/#now', notes: '/lab/#notes', contact: '/about/#contact', home: '/', about: '/about/' }; $('terminal-form').addEventListener('submit', e => { e.preventDefault(); const raw = input.value.trim(); input.value = ''; if (!raw) return; line('guest@hn:~$ ' + raw); const cmd = raw.toLowerCase(); if (cmd === 'clear') { out.replaceChildren(); return } if (cmd === 'exit') { closeTerm(); return } if (cmd === 'help') { line('whoami  ls  status  theme  clear  exit\nwork  papers  lab  projects  now  notes  contact  home'); return } if (cmd === 'whoami') { line('Harsh Nagoriya\nSoftware Engineer, Amazon EC2\nIndependent researcher'); return } if (cmd === 'ls') { line('work/  papers/  lab/  projects/  now/  notes/  contact/'); return } if (cmd === 'status') { line($('sim-state') ? 'Sandbox: ' + $('sim-state').textContent + '\nHealthy workers: ' + $('healthy').textContent + '\nServed: ' + $('served').textContent + '/s' : 'Open lab to inspect the simulation.'); return } if (cmd === 'theme') { setTheme(theme === 'dark' ? 'light' : 'dark'); line('Theme: ' + theme); return } if (Object.hasOwn(pages, cmd)) { closeTerm(); location.href = pages[cmd]; return } line('Unknown command. Type help.') });
    if ($('quorum')) { const nodes = [...document.querySelectorAll('.qnode')]; let live = [true, true, true, true, true]; function quorum() { const n = live.filter(Boolean).length; nodes.forEach((el, i) => { el.setAttribute('aria-pressed', String(live[i])); el.textContent = 'R' + (i + 1) + ' / ' + (live[i] ? 'UP' : 'DOWN') }); $('qstate').textContent = n >= 3 ? 'Majority reachable - ' + n + '/5' : 'No majority - ' + n + '/5'; $('qcopy').textContent = n >= 3 ? 'A majority of replicas is reachable. A majority-based protocol may continue if its other conditions hold.' : 'Fewer than three replicas are reachable; a majority cannot be formed.' } $('qreset').addEventListener('click', () => { live.fill(true); quorum() }); nodes.forEach((el, i) => el.addEventListener('click', () => { live[i] = !live[i]; quorum() })); quorum() }
})();
// Public-site visit count: one anonymous browser visit per UTC day.
(() => {
    'use strict';
    const publicPaths = new Set(['/', '/about/', '/work/', '/research/', '/lab/', '/projects/',
        '/research/attendance/', '/research/coordination/', '/research/distributed-state/',
        '/research/edge-memory/', '/research/facemask/', '/research/handoff/', '/research/helmet/',
        '/research/semantic-coherence/', '/research/source-changes/', '/research/workflow-completion/']);
    const path = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
    const footer = document.querySelector('.footer .container');
    if (!publicPaths.has(path) || !footer) return;
    const terminal = footer.querySelector('.terminal-trigger');
    const label = document.createElement('span');
    label.className = 'visitor-count';
    label.hidden = true;
    label.title = 'Approximate visits since December 2026; one per browser per UTC day.';
    footer.insertBefore(label, terminal || null);

    async function updateVisits() {
        const day = new Date().toISOString().slice(0, 10);
        const key = 'hn-visit-day';
        let record, storage;
        // Rotate the anonymous identifier every day; do not track across days.
        for (const storeName of ['localStorage', 'sessionStorage']) {
            try {
                const candidate = window[storeName];
                const previous = JSON.parse(candidate.getItem(key) || 'null');
                record = previous?.day === day && typeof previous.id === 'string'
                    ? previous : {day, id: crypto.randomUUID(), counted: false};
                candidate.setItem(key, JSON.stringify(record));
                storage = candidate;
                break;
            } catch (_) { record = null; }
        }
        const count = record && !record.counted;
        try {
            const response = await fetch('/api/visits', count ? {
                method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
                body: JSON.stringify({id: record.id}), cache: 'no-store'
            } : {headers: {Accept: 'application/json'}, cache: 'no-store'});
            if (!response.ok) return;
            const data = await response.json();
            if (!Number.isSafeInteger(data.total) || data.total < 0) return;
            if (count && storage) {
                try { storage.setItem(key, JSON.stringify({...record, counted:true})); } catch (_) {}
            }
            label.textContent = 'Visits: ' + data.total.toLocaleString('en-US');
            label.hidden = false;
        } catch (_) { /* Counter failure never affects the portfolio. */ }
    }
    if (document.visibilityState === 'visible') updateVisits();
    else document.addEventListener('visibilitychange', function visible() {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', visible);
        updateVisits();
    });
})();
