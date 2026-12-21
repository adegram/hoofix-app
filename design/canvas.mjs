import fs from 'node:fs';
import {page,FONT} from './lib.mjs';
const mini=(file,start,title)=>page({file,title,w:390,h:844,body:`<div style="width: 390px; height: 844px; overflow: hidden; background: #FFFFFF; ${FONT}"><dc-import name="Main" start="${start}" hint-size="390px,844px"></dc-import></div>`});
const site=fs.existsSync('project/Website.dc.html');
const boards={},order=[];const add=(f,e)=>{boards[f]=e;order.push(f)};
add('Main.dc.html',{x:0,y:0,w:390,h:844,title:'Hoofix app: start here',page:'try',is_interactive:true,radius:36});
mini('FixerApp.dc.html','fhome','Hoofix app, Fixer side');
add('FixerApp.dc.html',{x:500,y:0,w:390,h:844,title:'Fixer side: skip sign-up',page:'try',is_interactive:true,radius:36});
if(site)add('Website.dc.html',{x:1040,y:0,w:1280,h:+(process.argv[2]||6000),title:'Website',page:'try',is_interactive:true,expand:'fill'});
const rowA=[['ScreenRole','role','Choose a side'],['ScreenHome','home','Client home'],['ScreenFixer','fixer','Fixer profile'],['ScreenPost','post','Post a job'],['ScreenOffers','offers','Compare offers'],['ScreenTrack','track','Track the fixer'],['ScreenPay','pay','Pay']];
const rowB=[['ScreenSkill','fs1','Pick a skill'],['ScreenJobs','fhome','Jobs near you'],['ScreenRequest','freq','Answer a request'],['ScreenOnJob','fjob','On the job'],['ScreenEarnings','fearn','Earnings']];
[[rowA,0],[rowB,1240]].forEach(([r,y])=>r.forEach(([f,s,t],i)=>{mini(f+'.dc.html',s,t);add(f+'.dc.html',{x:i*470,y,w:390,h:844,title:t,page:'screens',is_interactive:true,radius:36})}));
add('Room.dc.html',{x:0,y:0,w:300,h:300,title:'Trade scene',page:'parts'});add('Avatar.dc.html',{x:380,y:0,w:80,h:80,title:'Portrait',page:'parts'});
fs.writeFileSync('project/canvas.json',JSON.stringify({v:3,createdOnFiles:{v:1,at:new Date().toISOString()},title:'Hoofix app and website prototype',launch:{view:'canvas',page:'try'},pages:[{id:'try',name:'Try it'},{id:'screens',name:'All screens'},{id:'parts',name:'Drawing parts'}],boards,order,notes:{
c1:{x:0,y:-240,text:'Client side',kind:'title1',maxW:3210,page:'screens'},c2:{x:0,y:1000,text:'Fixer side',kind:'title1',maxW:2270,page:'screens'},
s1:{x:0,y:920,w:390,text:'Press Play on a phone to use it. People, prices and jobs are samples. Post a job as a Client, then switch to Fixer with the same skill to see your own job arrive.',page:'try'}},designSystems:[]},null,1));
