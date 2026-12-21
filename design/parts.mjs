import {page} from './lib.mjs';
page({file:'Avatar.dc.html',title:'Fixer portrait',w:80,h:80,props:{p:{editor:null},size:{editor:null}},
body:`<div style="width: {{ size }}; height: {{ size }}; border-radius: 28%; overflow: hidden; flex: none; background: {{ p.bg }}">
<svg viewBox="0 0 80 80" width="100%" height="100%" aria-hidden="true" style="display: block">
<path d="{{ p.backPath }}" fill="{{ p.hair }}"></path>
<path d="M8 82c0-19 13-27 32-27s32 8 32 27z" fill="{{ p.shirt }}"></path>
<path d="M33 44h14v13c-2 5-12 5-14 0z" fill="{{ p.shade }}"></path>
<ellipse cx="40" cy="34" rx="14.500" ry="17" fill="{{ p.skin }}"></ellipse>
<circle cx="25.500" cy="36" r="3" fill="{{ p.shade }}"></circle><circle cx="54.500" cy="36" r="3" fill="{{ p.shade }}"></circle>
<circle cx="34.500" cy="34" r="1.700" fill="#1E1420"></circle><circle cx="45.500" cy="34" r="1.700" fill="#1E1420"></circle>
<path d="M34.500 41.500c2.500 3.500 8.500 3.500 11 0" fill="none" stroke="#1E1420" stroke-width="1.800" stroke-linecap="round"></path>
<path d="{{ p.frontPath }}" fill="{{ p.top }}"></path>
</svg></div>`,
script:`class Component extends DCLogic {
renderVals() {
const B = { afro: 'M40 5c15 0 24 10 23 24S53 49 40 49 16 43 17 29 25 5 40 5z', bun: 'M40 1a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', long: 'M22 60V30c0-13 8-19 18-19s18 6 18 19v30z' };
const S = 'M25 33c-2-15 6-21 15-21s17 6 15 21c-3-8-8-10-15-10s-12 2-15 10z';
const F = { short: S, afro: S, bun: S, long: S, hard: 'M24 27c0-12 7-18 16-18s16 6 16 18h4v4.500H20V27z', cap: 'M25 25c0-11 6-16 15-16s15 5 15 16l10 1.500v3H25z', wrap: 'M24 30C20 14 29 5 42 5s20 10 14 25c-4-6-9-8-16-8s-12 2-16 8z', kufi: 'M26 27V17c0-4 6-6 14-6s14 2 14 6v10c-4-2.500-9-3.500-14-3.500S30 24.500 26 27z' };
const q = this.props.p || {}; const k = q.k || 'hard';
const skins = [['#7A4A2E', '#643A22'], ['#5B3522', '#472817'], ['#96603D', '#7C4D2F']][q.s || 0];
const own = k === 'hard' || k === 'cap' || k === 'wrap' || k === 'kufi';
return { size: this.props.size || '80px', p: { bg: q.bg || '#FFD3BA', shirt: q.sh || '#3A1236', skin: skins[0], shade: skins[1], hair: '#24151A', backPath: B[k] || 'M0 0', frontPath: F[k], top: own ? (q.t || '#FF6B2C') : '#24151A' } };
}
}`});
// Rooms: a cutaway house, one trade per room. Limbs are thick round strokes.
const limb=(d,c,w=16)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"></path>`;
const R=(x,y,w,h,f,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" rx="${r}"></rect>`;
const pa=(d,f)=>`<path d="${d}" fill="${f}"></path>`, ci=(x,y,r,f,o='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}></circle>`;
const S1='#7A4A2E',S2='#5B3522',S3='#96603D',K='#24151A',O='#FF6B2C',PL='#3A1236';
const rooms={
electric:`${R(0,0,300,300,'#5A2454')}${R(0,262,300,38,'#2B0F2E')}${ci(212,82,84,'#FFB547','opacity="0.2"')}${ci(212,82,52,'#FFB547','opacity="0.28"')}
${R(26,96,62,82,'#7B3A73',4)}${R(33,103,48,68,'#CDB9EE',2)}${pa('M33 145l16-18 14 14 8-8 10 12v26H33z','#8D6BBE')}
${R(210,0,4,44,K)}${pa('M192 58c2-12 10-16 20-16s18 4 20 16z',O)}${ci(212,72,13,'#FFE9B8')}
${limb('M126 264 156 128','#E8DDE8',7)}${limb('M208 264 178 128','#C5B2C7',7)}${limb('M134 232h66M141 200h52M148 168h38','#E8DDE8',6)}
${limb('M158 146l-10 28-2 24','#2C4A8A',18)}${limb('M170 146l8 26 0 26','#243D74',18)}${R(134,196,24,9,K,4)}${R(168,196,24,9,K,4)}
${pa('M146 100c0-10 7-14 18-14s18 5 18 14v50h-36z',O)}${limb('M152 104l-14 22 12 16','#E05417',13)}${ci(152,144,7,S2)}
${limb('M177 102l18-10 10-14','#FF8650',13)}${ci(206,78,7,S1)}
${R(158,74,12,16,S2)}${ci(164,62,16,S1)}${pa('M145 58c0-13 9-20 19-20s19 7 19 20h5v5h-48v-5z','#FFC94D')}`,
carpenter:`${R(0,0,300,300,'#FFD3BA')}${R(0,262,300,38,'#C9744A')}${R(36,40,110,8,'#A9552F')}${R(48,48,8,40,'#8D8391')}${pa('M40 84h24v12H40z',PL)}${pa('M84 48h10l6 50h-22z','#B9AEBB')}${R(84,40,10,14,O)}${R(118,48,7,48,O)}${R(110,92,23,9,'#8D8391')}
${R(206,34,64,78,'#FFFFFF',3)}${R(212,40,52,66,'#A9D6E5')}${pa('M212 82l18-14 14 12 20-16v42h-52z','#5D9E78')}${R(236,40,4,66,'#FFFFFF')}
${limb('M150 200l-8 34-2 26','#2C4A8A',20)}${limb('M164 200l12 30 2 30','#243D74',20)}${R(126,254,30,11,K,5)}${R(166,254,30,11,K,5)}
${pa('M136 142c0-12 8-18 21-18s21 6 21 18v62h-42z','#FFFFFF')}${pa('M144 152h27v52h-27z',PL)}${limb('M146 152v-24M169 152v-24',PL,5)}
${R(151,110,13,18,S3)}${ci(158,96,18,'#96603D')}${pa('M139 94c-1-14 8-20 19-20s20 6 19 20c-4-7-9-9-19-9s-15 2-19 9z',K)}
${R(174,188,122,12,'#A9552F',2)}${R(186,200,11,64,'#8C4424')}${R(272,200,11,64,'#8C4424')}${R(196,176,96,12,'#E9A877',2)}
${limb('M172 142l22 10 22 14','#F1E8EF',14)}${ci(218,168,8,S3)}${pa('M214 162l58 10-2 6-60-2z','#B9AEBB')}${R(204,160,18,18,O,5)}
${limb('M142 146l8 28 40 4','#FFFFFF',14)}${ci(194,176,8,'#7C4D2F')}${pa('M206 258c10-8 18-3 22 4h-30z','#E9A877')}`,
hair:`${R(0,0,300,300,'#F7B7C5')}${R(0,262,300,38,'#8E2F55')}${R(178,36,88,122,O,44)}${R(186,44,72,106,'#FBE3EA',36)}${pa('M196 120l44-56 8 8-46 58z','#FFFFFF')}${R(170,166,110,9,PL,2)}${R(190,146,11,20,PL,3)}${R(208,152,14,14,'#FFFFFF',3)}${R(240,142,9,24,'#5D9E78',3)}
${R(126,206,62,14,PL,7)}${R(172,166,14,50,PL,7)}${R(150,218,10,38,K)}${R(128,254,54,8,K,4)}
${limb('M148 206l-24 2-4 40','#243D74',18)}${pa('M132 158c0-10 8-14 20-14s20 5 20 14v44h-40z','#FFFFFF')}${pa('M128 164c0-12 12-18 24-18s24 6 24 20l4 38h-54z',PL)}
${R(146,132,12,16,'#472817')}${ci(152,116,26,K)}${ci(152,122,16,S2)}${pa('M135 118c2-12 8-16 17-16s16 4 17 16c-5-6-10-8-17-8s-13 2-17 8z',K)}
${limb('M78 196l-6 34 0 28','#2C4A8A',19)}${limb('M90 196l8 32 0 30','#243D74',19)}${R(56,254,28,10,'#FFFFFF',5)}${R(86,254,28,10,'#FFFFFF',5)}
${pa('M62 128c0-12 9-17 22-17s22 6 22 17v72H62z',O)}${limb('M99 130l18-10 12-10','#FF8650',13)}${ci(131,108,7,S3)}${limb('M68 132l14 24 38-22','#E05417',13)}${ci(122,132,7,'#7C4D2F')}${pa('M124 128l22-10 2 4-20 13z','#B9AEBB')}
${R(78,96,12,18,'#7C4D2F')}${ci(84,82,17,S3)}${ci(84,54,13,K)}${pa('M66 80c-1-14 8-19 18-19s19 5 18 19c-4-7-9-9-18-9s-14 2-18 9z',K)}`,
painter:`${R(0,0,300,300,'#D9C8F0')}${pa('M0 0h176v262H0z',O)}${pa('M176 0h20v170h-20zM196 0h22v128h-22z',O)}${R(0,262,300,38,'#7B5AA6')}${pa('M20 262h260l14 16H6z','#F1E8EF')}
${R(246,150,46,112,'#FFFFFF',3)}${R(252,156,34,50,'#CDB9EE')}${R(252,212,34,44,'#CDB9EE')}${ci(256,208,3,K)}
${limb('M116 200l-8 32-2 26','#FFFFFF',20)}${limb('M130 200l10 30 2 28','#E8DDE8',20)}${R(90,254,30,11,K,5)}${R(130,254,30,11,K,5)}
${pa('M102 144c0-12 8-18 21-18s21 6 21 18v62h-42z','#FFFFFF')}${pa('M110 156h26v50h-26z','#F1E8EF')}${ci(116,180,5,O)}${ci(130,194,4,PL)}
${limb('M108 146l-14 28 10 22','#E8DDE8',14)}${ci(105,198,8,S2)}
${limb('M164 124 208 70',K,5)}${R(196,48,46,20,'#FFFFFF',8)}${R(200,50,38,16,'#FF8650',6)}
${limb('M138 144l20-12 14-16','#FFFFFF',14)}${ci(173,114,8,S1)}
${R(117,112,12,18,S2)}${ci(123,98,18,S1)}${pa('M103 92C100 76 110 66 124 66s24 10 19 26c-5-5-11-7-20-7s-15 2-20 7z',PL)}
${pa('M42 226h44l-5 36H47z','#B9AEBB')}${R(38,220,52,9,'#8D8391',4)}${pa('M46 222h36v8c-4 8-8 2-12 6s-10 0-14-2-10 0-10-6z',O)}`,
plumber:`${R(0,0,300,300,'#BFE3E0')}<path d="M0 60h300M0 120h300M0 180h300M60 0v262M120 0v262M180 0v262M240 0v262" stroke="#D8F0EE" stroke-width="4"></path>${R(0,262,300,38,'#1D6663')}
${R(140,128,150,14,'#FFFFFF',3)}${pa('M166 142h98c-3 24-18 32-49 32s-46-8-49-32z','#EAF6F5')}${limb('M220 128v-34c0-16 26-16 26 0v8','#8D8391',9)}${R(208,120,24,9,'#6C6270',4)}
${limb('M215 174v26c0 18 32 18 32 0v-8h30','#8D8391',11)}${R(206,186,18,10,O,2)}${pa('M226 224c5 8 8 12 8 17a8 8 0 0 1-16 0c0-5 3-9 8-17z','#2F8FC4')}${pa('M196 262c0-8 60-8 60 0z','#2F8FC4')}
${limb('M94 218l38 4 0 36','#2C4A8A',21)}${limb('M88 222l-10 30 44 6','#243D74',21)}${R(122,254,30,10,K,5)}
${pa('M70 158c2-14 12-18 24-16s20 10 18 22l-6 60H72z',PL)}${limb('M106 162l32 22 34 6','#5A2454',14)}${ci(176,190,8,S2)}${pa('M170 184l34 2v8l-34 3zM200 178h14v8h-7v8h7v8h-14z','#E05417')}
${limb('M80 164l12 34 34 0','#4A1B46',14)}${ci(130,198,8,'#472817')}${R(88,126,13,20,'#472817')}${ci(97,114,18,S2)}${pa('M78 110c0-13 8-19 19-19s18 6 18 19l13 2v5H78z',O)}
${R(20,234,48,28,O,4)}<path d="M32 234v-8h24v8" fill="none" stroke="${K}" stroke-width="5"></path>`,
ac:`${R(0,0,300,300,'#2C4A8A')}${R(0,262,300,38,'#16264C')}${R(150,40,124,48,'#FFFFFF',8)}${R(160,72,104,8,'#B9C6E4',4)}${ci(260,54,4,O)}
<path d="M170 100c-8 10 8 18 0 30M200 100c-8 10 8 18 0 30M230 100c-8 10 8 18 0 30" fill="none" stroke="#8FB2EE" stroke-width="5" stroke-linecap="round"></path>
${R(210,196,78,66,'#FFB547',10)}${R(196,226,96,36,'#FF8650',10)}
${limb('M92 264l16-104','#E8DDE8',7)}${limb('M166 264 150 160','#C5B2C7',7)}${limb('M98 234h62M103 206h52','#E8DDE8',6)}
${limb('M122 150l-8 26-2 26','#1E1420',18)}${limb('M136 150l8 24 2 28','#2B0F2E',18)}${R(100,200,24,9,O,4)}${R(136,200,24,9,O,4)}
${pa('M110 106c0-10 7-15 19-15s19 5 19 15v50h-38z','#FFFFFF')}${pa('M110 122h38v8h-38z',O)}${limb('M116 110l-14 22 14 14','#E8DDE8',13)}${ci(118,148,7,S3)}${limb('M143 108l18-12 8-16','#FFFFFF',13)}${ci(170,78,7,S3)}${R(166,60,5,18,O,2)}
${R(123,78,12,16,'#7C4D2F')}${ci(129,66,16,S3)}${pa('M112 62V52c0-5 7-7 17-7s17 2 17 7v10c-5-3-11-4-17-4s-12 1-17 4z',O)}
${R(22,60,54,76,'#B9C6E4',3)}${R(28,66,42,64,'#FFD3BA')}${ci(50,92,14,O)}`};
page({file:'Room.dc.html',title:'Trade scene',w:300,h:300,props:{kind:{editor:'enum',options:Object.keys(rooms),default:'electric'},view:{editor:null}},
body:`<div style="width: 100%; height: 100%; min-height: 40px; overflow: hidden">
${Object.entries(rooms).map(([k,s])=>`<sc-if value="{{ is.${k} }}" hint-placeholder-val="{{ ${k==='electric'} }}"><svg viewBox="{{ view }}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="display: block">${s}</svg></sc-if>`).join('\n')}
</div>`,script:`class Component extends DCLogic {
renderVals() { return { view: this.props.view || '0 0 300 300', is: { [this.props.kind || 'electric']: true } }; }
}`});
// quick local contact sheet
import fs from 'node:fs';
fs.writeFileSync(new URL('./rooms.html',import.meta.url),`<body style="margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:1000px">${Object.values(rooms).map(s=>`<svg viewBox="0 0 300 300">${s}</svg>`).join('')}</body>`);
