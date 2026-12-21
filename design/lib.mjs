import fs from 'node:fs';
export const C={ink:'#1E1420',sub:'#665A67',line:'#E8E1E7',surf:'#F6F2F5',org:'#FF6B2C',plum:'#3A1236',peach:'#FFE3D4',green:'#0B6E43',greenbg:'#DDF3E6',lilac:'#D9C8F0'};
export const FONT="font-family: Onest, 'Helvetica Neue', Arial, sans-serif";
export const P={back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',phone:'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',chat:'M4 5h16v11H10l-5 4v-4H4z',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.5 16.5 21 21',pin:'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',shield:'M12 3l8 3v6c0 5-3.500 7.800-8 9-4.500-1.200-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',jobs:'M3 8h18v12H3zM8 8V5h8v3M3 13h18',wallet:'M3 6h15v3M3 6v13h18V9H3M16 14h2',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7',plus:'M12 5v14M5 12h14',minus:'M5 12h14',camera:'M3 8h4l2-3h6l2 3h4v11H3zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',send:'M4 12 20 4l-5 16-3-7z',close:'M6 6l12 12M18 6 6 18',check:'M5 12.500l4.500 4.500L19 7',swap:'M4 8h14l-4-4M20 16H6l4 4',id:'M3 5h18v14H3zM8.500 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 16c.5-2 5.500-2 6 0M14.500 9.500h3.500M14.500 13h3.500',menu:'M4 7h16M4 12h16M4 17h16'};
export const ic=(d,s=22,c='currentColor',w=2)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none; display: block"><path d="${P[d]||d}"></path></svg>`;
export const star=(s=15,c=C.org)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${c}" aria-hidden="true" style="flex: none; display: block"><path d="M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.700 6.800-.8z"></path></svg>`;
export const nut=(s,c,hole)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" style="display: block; flex: none"><path fill-rule="evenodd" fill="${c}" d="M7.200 1.800h9.600L22.500 12l-5.700 10.200H7.200L1.500 12zM12 6.800a5.200 5.200 0 1 0 0 10.400 5.200 5.200 0 0 0 0-10.400z"></path></svg>`;
export const logo=(px,ink,acc)=>`<span role="img" aria-label="Hoofix" style="display: inline-flex; align-items: flex-end; font-weight: 800; font-size: ${px}px; line-height: 1; letter-spacing: -0.04em; color: ${ink}"><span aria-hidden="true">h</span><span aria-hidden="true" style="display: flex; gap: ${Math.max(1,Math.round(px*.02))}px; margin: 0 ${Math.round(px*.05)}px ${Math.round(px*.13)}px ${Math.round(px*.05)}px">${nut(Math.round(px*.62),acc)}${nut(Math.round(px*.62),acc)}</span><span aria-hidden="true">fix</span></span>`;
export function page({file,title,body,script='class Component extends DCLogic { renderVals() { return {}; } }',props={},w,h,css=''}){
 const dp=JSON.stringify({...props,$preview:{width:w,height:h}}).replace(/&/g,'&amp;').replace(/'/g,'&#39;');
 fs.writeFileSync(new URL('./project/'+file,import.meta.url),`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700;800&amp;display=swap">
<style>
body{margin:0}${css}
</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${dp}'>
${script}
</script>
</body>
</html>
`);}
