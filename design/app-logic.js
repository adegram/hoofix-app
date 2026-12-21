const N = (n) => '₦' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const TR = {
electric: { name: 'Electrician', short: 'Electrician', tint: '#FFE3D4', d: 'M13 2 5 14h6l-1 8 8-12h-6z', base: 8000, hint: 'Two sockets in the kitchen stopped working', sv: [['Repair a socket or switch', 6000], ['Install a ceiling fan', 8500], ['Check all the wiring', 15000]], rq: ['Sockets in the kitchen stopped working', 'Install two ceiling fans in a new flat', 'Changeover switch sparks when we use it'] },
plumber: { name: 'Plumber', short: 'Plumber', tint: '#D5ECEA', d: 'M4 10h9a5 5 0 0 1 5 5v2h-4v-2a1 1 0 0 0-1-1H4zM9 10V6M5.500 6h7M16 20.500v.5', base: 7000, hint: 'The kitchen tap won’t stop dripping', sv: [['Fix a leaking tap', 5000], ['Unblock a sink or drain', 7500], ['Install a toilet', 18000]], rq: ['Kitchen tap won’t stop dripping', 'Bathroom sink is blocked', 'Fit a new water heater'] },
carpenter: { name: 'Carpenter', short: 'Carpenter', tint: '#F6DEC6', d: 'M13.500 9.500 6 20l-3-2.500L11 8M8.500 7 13 3l7 3.500-1.500 4-4-1.500z', base: 12000, hint: 'The wardrobe door came off its hinge', sv: [['Repair a door or hinge', 7000], ['Assemble a bed or wardrobe', 14000], ['Build a shelf', 20000]], rq: ['Wardrobe door came off its hinge', 'Build a TV shelf, about 2 metres', 'Bedroom door doesn’t lock'] },
hair: { name: 'Hairdresser', short: 'Hair', tint: '#FBD9E1', d: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4 8.100 15.900M14.500 14.500 20 20M8.100 8.100 12 12', base: 15000, hint: 'Knotless braids, medium, waist length', sv: [['Knotless braids', 18000], ['Wash and set', 6000], ['Wig install', 10000]], rq: ['Knotless braids at home, medium', 'Wash and blow out for two people', 'Bridal hair on Saturday morning'] },
painter: { name: 'Painter', short: 'Painter', tint: '#E6DAF5', d: 'M4 3h13v6H4zM17 6h3v5h-9v3M9.500 14h3v7h-3z', base: 25000, hint: 'Paint one bedroom, white', sv: [['Paint one room', 25000], ['Paint a gate', 15000], ['Repair and repaint a wall', 12000]], rq: ['Paint one bedroom, white', 'Repaint the front gate', 'Water stain on the ceiling'] },
ac: { name: 'AC repairer', short: 'AC repair', tint: '#D9E3F8', d: 'M3 5h18v8H3zM7 10h10M8 16v3M12 16v4M16 16v3', base: 10000, hint: 'The AC runs but the air isn’t cold', sv: [['Service one AC', 8000], ['Refill gas', 16000], ['Install a new unit', 25000]], rq: ['AC runs but the air isn’t cold', 'Service three units', 'AC is leaking water inside'] },
tailor: { name: 'Tailor', short: 'Tailor', tint: '#FFE9BF', d: 'M6 3h12M6 21h12M8 3v18M16 3v18M8 8h8M8 12h8M8 16h8', base: 9000, hint: 'Take in two pairs of trousers', sv: [['Adjust a dress or trousers', 4000], ['Sew a simple gown', 15000], ['Sew native wear', 22000]], rq: ['Take in two pairs of trousers', 'Sew native wear for a wedding', 'Replace a zip on a dress'] },
tiler: { name: 'Tiler', short: 'Tiler', tint: '#E3EBD3', d: 'M3 5h18v14H3zM3 9.700h18M3 14.300h18M12 5v4.700M8 9.700v4.600M16 9.700v4.600M12 14.300V19', base: 20000, hint: 'Replace five broken floor tiles', sv: [['Replace broken tiles', 10000], ['Tile a bathroom', 45000], ['Regrout a floor', 14000]], rq: ['Replace five broken floor tiles', 'Tile a small bathroom', 'Regrout the kitchen floor'] },
};
const KEYS = ['electric', 'hair', 'carpenter', 'painter', 'plumber', 'ac', 'tailor', 'tiler'];
const FX = [
['Tunde Bakare', 'electric', 4.9, 212, 1.2, 9, 3000, { k: 'hard', s: 0, sh: '#FF6B2C', t: '#FFC94D', bg: '#D9C8F0' }],
['Amaka Obi', 'hair', 4.8, 340, 0.8, 6, 2000, { k: 'bun', s: 2, sh: '#3A1236', bg: '#F7B7C5' }],
['Musa Ibrahim', 'carpenter', 4.7, 158, 2.1, 14, 3500, { k: 'kufi', s: 1, sh: '#FFFFFF', t: '#3A1236', bg: '#FFD3BA' }],
['Blessing Etim', 'painter', 4.9, 96, 1.6, 11, 2500, { k: 'wrap', s: 0, sh: '#FFFFFF', t: '#FF6B2C', bg: '#BFE3E0' }],
['Chidi Nwosu', 'plumber', 4.6, 187, 1.9, 13, 3000, { k: 'cap', s: 1, sh: '#1D6663', t: '#FF6B2C', bg: '#BFE3E0' }],
['Grace Udo', 'electric', 4.8, 121, 2.4, 16, 2500, { k: 'afro', s: 2, sh: '#2C4A8A', bg: '#FFC94D' }],
['Kemi Adeola', 'tailor', 4.9, 264, 1.1, 8, 1500, { k: 'long', s: 0, sh: '#FF6B2C', bg: '#FFE9BF' }],
['Ibrahim Sani', 'ac', 4.7, 143, 3.0, 19, 3500, { k: 'cap', s: 0, sh: '#FFFFFF', t: '#2C4A8A', bg: '#B9C6E4' }],
['Femi Alade', 'electric', 4.6, 74, 3.1, 21, 2000, { k: 'short', s: 1, sh: '#1D6663', bg: '#FFD3BA' }],
['Yusuf Bello', 'tiler', 4.8, 109, 2.7, 17, 3000, { k: 'hard', s: 2, sh: '#3A1236', t: '#FFFFFF', bg: '#D3E2B8' }],
['Zainab Musa', 'hair', 4.9, 205, 1.7, 12, 2500, { k: 'wrap', s: 1, sh: '#8E2F55', t: '#CDB9EE', bg: '#F7B7C5' }],
['Emeka Okoro', 'plumber', 4.8, 131, 2.6, 18, 2500, { k: 'short', s: 0, sh: '#FF6B2C', bg: '#B9C6E4' }],
['Sola Adeyemi', 'carpenter', 4.9, 220, 2.9, 20, 3000, { k: 'cap', s: 2, sh: '#FF6B2C', t: '#3A1236', bg: '#F6DEC6' }],
['Peter Edet', 'painter', 4.5, 63, 3.3, 22, 2000, { k: 'cap', s: 1, sh: '#FFFFFF', t: '#FFFFFF', bg: '#FF8650' }],
['Hauwa Lawal', 'tailor', 4.7, 118, 2.2, 15, 2000, { k: 'wrap', s: 2, sh: '#3A1236', t: '#1D6663', bg: '#F7B7C5' }],
['Victor Ime', 'ac', 4.8, 88, 2.0, 14, 3000, { k: 'hard', s: 1, sh: '#FF6B2C', t: '#FFFFFF', bg: '#BFE3E0' }],
['Dayo Cole', 'tiler', 4.6, 57, 3.4, 23, 2500, { k: 'short', s: 0, sh: '#FFFFFF', bg: '#FFC94D' }],
].map((a, i) => ({ id: i, name: a[0], first: a[0].split(' ')[0], trade: a[1], tradeName: TR[a[1]].name, rating: a[2].toFixed(1), r: a[2], jobs: a[3], km: a[4].toFixed(1), k: a[4], mins: a[5], feeN: a[6], fee: N(a[6]), av: a[7],
services: TR[a[1]].sv.map((s) => ({ n: s[0], p: 'from ' + N(s[1]) })),
reviews: [{ by: 'Ngozi', s: '5.0', t: 'Came on time, explained the problem and left the place clean.' }, { by: 'Daniel', s: '4.8', t: 'The price we agreed was the price I paid.' }] }));
const CLAV = { k: 'long', s: 2, sh: '#2C4A8A', bg: '#FFE3D4' };
const MEAV = { k: 'cap', s: 0, sh: '#FF6B2C', t: '#FFFFFF', bg: '#D9C8F0' };

class Component extends DCLogic {
constructor(props) {
super(props);
const st = (props && props.start) || 'welcome';
const live = ['offers', 'track', 'pay'].includes(st);
this.state = { s: st, hist: [], role: 'client', signup: false, name: '', fname: '', area: '', tel: '', otp: '', q: '', trade: 'electric', sort: 'near', fx: 0, direct: false, desc: '', photo: false, when: 'Now', price: 8000,
job: live ? { trade: 'electric', d: 'Two sockets in the kitchen stopped working', price: 8000, when: 'Now', st: st === 'offers' ? 'open' : 'on', f: 0, step: st === 'pay' ? 3 : 0 } : null,
shown: st === 'offers' ? 3 : 0, gone: [], pay: 'Bank transfer', stars: 5, tags: ['On time'], past: [{ t: 'Knotless braids', f: 1, when: '12 December', p: 18000 }, { t: 'Leaking tap', f: 4, when: '3 December', p: 5000 }, { t: 'Bedroom painted', f: 3, when: '21 November', p: 25000 }],
skill: 'electric', fee: 3000, docs: {}, ready: ['fhome', 'freq', 'fjob', 'fearn'].includes(st), online: true, passed: [], rq: 0, bid: 8000, fstep: 0, code: '', extra: 0, extraJobs: 0, fPast: [],
msgs: {}, draft: '', calling: false, toast: '' };
this.timers = [];
}
componentWillUnmount() { this.timers.forEach(clearTimeout); }
later(f, ms) { this.timers.push(setTimeout(f, ms)); }
go(s, more) { this.setState((o) => ({ s, hist: [...o.hist, o.s], ...(more || {}) })); }
root(s, more) { this.setState({ s, hist: [], ...(more || {}) }); }
say(t) { this.setState({ toast: t }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toast: '' }), 2600); this.timers.push(this.tt); }
renderVals() {
const s = this.state, set = (o) => this.setState(o), inp = (k, f) => (e) => set({ [k]: f ? f(e.target.value) : e.target.value });
const dig = (n) => (v) => v.replace(/\D/g, '').slice(0, n);
const O = '#FF6B2C', INK = '#1E1420', SUB = '#665A67', SF = '#F6F2F5', PL = '#3A1236', GR = '#0B6E43';
const fixerSide = ['fhome', 'freq', 'fwait', 'fjob', 'fdone', 'fearn', 'fme'].includes(s.s) || (s.s === 'chat' && s.role === 'fixer') || (s.calling && s.role === 'fixer');
const cName = s.name.trim() || 'Ada Eze', fName = s.fname.trim() || 'Ade Johnson', area = s.area.trim() || 'Yaba, Lagos';
const chip = (label, on, pick) => ({ label, on, pick, bg: on ? INK : SF, fg: on ? '#FFFFFF' : INK });
const q = s.q.trim().toLowerCase();
let fixers = FX.filter((f) => s.s === 'list' ? f.trade === s.trade : !q || (f.name + ' ' + f.tradeName + ' ' + TR[f.trade].short + ' ' + TR[f.trade].sv.map((v) => v[0]).join(' ')).toLowerCase().includes(q));
if (s.s === 'list') fixers = fixers.slice().sort((a, b) => s.sort === 'near' ? a.k - b.k : s.sort === 'top' ? b.r - a.r : a.feeN - b.feeN);
else if (!q) fixers = fixers.slice(0, 6);
fixers = fixers.map((f) => ({ ...f, open: () => this.go('fixer', { fx: f.id }) }));
const fx = FX[s.fx], job = s.job, jf = FX[job && job.f != null ? job.f : s.fx];
const tr = TR[s.trade];
const openPost = (direct, trade) => this.go('post', { direct, trade: trade || s.trade, price: TR[trade || s.trade].base, desc: '', photo: false, when: 'Now' });
// offers for the posted job
const mult = [1, 1.25, 0.95];
const allOffers = job ? FX.filter((f) => f.trade === job.trade).map((f, i) => { const n = Math.round(job.price * mult[i] / 500) * 500; const same = n === job.price; return { id: f.id, f, n, shown: N(n), note: same ? 'your price' : n > job.price ? N(n - job.price) + ' more' : N(job.price - n) + ' less', noteC: n > job.price ? SUB : GR, no: () => set({ gone: [...s.gone, f.id] }), yes: () => this.root('track', { job: { ...job, price: n, f: f.id, st: 'on', step: 0 } }) }; }) : [];
const offers = allOffers.slice(0, s.shown).filter((o) => !s.gone.includes(o.id));
const step = job ? job.step : 0;
const mkSteps = (labels, cur) => labels.map((label, i) => ({ label, done: i < cur, w: i === cur ? 700 : 500, c: i <= cur ? INK : SUB, bg: i < cur ? GR : i === cur ? O : '#D8CFD7' }));
const jfFirst = jf.first;
const trackT = [[jfFirst + ' is on the way', 'About ' + jf.mins + ' minutes away', jfFirst + ' has arrived'], [jfFirst + ' is at your door', 'Check the face and name match', 'I’ve given the code'], [jfFirst + ' is working', 'You can call or message any time', 'The job is done'], ['Job finished', 'Pay ' + jfFirst + ' to close the job', 'Pay ' + jfFirst]][Math.min(step, 3)];
// fixer requests
const my = TR[s.skill];
const seed = [['Ngozi A.', 1.1, 'Now', 1], ['Daniel O.', 2.4, 'Today, 4 pm', 1.8], ['Halima S.', 3.0, 'Tomorrow', 1.4]];
const mine = job && job.st === 'open' && job.trade === s.skill ? [{ id: 99, by: cName.split(' ')[0] + ' (you, as a Client)', km: '0.6', when: job.when, d: job.d, n: job.price }] : [];
const all = mine.concat(seed.map((a, i) => ({ id: i, by: a[0], km: a[1].toFixed(1), when: a[2], d: my.rq[i], n: Math.round(my.base * a[3] / 500) * 500 })));
const reqs = all.filter((r) => !s.passed.includes(r.id)).map((r) => ({ ...r, shown: N(r.n), bd: r.id === 99 ? O : '#E8E1E7', open: () => this.go('freq', { rq: r.id, rqObj: { ...r, shown: N(r.n) }, bid: r.n }) }));
const rq = s.rqObj || { ...all[0], shown: N(all[0].n) };
const fT = [['Head to ' + rq.by.split(' ')[0], 'I’ve arrived'], ['Start the job', 'Start job'], ['You’re on the job', 'Finish job'], ['Waiting for payment', 'Client has paid']][Math.min(s.fstep, 3)];
const chatKey = fixerSide ? 'r' + rq.id : 'f' + (s.s === 'fixer' || !job || job.f == null || s.chatFx ? s.fx : job.f);
const chatPerson = fixerSide ? null : FX[Number(chatKey.slice(1))];
const base = fixerSide ? [{ me: false, t: 'Hello, are you far?' }, { me: true, t: 'Not far. I’m on my way with my tools.' }] : [{ me: false, t: 'Good day. How can I help you?' }];
const tab = (label, d, key, more) => ({ label, d, cur: s.s === key ? 'page' : 'false', go: () => this.root(key, more), c: s.s === key ? INK : SUB, w: s.s === key ? 700 : 500, sw: s.s === key ? 2.5 : 1.9 });
const HOME = 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', JOBS = 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', USER = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7', WAL = 'M3 6h15v3M3 6v13h18V9H3M16 14h2';
const dn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], now = new Date().getDay();
const week = [14, 21, 9, 26, 32, 38, 12].map((v, i) => [dn[(now + i + 1) % 7], i === 6 ? v + s.extra / 1000 : v]);
const mx = Math.max(...week.map((w) => w[1]));
const live = !!job && (job.st === 'open' || job.st === 'on');
const doc = (k, label, note, d) => ({ label, note: s.docs[k] ? 'Added' : note, d: s.docs[k] ? 'M5 12.500l4.500 4.500L19 7' : d, bg: s.docs[k] ? '#DDF3E6' : SF, tap: () => set({ docs: { ...s.docs, [k]: !s.docs[k] } }) });
const enterFixer = () => s.ready ? this.root('fhome', { role: 'fixer' }) : this.go('fs1', { role: 'fixer' });
return {
is: { [s.s]: true }, toast: s.toast, calling: s.calling,
showCT: ['home', 'cjobs', 'cme'].includes(s.s), showFT: ['fhome', 'fearn', 'fme'].includes(s.s),
cTabs: [tab('Home', HOME, 'home'), tab('Jobs', JOBS, 'cjobs'), tab('Account', USER, 'cme')],
fTabs: [tab('Jobs', JOBS, 'fhome'), tab('Earnings', WAL, 'fearn'), tab('Account', USER, 'fme')],
back: () => this.setState((o) => o.hist.length ? { s: o.hist[o.hist.length - 1], hist: o.hist.slice(0, -1) } : { s: o.role === 'fixer' && o.ready ? 'fhome' : o.job || o.name ? 'home' : 'welcome' }),
toRole: () => this.go('role', { signup: true }), toLogin: () => this.go('phone', { signup: false, role: 'client' }),
pickClient: () => this.go('phone', { role: 'client', signup: true }), pickFixer: () => this.go('phone', { role: 'fixer', signup: true }),
tel: s.tel, setTel: inp('tel', dig(11)), telShown: s.tel || '801 555 0142', toOtp: () => this.go('otp', { otp: '' }), otp: s.otp, setOtp: inp('otp', dig(4)),
afterOtp: () => s.otp.length < 4 ? this.say('Enter all 4 digits') : !s.signup ? this.root('home') : s.role === 'client' ? this.go('cname') : this.go('fs1'),
name: s.name, setName: inp('name'), fname: s.fname, setFname: inp('fname'), area: s.area, setArea: inp('area'),
cName, cFirst: cName.split(' ')[0], fName, fFirst: fName.split(' ')[0], areaShown: area, clAv: CLAV, meAv: MEAV,
clientHome: () => this.root('home', { role: 'client' }), fixerHome: () => this.root('fhome', { role: 'fixer', ready: true }), toFixerMode: enterFixer,
logout: () => this.root('welcome'),
skillTiles: KEYS.map((k) => ({ label: TR[k].name, d: TR[k].d, on: s.skill === k, pick: () => set({ skill: k }), bg: s.skill === k ? O : SF, fg: INK })),
toFs2: () => this.go('fs2'), toFs3: () => this.go('fs3'), visitFee: N(s.fee), feeDn: () => set({ fee: Math.max(500, s.fee - 500) }), feeUp: () => set({ fee: s.fee + 500 }),
docs: [doc('id', 'Your ID', 'NIN, voter’s card or passport', 'M3 5h18v14H3zM8.500 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 16c.5-2 5.500-2 6 0M14.500 9.500h3.500M14.500 13h3.500'), doc('face', 'A clear photo of you', 'So clients know who to expect', USER), doc('work', 'Photos of your work', 'Three or more is best', 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.500 9.500h.010')],
sendDocs: () => ['id', 'face', 'work'].every((k) => s.docs[k]) ? (s.ready ? this.root('fme') : this.root('fok')) : this.say('Add all three so we can check your profile'),
q: s.q, setQ: inp('q'), noQ: !q, fixers, noFixers: !fixers.length,
tradeTiles: KEYS.map((k) => ({ ...TR[k], open: () => this.go('list', { trade: k, q: '' }) })), tradeName: tr.name + 's near you',
sorts: [['near', 'Nearest'], ['top', 'Top rated'], ['low', 'Lowest visit fee']].map((a) => chip(a[1], s.sort === a[0], () => set({ sort: a[0] }))),
fx, bookFixer: () => openPost(true, fx.trade), toPost: () => openPost(false),
postTitle: s.direct ? 'Book ' + fx.name : 'Post a job', openPost: !s.direct, tradeChips: KEYS.map((k) => chip(TR[k].name, s.trade === k, () => set({ trade: k, price: TR[k].base }))),
desc: s.desc, setDesc: inp('desc'), descHint: tr.hint, addPhoto: () => set({ photo: !s.photo }), photoLabel: s.photo ? 'Photo added' : 'Add a photo', photoBg: s.photo ? '#DDF3E6' : SF,
whens: ['Now', 'Today', 'Tomorrow', 'This weekend'].map((w) => chip(w, s.when === w, () => set({ when: w }))),
priceShown: N(s.price), prDn: () => set({ price: Math.max(1000, s.price - 500) }), prUp: () => set({ price: s.price + 500 }),
priceHint: tr.name + 's usually charge from ' + N(tr.sv[0][1]) + '.', postCta: s.direct ? 'Send to ' + fx.first : 'Get offers',
sendJob: () => { const d = s.desc.trim() || tr.hint; const j = { trade: s.trade, d, price: s.price, when: s.when, st: 'open', f: null, step: 0 };
if (s.direct) { this.root('track', { job: { ...j, f: s.fx, st: 'on' } }); this.say(fx.first + ' accepted your job'); }
else { this.root('offers', { job: j, shown: 0, gone: [] }); [900, 2100, 3400].forEach((ms, i) => this.later(() => this.setState((o) => o.job && o.job.st === 'open' ? { shown: Math.max(o.shown, i + 1) } : null), ms)); } },
offers, noOffers: !offers.length, waitText: s.shown && allOffers.length ? 'You declined these offers. Cancel and post again with a different price.' : 'Your job is with fixers nearby. Offers show up here.',
offersHead: offers.length ? offers.length + (offers.length === 1 ? ' fixer wants' : ' fixers want') + ' this job' : s.shown ? 'No offers left' : 'Asking fixers near you',
cancelJob: () => { this.root('home', { job: null }); this.say('Job cancelled'); },
jobTradeName: job ? TR[job.trade].name : '', jobDesc: job ? job.d : '', jobPrice: job ? N(job.price) : '', jf,
trackHead: trackT[0], trackSub: trackT[1], trackCta: trackT[2], showCode: step < 2, trackNext: () => step >= 2 ? this.root('pay', { job: { ...job, step: 3 } }) : set({ job: { ...job, step: step + 1 } }),
trackSteps: mkSteps(['On the way', 'At your door', 'Working', 'Finished and paid'], step),
fixerPos: (fixerSide ? s.fstep : step) === 0 ? 'translate(220 112)' : 'translate(312 246)',
pays: ['Bank transfer', 'Card', 'Cash'].map((m) => ({ label: m, on: s.pay === m, pick: () => set({ pay: m }), bg: s.pay === m ? '#FFE3D4' : SF, ring: s.pay === m ? '7px solid #1E1420' : '2px solid #8D8391' })),
doPay: () => this.root('rate', { stars: 5 }), stars: [1, 2, 3, 4, 5].map((n) => ({ label: n + (n === 1 ? ' star' : ' stars'), fill: n <= s.stars ? O : '#DDD3DC', pick: () => set({ stars: n }) })),
tags: ['On time', 'Neat work', 'Fair price', 'Friendly'].map((t) => chip(t, s.tags.includes(t), () => set({ tags: s.tags.includes(t) ? s.tags.filter((x) => x !== t) : [...s.tags, t] }))),
sendRate: () => { this.root('home', { job: null, past: job ? [{ t: job.d, f: job.f, when: 'Today', p: job.price }, ...s.past] : s.past }); this.say('Thanks. Your rating helps other clients.'); },
liveJob: live, liveTitle: live ? (job.st === 'open' ? 'Waiting for offers' : trackT[0]) : '', openLive: () => this.root(job.st === 'open' ? 'offers' : step >= 3 ? 'pay' : 'track'),
past: s.past.map((j) => ({ ...j, f: FX[j.f], p: N(j.p) })),
online: s.online, offline: !s.online, toggleOnline: () => set({ online: !s.online }), onLabel: s.online ? 'Online' : 'Offline', onBg: s.online ? O : '#55284F', onFg: s.online ? INK : '#FFFFFF', onKnob: s.online ? INK : '#CDB9CB',
todayEarn: N(12000 + s.extra), todayJobs: 1 + s.extraJobs, todayJobsL: s.extraJobs ? 'jobs today' : 'job today', rqFirst: rq.by.split(' ')[0], myTrade: my.name, reqs, rq,
bidShown: N(s.bid), bidDn: () => set({ bid: Math.max(1000, s.bid - 500) }), bidUp: () => set({ bid: s.bid + 500 }),
bidHint: s.bid === rq.n ? 'This matches the client’s price.' : s.bid > rq.n ? N(s.bid - rq.n) + ' more than the client offered.' : N(rq.n - s.bid) + ' less than the client offered.',
bidCta: (s.bid === rq.n ? 'Accept for ' : 'Offer ') + N(s.bid), passReq: () => this.root('fhome', { passed: [...s.passed, rq.id] }),
sendBid: () => { this.root('fwait', { rqObj: rq }); this.later(() => { if (this.state.s === 'fwait') { this.root('fjob', { fstep: 0, code: '' }); this.say(rq.by.split(' ')[0] + ' accepted your offer'); } }, 2200); },
fHead: fT[0], fCta: fT[1], needCode: s.fstep === 1, code: s.code, setCode: inp('code', dig(4)), fSteps: mkSteps(['On the way', 'At the door', 'Working', 'Paid'], s.fstep),
fNext: () => s.fstep === 1 && s.code !== '4182' ? this.say('That code isn’t right. In this prototype it’s 4182.') : s.fstep >= 3 ? this.root('fdone', { extra: s.extra + s.bid, extraJobs: s.extraJobs + 1, passed: [...s.passed, rq.id], fPast: [{ t: rq.d, p: N(s.bid) }, ...s.fPast], job: rq.id === 99 ? null : s.job }) : set({ fstep: s.fstep + 1 }),
balance: N(46500 + s.extra), weekSum: N(week.reduce((a, w) => a + w[1], 0) * 1000), week: week.map((w, i) => ({ d: w[0], k: Math.round(w[1]), h: Math.round(w[1] / mx * 96) + 'px', bg: i === 6 ? O : '#CDB9CB' })),
fPast: s.fPast.concat(my.sv.map((v) => ({ t: v[0], p: N(v[1]) }))),
toChat: () => this.go('chat', { chatFx: s.s === 'fixer' }), chatWith: fixerSide ? rq.by : chatPerson.name, callAv: fixerSide ? CLAV : chatPerson.av,
msgs: base.concat(s.msgs[chatKey] || []).map((m) => ({ t: m.t, side: m.me ? 'flex-end' : 'flex-start', bg: m.me ? '#FFE3D4' : SF })),
draft: s.draft, setDraft: inp('draft'), sendMsg: (e) => { e.preventDefault(); const t = s.draft.trim(); if (!t) return; set({ draft: '', msgs: { ...s.msgs, [chatKey]: [...(s.msgs[chatKey] || []), { me: true, t }] } }); },
call: () => set({ calling: true, chatFx: s.s === 'fixer' || (s.s === 'chat' && s.chatFx) }), endCall: () => set({ calling: false }),
soonAddr: () => this.say('Choosing an address comes with the real app.'), soonPay: () => this.say('Payments come with the real app.'), soonSafe: () => this.say('Every fixer shows an ID and a photo before going live.'), soonWork: () => this.say('Your work photos will show here.'),
};
}
}
