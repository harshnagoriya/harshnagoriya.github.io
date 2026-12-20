/* Deterministic teaching models; not the papers' full experimental implementations. */
(() => {
    'use strict';
    const node = (label, value, detail, tone = 'neutral') => ({label, value: String(value), detail, tone});
    const result = (nodes, headline, detail, tone = 'neutral', chart = null) => ({nodes, headline, detail, tone, chart});
    const models = {
        'semantic-coherence': ({version, policy}) => {
            const changed = version > 1;
            const stale = changed && policy === 'naive';
            const blocked = changed && policy === 'invalidate';
            const rebuilt = changed && policy === 'repair';
            const value = blocked ? 'Withheld' : 'v' + (rebuilt ? version : 1);
            const tone = stale ? 'bad' : blocked ? 'warn' : 'good';
            const detail = stale ? 'Known dependency is stale' : blocked ? 'Needs repair' : rebuilt ? 'Rebuilt from current source' : 'Matches source';
            return result([
                node('Source record', 'v' + version, 'Authoritative', 'good'),
                node('Derived summary', value, detail, tone),
                node('Derived profile', value, detail, tone),
                node('Stale visible records', stale ? 2 : 0, blocked ? '2 known dependents withheld' : '2 cached dependents', stale ? 'bad' : 'good')
            ], stale ? 'Stale memory remains reachable' : blocked ? 'Invalidation prevents stale retrieval' : 'Visible versions match the source',
            stale ? 'Updating the source does not update either derived record.' : blocked ? 'Both known derivatives are withheld. Availability falls until they are rebuilt.' : rebuilt ? 'Both derivatives are rebuilt at the new generation.' : 'The source has not changed, so the saved versions are current.', tone);
        },
        'edge-memory': ({placement, size, budget, rtt, online}) => {
            const share = placement === 'local' ? 1 : placement === 'hybrid' ? 0.25 : 0;
            const local = size * share, fits = local <= budget;
            const remoteLatency = 30 + rtt, reachable = fits ? (online ? 1 : share) : 0;
            const mean = !reachable ? '—' : (online ? Math.round(share * 10 + (1 - share) * remoteLatency) : 10) + ' ms';
            const tone = !fits || reachable === 0 ? 'bad' : reachable < 1 ? 'warn' : 'good';
            return result([
                node('Local index', local + ' MiB', 'Budget: ' + budget + ' MiB', fits ? 'good' : 'bad'),
                node('Remote index', (placement === 'local' ? 0 : size) + ' MiB', online ? 'Network reachable' : 'Network unavailable', online || share === 1 ? 'good' : 'warn'),
                node('Reachable lookups', Math.round(100 * reachable) + '%', 'Assumed workload fraction', tone),
                node('Mean retrieval', mean, 'Hypothetical reachable queries', fits && reachable ? 'good' : 'neutral')
            ], !fits ? 'Placement exceeds local budget' : reachable === 0 ? 'No retrieval path available' : reachable < 1 ? 'Only locally cached lookups are reachable' : 'All modeled lookups are reachable',
            !fits ? 'Choose a smaller index, larger budget, or a placement that stores less locally.' : online ? 'Local lookups cost 10 ms; remote lookups use the assumed processing time plus the round trip.' : 'Disconnection affects lookups that require the remote index. Unreachable queries are excluded from mean latency.', tone, {title: 'Local memory usage', max: Math.max(local, budget), bars: [{label: 'Required', value: local, display: local + ' MiB', tone: fits ? 'good' : 'bad'}, {label: 'Budget', value: budget, display: budget + ' MiB', tone: 'neutral'}]});
        },
        'distributed-state': ({policy, late, online}) => {
            const tombstoneSeen = online;
            const resurrected = tombstoneSeen && late && policy === 'arrival';
            const visibleLocal = !tombstoneSeen || resurrected;
            const fence = policy === 'canonical';
            const visible = fence ? false : visibleLocal;
            const unavailable = fence && !online;
            const localState = visibleLocal ? 'v1 live' : 'v2 tombstone';
            const tone = visible ? 'bad' : unavailable ? 'warn' : 'good';
            return result([
                node('Authority', 'v2 tombstone', 'Revoked record', 'good'),
                node('Worker replica', localState, !online ? 'Missed revocation' : resurrected ? 'Delayed write won' : 'Revocation applied', visibleLocal ? 'bad' : 'good'),
                node('Worker read', unavailable ? 'Unavailable' : visible ? 'v1 visible' : 'Hidden', fence ? 'Canonical check required' : 'Local replica read', tone),
                node('Late write', !late ? 'None' : resurrected ? 'Applied' : !online ? 'Local v1' : 'Rejected', resurrected ? 'Resurrects revoked state' : 'No later valid generation', resurrected ? 'bad' : 'neutral')
            ], visible ? 'Revoked memory remains visible' : unavailable ? 'Read fails closed while disconnected' : 'Revoked memory stays hidden',
            visible ? (!online ? 'Version checks cannot detect an unseen tombstone during disconnection.' : 'Applying delayed writes by arrival order can resurrect older state.') : unavailable ? 'The canonical authority cannot confirm the current generation.' : 'A known tombstone or canonical check prevents this stale read. Physical deletion is not modeled.', tone);
        },
        'handoff': ({policy, owner, generation, authority, postcondition, duplicate}) => {
            const failed = [['ownership', owner], ['input generation', generation], ['authority', authority], ['postcondition', postcondition]].filter(x => !x[1]).map(x => x[0]);
            const guarded = policy === 'verify';
            const blocked = guarded && failed.length > 0;
            const ignored = guarded && !blocked && duplicate;
            const newEffect = !blocked && !ignored;
            const unsafe = newEffect && (duplicate || failed.length > 0);
            const tone = unsafe ? 'bad' : blocked || ignored ? 'warn' : 'good';
            return result([
                node('Ownership', owner ? 'Current' : 'Stale', 'Task token', owner ? 'good' : 'bad'),
                node('Inputs', generation ? 'Current' : 'Stale', 'Input generations', generation ? 'good' : 'bad'),
                node('Authority', authority ? 'Valid' : 'Revoked', 'Capability check', authority ? 'good' : 'bad'),
                node('Postcondition', postcondition ? 'Satisfied' : 'Failed', 'Task contract', postcondition ? 'good' : 'bad'),
                node('Request key', duplicate ? 'Duplicate' : 'New', 'Idempotency key', duplicate ? 'warn' : 'good'),
                node('New effects', newEffect ? 1 : 0, newEffect ? 'Would commit' : 'No additional commit', tone)
            ], blocked ? 'Return rejected' : ignored ? 'Duplicate suppressed' : unsafe ? 'Unsafe return accepted' : 'Return accepted',
            blocked ? 'Failed checks: ' + failed.join(', ') + '.' : ignored ? 'A matching request already committed an effect.' : unsafe ? 'A completion message does not establish current ownership, authority, valid inputs, a satisfied postcondition, or uniqueness.' : 'The selected predicates permit a new effect in this simplified contract.', tone);
        },
        'coordination': ({scenario, policy, tick, timeout}) => {
            let lastProgress = 0, lastMessage = 0, completed = 0;
            if (scenario === 'healthy' || scenario === 'slow') {
                const interval = scenario === 'healthy' ? 3 : 8;
                completed = Math.floor(tick / interval);
                lastProgress = completed * interval;
                lastMessage = lastProgress;
            } else if (scenario === 'chatter' || scenario === 'cycle') {
                lastMessage = tick;
            }
            const last = policy === 'messages' ? lastMessage : lastProgress;
            const idle = tick - last, suspect = idle >= timeout;
            const noProgress = tick >= timeout && (scenario === 'silent' || scenario === 'cycle' || scenario === 'chatter');
            const missed = !suspect && noProgress;
            const tone = missed ? 'bad' : suspect ? 'warn' : 'good';
            return result([
                node('Last message', 't=' + lastMessage, tick - lastMessage + ' ticks ago'),
                node('Last progress', 't=' + lastProgress, tick - lastProgress + ' ticks ago'),
                node('Completed units', completed, 'Progress witnesses', completed ? 'good' : 'neutral'),
                node('Monitor', suspect ? 'Suspect' : 'Clear', idle + ' ticks idle by selected signal', tone)
            ], missed ? 'Activity masks lack of progress' : suspect ? 'Inactivity threshold reached' : 'No inactivity alert',
            suspect ? (scenario === 'slow' || scenario === 'healthy' ? 'Valid execution may be slow; investigate before retrying or canceling.' : 'Inspect task ownership and dependency state before choosing a recovery action.') : missed ? 'Messages continue without completing any work. A progress-based monitor would raise a suspicion.' : 'The selected inactivity signal has not crossed its threshold. This does not certify completion.', tone, {title: 'Inactivity compared with threshold', max: Math.max(timeout, tick, 1), bars: [{label: 'Message age', value: tick-lastMessage, display: (tick-lastMessage) + ' ticks', tone: 'neutral'}, {label: 'Progress age', value: tick-lastProgress, display: (tick-lastProgress) + ' ticks', tone: tick-lastProgress >= timeout ? 'warn' : 'good'}, {label: 'Threshold', value: timeout, display: timeout + ' ticks', tone: 'neutral'}]});
        },
        'source-changes': ({granularity, lineage, validate}) => {
            const withheldAffected = lineage;
            const withheldUnaffected = lineage && granularity === 'item';
            const staleCommit = !(lineage && validate);
            const staleRead = !withheldAffected;
            const tone = staleCommit || staleRead ? 'bad' : withheldUnaffected ? 'warn' : 'good';
            return result([
                node('Corrected source', 'v2', 'Worker snapshot: v1', 'good'),
                node('Affected unit', withheldAffected ? 'Withheld' : 'v1 visible', lineage ? 'Dependency recorded' : 'Dependency missing', withheldAffected ? 'warn' : 'bad'),
                node('Unaffected unit', withheldUnaffected ? 'Withheld' : 'Available', 'Does not depend on changed field', withheldUnaffected ? 'warn' : 'good'),
                node('Worker result', staleCommit ? 'Accepted stale' : 'Rejected', validate ? 'Generation check enabled' : 'Unchecked', staleCommit ? 'bad' : 'good')
            ], staleCommit || staleRead ? 'Stale state escapes the guard' : withheldUnaffected ? 'Safe, but an unaffected read is blocked' : 'Affected reads and stale returns are blocked',
            !lineage ? 'Without the dependency, the receiver cannot know which input generation must be compared.' : !validate ? 'Memory invalidation alone does not validate results already in flight.' : withheldUnaffected ? 'Item-wide invalidation hides the unaffected unit too.' : 'Unit-level tracking preserves the unaffected unit while a return check rejects the v1 result.', tone);
        },
        'workflow-completion': ({parent, child, tick}) => {
            const p = 2 + parent, c = 6 + child, safe = Math.max(p, c);
            const visibleStopped = tick >= p, certified = tick >= safe, early = p < 6;
            const reportStatus = at => tick >= at ? 'Received' : 'Pending';
            const naiveStatus = !visibleStopped ? 'Waiting' : early ? 'Early stop' : p < safe ? 'Uncertified stop' : 'Stopped';
            const tone = visibleStopped && early ? 'bad' : visibleStopped && !certified ? 'warn' : certified ? 'good' : 'neutral';
            return result([
                node('Parent report', reportStatus(p), 'Arrival t=' + p, tick >= p ? 'good' : 'neutral'),
                node('Child report', reportStatus(c), 'Arrival t=' + c + (c < p ? ' · before parent' : ''), tick >= c ? 'good' : 'neutral'),
                node('Visible-list rule', naiveStatus, 'Decision t=' + p, visibleStopped && early ? 'bad' : visibleStopped && p < safe ? 'warn' : 'neutral'),
                node('Parent-first rule', certified ? 'Certified' : 'Waiting', 'Decision t=' + safe, certified ? 'good' : 'neutral')
            ], certified ? (early ? 'Certified now; visible-list rule stopped early' : 'Execution completion certified') : visibleStopped ? (early ? 'Visible-list rule has stopped too early' : 'Visible-list rule stopped without all reports') : 'Supervisor is waiting for reports',
            'The child actually finishes at t=6. The parent-first rule cannot certify until both reports arrive' + (c < p ? '; the child report is buffered until its parent arrives.' : '.') + ' Decision times are computed from this fixed two-task schedule.', tone, {title: 'Execution and report timeline (ticks from start)', max: 18, bars: [{label: 'Child finishes', value: 6, display: 't=6', tone: 'neutral'}, {label: 'Visible-list stops', value: p, display: 't=' + p, tone: early ? 'bad' : 'warn'}, {label: 'Parent-first certifies', value: safe, display: 't=' + safe, tone: 'good'}, {label: 'Observation tick', value: tick, display: 't=' + tick, tone: 'neutral'}]});
        }
    };
    // Export the pure models for deterministic unit testing.
    if (typeof module !== 'undefined' && module.exports) module.exports = models;
    if (typeof document === 'undefined') return;
    function element(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    for (const form of document.querySelectorAll('form[data-model]')) {
        const model = models[form.dataset.model], output = form.querySelector('[data-result]');
        if (!model || !output) continue;
        function render() {
            const values = {};
            for (const input of form.querySelectorAll('input[name], select[name]')) {
                values[input.name] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
                if (input.type === 'range') {
                    const label = form.querySelector('[data-value="' + input.name + '"]');
                    if (label) label.textContent = input.value + (input.dataset.unit || '');
                }
            }
            const data = model(values), grid = element('div', 'rl-nodes');
            for (const item of data.nodes) {
                const card = element('div', 'rl-node');
                card.dataset.tone = item.tone;
                card.append(element('span', '', item.label), element('strong', '', item.value), element('small', '', item.detail));
                grid.append(card);
            }
            const summary = element('div', 'rl-summary');
            summary.dataset.tone = data.tone;
            summary.append(element('strong', '', data.headline), element('span', '', data.detail));
            output.replaceChildren(grid);
            if (data.chart) {
                const chart = element('div', 'rl-chart');
                chart.append(element('p', 'rl-chart-title', data.chart.title));
                for (const bar of data.chart.bars) {
                    const row = element('div', 'rl-bar-row'), track = element('div', 'rl-bar-track'), fill = element('span', 'rl-bar-fill');
                    fill.dataset.tone = bar.tone;
                    fill.style.width = (100 * bar.value / data.chart.max) + '%';
                    track.setAttribute('aria-hidden', 'true');
                    track.append(fill);
                    row.append(element('span', 'rl-bar-label', bar.label), track, element('span', 'rl-bar-value', bar.display));
                    chart.append(row);
                }
                output.append(chart);
            }
            output.append(summary);
        }
        form.addEventListener('input', render);
        form.addEventListener('change', render);
        form.addEventListener('submit', event => event.preventDefault());
        form.addEventListener('reset', () => requestAnimationFrame(render));
        render();
    }
})();
