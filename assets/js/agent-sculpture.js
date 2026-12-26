/* Homepage artwork: a deterministic, illustrative multi-agent handoff loop.
 * This is a visual model, not a live LLM service. No network requests. */
(() => {
    'use strict';
    const canvas = document.getElementById('agent-sculpture');
    const toggle = document.getElementById('agent-motion-toggle');
    if (!canvas || !toggle) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let paused = motion.matches;
    let visible = true;
    let frame = 0;
    let last = null;
    let time = 0;
    let mx = 0, my = 0, px = 0, py = 0;

    function rand(n) {
        const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
        return x - Math.floor(x);
    }

    const agents = [
        { x: -0.89, y: -0.5, z: 0.03, r: 0.37, color: [135, 165, 192], id: 0 },
        { x: 0.86, y: -0.5, z: 0.08, r: 0.37, color: [151, 177, 201], id: 1 },
        { x: 0.72, y: 0.57, z: 0.14, r: 0.35, color: [117, 160, 194], id: 2 },
        { x: -0.72, y: 0.57, z: 0.10, r: 0.35, color: [159, 181, 201], id: 3 }
    ];

    // Fibonacci sphere points create a stable, evenly distributed particle sculpture.
    const dots = [];
    agents.forEach(a => {
        for (let i = 0; i < 230; i++) {
            const u = (i + 0.5) / 230;
            const phi = Math.acos(1 - 2 * u);
            const theta = i * 2.399963;
            const r = a.r * (0.78 + 0.22 * rand(i + 2 + a.id * 500));
            dots.push({
                a,
                x: Math.sin(phi) * Math.cos(theta) * r,
                y: Math.cos(phi) * r,
                z: Math.sin(phi) * Math.sin(theta) * r,
                seed: i + a.id * 300,
                alpha: 0.3 + rand(i + 29) * 0.65
            });
        }
    });

    function project(x, y, z, t, size) {
        const ay = y + Math.sin(t * 0.6 + x) * 0.021;
        const angle = px * 0.2;
        const rx = x * Math.cos(angle) + z * Math.sin(angle);
        const rz = z * Math.cos(angle) - x * Math.sin(angle);
        const f = 1 / (1 + rz * 0.12);
        return [size * 0.5 + rx * size * 0.325 * f,
            size * 0.49 + ay * size * 0.325 * f + py * z * size * 0.05, rz];
    }

    function dot(x, y, r, color, alpha) {
        ctx.fillStyle = `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    function draw(t) {
        const box = canvas.getBoundingClientRect();
        const size = box.width;
        if (!size || !box.height) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.round(size * dpr);
        const height = Math.round(box.height * dpr);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size, box.height);

        const glow = ctx.createRadialGradient(size * 0.5, size * 0.49, 0,
            size * 0.5, size * 0.49, size * 0.49);
        glow.addColorStop(0, 'rgba(54,82,110,.20)');
        glow.addColorStop(1, 'rgba(54,82,110,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, size, box.height);

        px += (mx - px) * 0.055;
        py += (my - py) * 0.055;
        const unit = Math.max(0.6, size / 350);
        const step = Math.floor(t / 2.4) % agents.length;
        const progress = (t % 2.4) / 2.4;
        const elements = [];

        // Small, quiet context fragments around the four agents.
        for (let i = 0; i < 45; i++) {
            const x = (rand(i + 400) - 0.5) * 2.8;
            const y = (rand(i + 700) - 0.5) * 2.45;
            const z = rand(i + 300) * 0.6;
            const p = project(x, y + Math.sin(t * 0.65 + i) * 0.06, z, t, size);
            dot(p[0], p[1], (0.55 + rand(i + 5) * 0.45) * unit,
                [120, 150, 174], 0.13 + Math.sin(t * 0.9 + i) * 0.06);
        }

        // Four translucent memory strata. The active stratum illuminates on a handoff.
        for (let layer = 0; layer < 4; layer++) {
            const yy = (layer - 1.5) * 0.15;
            for (let i = 0; i < 81; i++) {
                const x = (i % 9 - 4) * 0.093;
                const z = (Math.floor(i / 9) - 4) * 0.093;
                const p = project(x + z * 0.44, yy + z * 0.29, 0.15 + z, t, size);
                elements.push({
                    p,
                    r: unit * (0.65 + rand(i + layer * 33) * 0.45),
                    c: layer === step ? [255, 166, 57] : [116, 158, 187],
                    a: layer === step ? 0.56 + 0.33 * Math.sin(t * 2 + i * 0.21) ** 2 :
                        0.34 + 0.18 * rand(i + 20)
                });
            }
        }

        // Distinct agent clouds rotate slowly; depth determines brightness and size.
        dots.forEach(d => {
            const a = d.a;
            const rot = t * 0.24 + a.id * 1.4;
            const xx = d.x * Math.cos(rot) + d.z * Math.sin(rot);
            const zz = d.z * Math.cos(rot) - d.x * Math.sin(rot);
            const breathe = 1 + 0.035 * Math.sin(t * 1.5 + a.id * 1.5);
            const p = project(a.x + xx * breathe,
                a.y + d.y * breathe + Math.sin(t * 0.8 + a.id) * 0.035,
                a.z + zz, t, size);
            const active = a.id === step || a.id === (step + 1) % agents.length;
            const col = active && rand(d.seed + 12) > 0.83 ? [255, 171, 67] : a.color;
            const depth = (zz / a.r + 1) / 2;
            elements.push({
                p,
                c: col,
                r: (0.64 + depth * 0.73) * unit,
                a: d.alpha * (0.38 + depth * 0.62) * (active ? 1 : 0.84)
            });
        });
        elements.sort((a, b) => b.p[2] - a.p[2]);
        for (const d of elements) dot(d.p[0], d.p[1], d.r, d.c, d.a);

        // Discrete packets travel from one agent to memory, then to the next agent.
        const source = agents[step];
        const destination = agents[(step + 1) % agents.length];
        const memory = { x: 0, y: 0, z: 0.15 };
        for (let j = 0; j < 24; j++) {
            const q = (progress - j * 0.009 + 1) % 1;
            let start, end, v;
            if (q < 0.46) {
                start = source; end = memory; v = q / 0.46;
            } else if (q > 0.54) {
                start = memory; end = destination; v = (q - 0.54) / 0.46;
            } else continue;
            const taper = Math.sin(Math.PI * v);
            const x = start.x + (end.x - start.x) * v + Math.sin(j * 2.1) * 0.11 * taper;
            const y = start.y + (end.y - start.y) * v + Math.cos(j * 1.7) * 0.10 * taper;
            const p = project(x, y, 0.02 + taper * 0.25, t, size);
            dot(p[0], p[1], (j < 3 ? 1.6 : 0.9) * unit,
                [255, 168, 60], (0.45 + 0.4 * (1 - j / 24)) * taper);
        }

        ctx.font = `${Math.max(8, 9 * unit)}px ui-monospace, SFMono-Regular, Consolas, monospace`;
        ctx.textAlign = 'center';
        // Number labels follow the original preview's agent positions.
        agents.forEach((a, i) => {
            const p = project(a.x, a.y + a.r + 0.14, a.z, t, size);
            ctx.fillStyle = a.id === step ? '#edb469' : '#93a7b9';
            ctx.fillText('AGENT 0' + (i + 1), p[0], p[1]);
        });
        ctx.fillStyle = '#b4c4d2';
        ctx.fillText('SHARED MEMORY', size * 0.5, size * 0.62);
    }

    function shouldRun() { return !paused && visible && !document.hidden; }

    function stop() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        last = null;
    }

    function tick(now) {
        frame = 0;
        if (!shouldRun()) { last = null; return; }
        if (last === null) last = now;
        const elapsed = Math.min(0.05, Math.max(0, (now - last) / 1000));
        // Draw at most 40 fps while retaining elapsed time for smooth, stable handoffs.
        if (now - last >= 25) {
            time += elapsed;
            last = now;
            draw(time);
        }
        frame = requestAnimationFrame(tick);
    }

    function sync() {
        if (shouldRun()) {
            if (!frame) frame = requestAnimationFrame(tick);
        } else stop();
    }

    function setPaused(value) {
        paused = value;
        toggle.textContent = paused ? '▶' : 'Ⅱ';
        toggle.setAttribute('aria-label', paused ? 'Play agent animation' : 'Pause agent animation');
        toggle.title = paused ? 'Play animation' : 'Pause animation';
        if (paused) { mx = 0; my = 0; }
        sync();
    }

    canvas.addEventListener('pointermove', event => {
        if (paused || motion.matches || event.pointerType === 'touch') return;
        const r = canvas.getBoundingClientRect();
        mx = (event.clientX - r.left) / r.width - 0.5;
        my = (event.clientY - r.top) / r.height - 0.5;
    });
    canvas.addEventListener('pointerleave', () => { mx = 0; my = 0; });
    toggle.addEventListener('click', () => setPaused(!paused));
    document.addEventListener('visibilitychange', sync);
    if (typeof motion.addEventListener === 'function') {
        motion.addEventListener('change', event => setPaused(event.matches));
    }
    if (typeof ResizeObserver === 'function') {
        new ResizeObserver(() => draw(time)).observe(canvas);
    } else window.addEventListener('resize', () => draw(time));
    if (typeof IntersectionObserver === 'function') {
        new IntersectionObserver(entries => {
            visible = entries[0].isIntersecting;
            sync();
        }).observe(canvas);
    }

    // A static sculpture exists even for reduced-motion users; animate only when requested.
    time = 0.6;
    draw(time);
    toggle.hidden = false;
    setPaused(paused);
})();
