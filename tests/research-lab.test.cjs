const assert = require('node:assert/strict');
const m = require('../lab/research-lab.js');
const val = (r, label) => r.nodes.find(n => n.label === label).value;
let n = 0;
function eq(a,b){assert.equal(a,b);n++}
for (const version of [1,2,5]) for (const policy of ['naive','invalidate','repair']) {
    const r=m['semantic-coherence']({version,policy}); eq(val(r,'Stale visible records'),version>1&&policy==='naive'?'2':'0');
    eq(val(r,'Derived summary'),version>1&&policy==='invalidate'?'Withheld':'v'+(policy==='repair'?version:1));
}
for(const placement of ['local','hybrid','remote'])for(const online of [false,true])for(const budget of [64,1024]){
    const r=m['edge-memory']({placement,size:512,budget,rtt:80,online});
    const share={local:1,hybrid:.25,remote:0}[placement], fits=512*share<=budget;
    eq(val(r,'Reachable lookups'),100*(fits?(online?1:share):0)+'%');
    eq(val(r,'Remote index'),(placement==='local'?0:512)+' MiB');
}
for(const policy of ['arrival','version','canonical'])for(const online of [false,true])for(const late of [false,true]){
    const r=m['distributed-state']({policy,late,online});
    eq(val(r,'Worker read'),policy==='canonical'?(online?'Hidden':'Unavailable'):!online||late&&policy==='arrival'?'v1 visible':'Hidden');
}
for(const policy of ['trust','verify'])for(let mask=0;mask<32;mask++){
    const input=Object.fromEntries(['owner','generation','authority','postcondition','duplicate'].map((key,i)=>[key,!!(mask&(1<<i))]));
    eq(val(m.handoff({policy,...input}),'New effects'),policy==='trust'||mask===15?'1':'0');
}
eq(m.coordination({scenario:'chatter',policy:'messages',tick:9,timeout:5}).headline,'Activity masks lack of progress');
eq(val(m.coordination({scenario:'chatter',policy:'progress',tick:9,timeout:5}),'Monitor'),'Suspect');
eq(val(m.coordination({scenario:'slow',policy:'progress',tick:5,timeout:5}),'Monitor'),'Suspect');
for(const granularity of ['item','unit'])for(const lineage of [false,true])for(const validate of [false,true]){
    const r=m['source-changes']({granularity,lineage,validate});eq(val(r,'Worker result'),lineage&&validate?'Rejected':'Accepted stale');
    eq(val(r,'Unaffected unit'),lineage&&granularity==='item'?'Withheld':'Available');
}
for(let parent=0;parent<=12;parent++)for(let child=0;child<=12;child++)for(let tick=0;tick<=18;tick++){
    const r=m['workflow-completion']({parent,child,tick});eq(val(r,'Parent-first rule'),tick>=Math.max(parent+2,child+6)?'Certified':'Waiting');
    eq(val(r,'Visible-list rule'),tick<parent+2?'Waiting':parent+2<6?'Early stop':parent+2<child+6?'Uncertified stop':'Stopped');
}
console.log(n+' assertions passed');
