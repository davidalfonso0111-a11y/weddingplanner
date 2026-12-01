/* Belles Creators · Atelier — department studios.
   Showroom (styliste): design wedding outfits on a bride and a groom figure, layer by layer,
   draw on top, and let the AI turn the sketch into a realistic photo.
   Decor Studio (Decoration): dress a dinner table or a ceremony, check it against the inventory,
   and let the AI turn the setup (or a photo of the venue) into a realistic image.
   Images come from the edge function `ai-maquette` (via host.cloud.aiImage). */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const isHex=c=>/^#[0-9a-f]{6}$/i.test(c||'');
const clone=o=>JSON.parse(JSON.stringify(o));
function shade(hex,amt){if(!isHex(hex))return hex;const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const f=amt<0?0:255,p=Math.abs(amt);r=Math.round((f-r)*p+r);g=Math.round((f-g)*p+g);b=Math.round((f-b)*p+b);return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);}
const getPath=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
function setPath(o,p,v){const ks=p.split('.');let a=o;for(let i=0;i<ks.length-1;i++){if(a[ks[i]]==null||typeof a[ks[i]]!=='object')a[ks[i]]={};a=a[ks[i]];}a[ks[ks.length-1]]=v;}

/* Colour names for the AI prompt. */
const NAMED=[['#ffffff','pure white'],['#fbf6ee','ivory'],['#f3e6d6','champagne'],['#efe1c6','cream'],['#e8d3b0','nude beige'],['#d8ae6a','gold'],['#b98a48','antique gold'],['#c9a7a0','dusty rose'],['#e9c4c7','blush pink'],['#b45a6a','rose'],['#8c2433','burgundy'],['#5c1420','deep bordeaux'],['#3a0f14','dark wine'],['#1d1d1f','black'],['#2b3a55','midnight blue'],['#4a5a3a','olive green'],['#7d8465','sage green'],['#a9b8a2','eucalyptus green'],['#c0c0c8','silver grey'],['#6b4a3a','chocolate brown'],['#1b1210','black'],['#7a5236','walnut'],['#9a9a9a','grey']];
function colorName(hex){if(!isHex(hex))return 'neutral';const c=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];const a=c(hex);let best=NAMED[0],bd=1e9;for(const n of NAMED){const b=c(n[0]);const d=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;if(d<bd){bd=d;best=n;}}return best[1];}
const SWATCH=['#ffffff','#fbf6ee','#f3e6d6','#efe1c6','#e8d3b0','#d8ae6a','#b98a48','#c0c0c8','#e9c4c7','#c9a7a0','#b45a6a','#8c2433','#5c1420','#3a0f14','#1d1d1f','#2b3a55','#4a5a3a','#7d8465','#a9b8a2','#6b4a3a'];
const SKIN=['#f6dcc4','#e9bf98','#d39b6f','#b07246','#8a5230','#5e3620','#3f2416'];
const SKIN_NAME=['fair','light','light medium','medium tan','brown','deep brown','very dark'];
const HAIR=['#1b1210','#3b2416','#6a4126','#a0703f','#d8b276','#e9d6b0','#7a2b22','#9a9a9a'];

let host={cloud:null,toast:t=>console.log(t),weddings:()=>[],board:()=>({}),decor:()=>({}),inventory:()=>[],commit:()=>{},saveImage:null,palette:()=>[]};
const toast=t=>host.toast(t);

/* ================= shared SVG defs (fabrics, light) ================= */
const DEFS=`<defs>
<linearGradient id="sxShade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<linearGradient id="sxSatin" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".35" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity=".0"/><stop offset=".75" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="sxVelvet" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
<pattern id="sxLace" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3.2" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/><circle cx="0" cy="0" r="1.4" fill="#fff" fill-opacity=".5"/><circle cx="14" cy="14" r="1.4" fill="#fff" fill-opacity=".5"/><path d="M7 3.8v6.4M3.8 7h6.4" stroke="#fff" stroke-opacity=".35" stroke-width=".5"/></pattern>
<pattern id="sxTulle" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".7" fill="#fff" fill-opacity=".45"/></pattern>
<pattern id="sxSeq" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M4.5 1.5l1.2 3-1.2 3-1.2-3z" fill="#fff" fill-opacity=".7"/></pattern>
<pattern id="sxTweed" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0M-1 1L1 -1M5 7L7 5" stroke="#000" stroke-opacity=".22" stroke-width=".8"/><path d="M0 0L6 6" stroke="#fff" stroke-opacity=".12" stroke-width=".6"/></pattern>
<pattern id="sxLinen" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1h4" stroke="#fff" stroke-opacity=".16" stroke-width=".6"/><path d="M1 0v4" stroke="#000" stroke-opacity=".06" stroke-width=".6"/></pattern>
<pattern id="sxDrape" width="42" height="10" patternUnits="userSpaceOnUse"><rect width="42" height="10" fill="url(#sxFold)"/></pattern>
<linearGradient id="sxFold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
<pattern id="sxLeaf" width="22" height="22" patternUnits="userSpaceOnUse"><ellipse cx="6" cy="6" rx="5" ry="2.4" transform="rotate(35 6 6)" fill="#a9b8a2" fill-opacity=".55"/><ellipse cx="16" cy="15" rx="5" ry="2.4" transform="rotate(-30 16 15)" fill="#2f4a2a" fill-opacity=".6"/><ellipse cx="17" cy="4" rx="4" ry="2" transform="rotate(70 17 4)" fill="#7d8465" fill-opacity=".6"/></pattern>
<pattern id="sxBrick" width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0 0h40M0 10h40M20 0v10M0 10v10M40 10v10" stroke="#000" stroke-opacity=".12" stroke-width="1"/></pattern>
<pattern id="sxPlank" width="80" height="16" patternUnits="userSpaceOnUse"><path d="M0 15.5h80M30 0v16" stroke="#000" stroke-opacity=".18" stroke-width="1"/></pattern>
<pattern id="sxMarble" width="120" height="60" patternUnits="userSpaceOnUse"><path d="M0 40Q30 20 60 34T120 22M10 0Q40 30 30 60" stroke="#8d8378" stroke-opacity=".25" fill="none"/></pattern>
<pattern id="sxWeave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3h6M3 0v6" stroke="#000" stroke-opacity=".22" stroke-width=".8"/></pattern>
<radialGradient id="sxGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<radialGradient id="sxVignette" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<radialGradient id="sxStage" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fbf3e6"/><stop offset=".7" stop-color="#efe0c9"/><stop offset="1" stop-color="#d9c2a2"/></radialGradient>
</defs>`;
const FAB_OVER={kant:'url(#sxLace)',tule:'url(#sxTulle)',pailletten:'url(#sxSeq)',satijn:'url(#sxSatin)',fluweel:'url(#sxVelvet)',tweed:'url(#sxTweed)',linnen:'url(#sxLinen)'};
/* A garment: colour, fabric texture on top, and a soft shadow for volume. */
function fab(d,color,fabric,extra=''){const o=FAB_OVER[fabric];return `<path d="${d}" fill="${esc(color)}" ${extra}/>${o?`<path d="${d}" fill="${o}" pointer-events="none"/>`:''}<path d="${d}" fill="url(#sxShade)" pointer-events="none"/>`;}

/* ================= Showroom: bride and groom ================= */
const DRESS_SIL=[['aline','A-lijn'],['ballgown','Baljurk'],['mermaid','Zeemeermin'],['sheath','Recht'],['short','Kort'],['jumpsuit','Jumpsuit']];
const DRESS_NECK=[['sweetheart','Hartvorm'],['strapless','Strapless'],['vneck','V-hals'],['offshoulder','Off-shoulder'],['halter','Halter'],['high','Hoog']];
const DRESS_SLEEVE=[['none','Geen'],['cap','Kapmouw'],['long','Lang'],['sheer','Lang doorschijnend'],['puff','Pof']];
const DRESS_FAB=[['satijn','Satijn'],['kant','Kant'],['tule','Tule'],['crepe','Crêpe'],['fluweel','Fluweel'],['pailletten','Pailletten']];
const SUIT_CUT=[['colbert','Kostuum'],['smoking','Smoking'],['driedelig','Driedelig'],['double','Double-breasted']];
const SUIT_LAPEL=[['notch','Inkeping'],['peak','Puntrevers'],['shawl','Sjaalkraag']];
const SUIT_FAB=[['wol','Wol'],['fluweel','Fluweel'],['linnen','Linnen'],['tweed','Tweed'],['satijn','Satijn']];
const EN={aline:'A-line',ballgown:'ball gown',mermaid:'mermaid',sheath:'sheath column',short:'short knee-length',jumpsuit:'bridal jumpsuit',sweetheart:'sweetheart',strapless:'strapless',vneck:'V-neck',offshoulder:'off-the-shoulder',halter:'halter',high:'high',none:'sleeveless',cap:'cap sleeves',long:'long fitted sleeves',sheer:'long sheer sleeves',puff:'puff sleeves',satijn:'satin',kant:'lace',tule:'tulle',crepe:'crepe',fluweel:'velvet',pailletten:'sequins',wol:'wool',linnen:'linen',tweed:'tweed',colbert:'two-piece suit',smoking:'tuxedo',driedelig:'three-piece suit',double:'double-breasted suit',notch:'notch lapels',peak:'peak lapels',shawl:'shawl collar',rond:'round',cascade:'cascading',klein:'small posy',kort:'short',lang:'long',kathedraal:'cathedral-length',los:'loose flowing',knot:'elegant bun',vlecht:'braided',krullen:'curly',kaal:'shaved',strik:'bow tie',das:'tie'};
const DEFAULT_LOOK={view:'both',
  bride:{skin:'#8a5230',hair:'#1b1210',hairStyle:'knot',dress:{show:true,sil:'aline',neck:'sweetheart',sleeve:'none',color:'#fbf6ee',fabric:'satijn',train:1,sash:true,sashColor:'#d8ae6a'},veil:{show:true,type:'lang',color:'#ffffff',lace:true},bouquet:{show:true,type:'rond',color:'#f3e6d6',color2:'#8c2433',green:true},jewel:{show:true,type:'ketting',metal:'goud'},shoes:{color:'#d8ae6a'}},
  groom:{skin:'#5e3620',hair:'#1b1210',hairStyle:'kort',beard:false,suit:{show:true,cut:'colbert',lapel:'peak',color:'#1d1d1f',trousers:'',fabric:'wol'},shirt:{color:'#ffffff'},tie:{show:true,type:'strik',color:'#8c2433'},vest:{show:false,color:'#8c2433'},pocket:{show:true,color:'#d8ae6a'},flower:{show:true,color:'#fbf6ee'},shoes:{color:'#1b1210'}}};
const LAYERS={
  bride:[
    {id:'body',name:'Huid & haar',ctrls:[{k:'skin',t:'swatch',l:'Huidskleur',opts:SKIN},{k:'hair',t:'swatch',l:'Haarkleur',opts:HAIR},{k:'hairStyle',t:'chips',l:'Kapsel',opts:[['knot','Knot'],['los','Los'],['vlecht','Vlecht'],['kort','Kort']]}]},
    {id:'dress',name:'Jurk',show:'dress.show',ctrls:[{k:'dress.sil',t:'chips',l:'Silhouet',opts:DRESS_SIL},{k:'dress.neck',t:'chips',l:'Halslijn',opts:DRESS_NECK},{k:'dress.sleeve',t:'chips',l:'Mouwen',opts:DRESS_SLEEVE},{k:'dress.fabric',t:'chips',l:'Stof',opts:DRESS_FAB},{k:'dress.color',t:'color',l:'Kleur'},{k:'dress.train',t:'range',l:'Sleep',min:0,max:3,labels:['Geen','Kort','Lang','Kathedraal']},{k:'dress.sash',t:'toggle',l:'Ceintuur'},{k:'dress.sashColor',t:'color',l:'Kleur ceintuur'}]},
    {id:'veil',name:'Sluier',show:'veil.show',ctrls:[{k:'veil.type',t:'chips',l:'Lengte',opts:[['kort','Kort'],['lang','Lang'],['kathedraal','Kathedraal']]},{k:'veil.color',t:'color',l:'Kleur'},{k:'veil.lace',t:'toggle',l:'Kanten rand'}]},
    {id:'bouquet',name:'Boeket',show:'bouquet.show',ctrls:[{k:'bouquet.type',t:'chips',l:'Vorm',opts:[['rond','Rond'],['cascade','Cascade'],['klein','Klein']]},{k:'bouquet.color',t:'color',l:'Hoofdbloem'},{k:'bouquet.color2',t:'color',l:'Accentbloem'},{k:'bouquet.green',t:'toggle',l:'Groen'}]},
    {id:'jewel',name:'Sieraden',show:'jewel.show',ctrls:[{k:'jewel.type',t:'chips',l:'Soort',opts:[['ketting','Ketting'],['oorbellen','Oorbellen'],['tiara','Tiara'],['alles','Alles']]},{k:'jewel.metal',t:'chips',l:'Metaal',opts:[['goud','Goud'],['zilver','Zilver'],['rose','Roségoud']]}]},
    {id:'shoes',name:'Schoenen',ctrls:[{k:'shoes.color',t:'color',l:'Kleur'}]}],
  groom:[
    {id:'body',name:'Huid & haar',ctrls:[{k:'skin',t:'swatch',l:'Huidskleur',opts:SKIN},{k:'hair',t:'swatch',l:'Haarkleur',opts:HAIR},{k:'hairStyle',t:'chips',l:'Kapsel',opts:[['kort','Kort'],['krullen','Krullen'],['lang','Lang'],['kaal','Kaal']]},{k:'beard',t:'toggle',l:'Baard'}]},
    {id:'suit',name:'Pak',show:'suit.show',ctrls:[{k:'suit.cut',t:'chips',l:'Model',opts:SUIT_CUT},{k:'suit.lapel',t:'chips',l:'Revers',opts:SUIT_LAPEL},{k:'suit.fabric',t:'chips',l:'Stof',opts:SUIT_FAB},{k:'suit.color',t:'color',l:'Kleur jasje'},{k:'suit.trousers',t:'color',l:'Kleur broek (leeg = zelfde)',allowEmpty:true}]},
    {id:'shirt',name:'Hemd',ctrls:[{k:'shirt.color',t:'color',l:'Kleur'}]},
    {id:'tie',name:'Strik of das',show:'tie.show',ctrls:[{k:'tie.type',t:'chips',l:'Soort',opts:[['strik','Strik'],['das','Das']]},{k:'tie.color',t:'color',l:'Kleur'}]},
    {id:'vest',name:'Gilet',show:'vest.show',ctrls:[{k:'vest.color',t:'color',l:'Kleur'}]},
    {id:'pocket',name:'Pochet',show:'pocket.show',ctrls:[{k:'pocket.color',t:'color',l:'Kleur'}]},
    {id:'flower',name:'Corsage',show:'flower.show',ctrls:[{k:'flower.color',t:'color',l:'Kleur'}]},
    {id:'shoes',name:'Schoenen',ctrls:[{k:'shoes.color',t:'color',l:'Kleur'}]}]};
const PRESETS=[
  ['Romantische kant',{bride:{dress:{sil:'aline',neck:'offshoulder',sleeve:'sheer',fabric:'kant',color:'#fbf6ee',train:2,sash:false},veil:{show:true,type:'kathedraal',lace:true},bouquet:{show:true,type:'cascade',color:'#e9c4c7',color2:'#fbf6ee'},hairStyle:'los'},groom:{suit:{cut:'colbert',lapel:'notch',color:'#e8d3b0',fabric:'linnen',trousers:''},tie:{show:true,type:'das',color:'#c9a7a0'},vest:{show:false}}}],
  ['Modern minimal',{bride:{dress:{sil:'sheath',neck:'high',sleeve:'none',fabric:'crepe',color:'#ffffff',train:1,sash:false},veil:{show:false},bouquet:{show:true,type:'klein',color:'#ffffff',color2:'#a9b8a2'},jewel:{show:true,type:'oorbellen'},hairStyle:'knot'},groom:{suit:{cut:'smoking',lapel:'shawl',color:'#1d1d1f',fabric:'wol',trousers:''},tie:{show:true,type:'strik',color:'#1d1d1f'},pocket:{show:true,color:'#ffffff'}}}],
  ['Prinses',{bride:{dress:{sil:'ballgown',neck:'sweetheart',sleeve:'none',fabric:'tule',color:'#fbf6ee',train:3,sash:true,sashColor:'#e8d3b0'},veil:{show:true,type:'kathedraal'},jewel:{show:true,type:'tiara',metal:'zilver'},bouquet:{show:true,type:'rond',color:'#fbf6ee',color2:'#e9c4c7'}},groom:{suit:{cut:'driedelig',lapel:'peak',color:'#2b3a55',fabric:'wol',trousers:''},vest:{show:true,color:'#c0c0c8'},tie:{show:true,type:'das',color:'#c0c0c8'}}}],
  ['Boho',{bride:{dress:{sil:'aline',neck:'vneck',sleeve:'puff',fabric:'kant',color:'#efe1c6',train:1,sash:true,sashColor:'#e8d3b0'},veil:{show:true,type:'kort'},bouquet:{show:true,type:'cascade',color:'#e8d3b0',color2:'#b45a6a'},hairStyle:'vlecht'},groom:{suit:{cut:'colbert',lapel:'notch',color:'#7d8465',fabric:'linnen',trousers:'#e8d3b0'},tie:{show:false},vest:{show:false},flower:{show:true,color:'#e8d3b0'}}}],
  ['Glamour',{bride:{dress:{sil:'mermaid',neck:'strapless',sleeve:'none',fabric:'pailletten',color:'#f3e6d6',train:2,sash:false},veil:{show:false},jewel:{show:true,type:'alles',metal:'goud'},bouquet:{show:true,type:'klein',color:'#8c2433',color2:'#fbf6ee'}},groom:{suit:{cut:'double',lapel:'peak',color:'#2b3a55',fabric:'fluweel',trousers:'#1d1d1f'},tie:{show:true,type:'strik',color:'#1d1d1f'}}}],
  ['Winter fluweel',{bride:{dress:{sil:'aline',neck:'high',sleeve:'long',fabric:'satijn',color:'#fbf6ee',train:2,sash:true,sashColor:'#8c2433'},veil:{show:true,type:'lang'},bouquet:{show:true,type:'rond',color:'#8c2433',color2:'#fbf6ee'}},groom:{suit:{cut:'driedelig',lapel:'shawl',color:'#5c1420',fabric:'fluweel',trousers:'#1d1d1f'},vest:{show:true,color:'#1d1d1f'},tie:{show:true,type:'strik',color:'#1d1d1f'}}}]];
function deepMerge(a,b){for(const k of Object.keys(b)){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])){if(!a[k]||typeof a[k]!=='object')a[k]={};deepMerge(a[k],b[k]);}else a[k]=b[k];}return a;}

function brideSVG(b){
  const d=b.dress,skin=b.skin,sil=d.sil,parts=[];
  const legs=(sil==='short')?`<path d="M110,300 L107,552 M130,300 L133,552" stroke="${skin}" stroke-width="10" stroke-linecap="round" fill="none"/>`:'';
  const shoes=`<g data-layer="shoes"><ellipse cx="106" cy="557" rx="9" ry="4" fill="${esc(b.shoes.color)}"/><ellipse cx="134" cy="557" rx="9" ry="4" fill="${esc(b.shoes.color)}"/></g>`;
  // veil (behind)
  if(b.veil.show){const vt=b.veil.type,vp=vt==='kort'?'M106,42 Q88,100 90,186 Q120,196 150,186 Q152,100 134,42 Z':vt==='lang'?'M106,42 Q72,220 66,430 Q120,446 174,430 Q168,220 134,42 Z':'M106,42 Q58,300 20,592 Q120,600 220,592 Q182,300 134,42 Z';
    parts.push(`<g data-layer="veil"><path d="${vp}" fill="${esc(b.veil.color)}" fill-opacity=".32"/>${b.veil.lace?`<path d="${vp}" fill="none" stroke="${esc(b.veil.color)}" stroke-opacity=".85" stroke-width="2.2" stroke-dasharray="2 3"/>`:''}</g>`);}
  // long hair behind
  if(b.hairStyle==='los')parts.push(`<path data-layer="body" d="M103,50 Q102,26 120,27 Q139,26 138,52 Q142,100 152,134 Q140,120 134,104 Q136,76 134,60 Q120,48 106,60 Q104,80 106,104 Q100,120 88,134 Q98,100 103,50Z" fill="${esc(b.hair)}"/>`);
  if(b.hairStyle==='vlecht')parts.push(`<g data-layer="body">${[0,1,2,3,4,5,6].map(i=>`<ellipse cx="${135+i*1.2}" cy="${70+i*11}" rx="5" ry="7" fill="${esc(b.hair)}"/>`).join('')}</g>`);
  // train (behind skirt)
  if(d.show&&d.train>0&&!['short','jumpsuit'].includes(sil)){const L=d.train;parts.push(`<g data-layer="dress">${fab(`M70,470 Q120,${566+L*8} ${178+L*16},${566+L*7} Q${168+L*6},500 140,330 Z`,shade(d.color,-.06),d.fabric)}</g>`);}
  // body: legs, arms, chest, neck, head
  parts.push(`<g data-layer="body">${legs}<path d="M96,108 Q85,160 89,182 Q97,201 112,206" stroke="${skin}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M144,108 Q155,160 151,182 Q143,201 128,206" stroke="${skin}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M95,104 Q120,95 145,104 L141,138 L99,138 Z" fill="${skin}"/><rect x="114" y="76" width="12" height="26" rx="5" fill="${skin}"/><ellipse cx="120" cy="58" rx="15" ry="19" fill="${skin}"/><path d="M108,70 Q120,78 132,70" stroke="${shade(skin,-.25)}" stroke-width="1" fill="none" opacity=".5"/></g>`);
  parts.push(shoes);
  // hair on top
  const hc=esc(b.hair);
  if(b.hairStyle==='knot')parts.push(`<g data-layer="body"><circle cx="120" cy="35" r="10" fill="${hc}"/><path d="M104,58 Q103,36 120,37 Q137,36 136,58 Q130,46 120,46 Q110,46 104,58Z" fill="${hc}"/></g>`);
  else if(b.hairStyle==='kort')parts.push(`<path data-layer="body" d="M103,62 Q100,34 120,36 Q141,34 137,62 Q134,48 120,47 Q106,48 103,62Z" fill="${hc}"/>`);
  else parts.push(`<path data-layer="body" d="M104,58 Q103,36 120,37 Q137,36 136,58 Q130,46 120,46 Q110,46 104,58Z" fill="${hc}"/>`);
  // dress
  if(d.show){
    const SK={aline:'M104,175 L136,175 Q160,330 186,560 Q120,575 54,560 Q80,330 104,175Z',ballgown:'M104,175 L136,175 Q150,200 175,262 Q210,400 214,565 Q120,586 26,565 Q30,400 65,262 Q90,200 104,175Z',mermaid:'M104,175 L136,175 Q147,230 142,300 Q138,380 146,420 Q170,500 182,565 Q120,580 58,565 Q70,500 94,420 Q102,380 98,300 Q93,230 104,175Z',sheath:'M104,175 L136,175 Q147,240 142,330 L146,560 Q120,566 94,560 L98,330 Q93,240 104,175Z',short:'M104,175 L136,175 Q150,240 160,322 Q120,334 80,322 Q90,240 104,175Z',jumpsuit:'M104,175 L136,175 Q145,240 146,300 L156,558 L124,558 L121,262 L119,262 L116,558 L84,558 L94,300 Q95,240 104,175Z'};
    const NK={strapless:'M100,126 Q120,120 140,126 L136,176 L104,176 Z',sweetheart:'M99,128 Q108,116 120,127 Q132,116 141,128 L136,176 L104,176 Z',vneck:'M97,104 L106,104 L120,142 L134,104 L143,104 L140,130 L136,176 L104,176 L100,130 Z',offshoulder:'M86,114 Q120,124 154,114 L151,125 Q141,128 140,133 L136,176 L104,176 L100,133 Q99,128 89,125 Z',halter:'M114,90 L126,90 L140,128 L136,176 L104,176 L100,128 Z',high:'M113,88 Q120,93 127,88 L145,104 L141,130 L136,176 L104,176 L99,130 L95,104 Z'};
    const skirt=SK[sil]||SK.aline,bod=NK[d.neck]||NK.sweetheart;
    let g=fab(skirt,d.color,d.fabric);
    if(d.fabric==='tule')g=fab(skirt,d.color,'tule','fill-opacity=".92"')+`<path d="${skirt}" fill="#fff" fill-opacity=".12" transform="translate(120 0) scale(.94 1) translate(-120 0)"/>`;
    g+=fab(bod,d.color,d.fabric==='tule'?'satijn':d.fabric);
    const sl=d.sleeve,off=d.neck==='offshoulder';
    const arm=(x0,y0)=>x0<120?`M${x0},${y0} Q85,160 89,182 Q97,201 112,206`:`M${x0},${y0} Q155,160 151,182 Q143,201 128,206`;
    if(sl==='cap')g+=`<path d="M${off?90:97},${off?118:106} Q89,118 88,130" stroke="${esc(d.color)}" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M${off?150:143},${off?118:106} Q151,118 152,130" stroke="${esc(d.color)}" stroke-width="13" stroke-linecap="round" fill="none"/>`;
    if(sl==='long'||sl==='sheer'){const op=sl==='sheer'?' stroke-opacity=".45"':'';g+=`<path d="${arm(off?90:96,off?118:108)}" stroke="${esc(d.color)}" stroke-width="11.5" stroke-linecap="round" fill="none"${op}/><path d="${arm(off?150:144,off?118:108)}" stroke="${esc(d.color)}" stroke-width="11.5" stroke-linecap="round" fill="none"${op}/>`;if(sl==='sheer'&&d.fabric==='kant')g+=`<path d="${arm(96,108)}" stroke="url(#sxLace)" stroke-width="11" fill="none"/><path d="${arm(144,108)}" stroke="url(#sxLace)" stroke-width="11" fill="none"/>`;}
    if(sl==='puff')g+=`<ellipse cx="${off?90:93}" cy="${off?122:116}" rx="10" ry="12" fill="${esc(d.color)}"/><ellipse cx="${off?150:147}" cy="${off?122:116}" rx="10" ry="12" fill="${esc(d.color)}"/><ellipse cx="${off?90:93}" cy="${off?122:116}" rx="10" ry="12" fill="url(#sxShade)"/><ellipse cx="${off?150:147}" cy="${off?122:116}" rx="10" ry="12" fill="url(#sxShade)"/>`;
    if(d.sash&&sil!=='jumpsuit')g+=`<rect x="103" y="168" width="34" height="9" rx="3" fill="${esc(d.sashColor)}"/><path d="M128,172 l9,-6 v12 z M128,172 l-1,14 l6,-3 z" fill="${esc(shade(d.sashColor,-.12))}"/>`;
    else if(d.sash)g+=`<rect x="103" y="168" width="34" height="8" rx="3" fill="${esc(d.sashColor)}"/>`;
    parts.push(`<g data-layer="dress">${g}</g>`);
  }
  // jewellery
  if(b.jewel.show){const m={goud:'#d8ae6a',zilver:'#d6d6de',rose:'#e2a98f'}[b.jewel.metal]||'#d8ae6a',t=b.jewel.type,j=[];
    if(t==='ketting'||t==='alles')j.push(`<path d="M110,98 Q120,112 130,98" stroke="${m}" stroke-width="1.6" fill="none"/><circle cx="120" cy="107" r="2.2" fill="${m}"/>`);
    if(t==='oorbellen'||t==='alles')j.push(`<circle cx="105" cy="66" r="2" fill="${m}"/><circle cx="135" cy="66" r="2" fill="${m}"/>`);
    if(t==='tiara'||t==='alles')j.push(`<path d="M106,42 Q120,30 134,42 L131,38 L127,40 L124,33 L120,38 L116,33 L113,40 L109,38 Z" fill="${m}"/>`);
    parts.push(`<g data-layer="jewel">${j.join('')}</g>`);}
  // bouquet in the hands
  if(b.bouquet.show){const t=b.bouquet.type,c1=esc(b.bouquet.color),c2=esc(b.bouquet.color2),fl=[];
    const pts=t==='klein'?[[120,205,6,1],[113,209,5,2],[127,209,5,1],[120,213,5,2]]:[[120,200,8,1],[109,206,7,2],[131,206,7,1],[114,215,7,1],[126,215,7,2],[120,210,7,1],[104,214,5,1],[136,214,5,2]];
    if(b.bouquet.green)fl.push(`<ellipse cx="106" cy="218" rx="9" ry="4" transform="rotate(-30 106 218)" fill="#4a5a3a"/><ellipse cx="134" cy="218" rx="9" ry="4" transform="rotate(30 134 218)" fill="#4a5a3a"/>`);
    if(t==='cascade')[[120,232,6,2],[118,248,5,1],[122,262,5,2],[119,276,4,1],[121,288,3,2]].forEach(p=>pts.push(p));
    if(t==='cascade'&&b.bouquet.green)fl.push(`<path d="M116,220 Q110,260 118,296 M124,220 Q132,262 124,300" stroke="#4a5a3a" stroke-width="2" fill="none"/>`);
    pts.forEach(([x,y,r,c])=>fl.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c===1?c1:c2}"/><circle cx="${x}" cy="${y}" r="${r*.45}" fill="${c===1?shade(b.bouquet.color,-.15):shade(b.bouquet.color2,-.2)}"/>`));
    parts.push(`<g data-layer="bouquet">${fl.join('')}</g>`);}
  return parts.join('');
}
function groomSVG(g){
  const s=g.suit,skin=g.skin,jc=esc(s.color),tc=esc(s.trousers||s.color),p=[];
  const sc=s.show?jc:esc(g.shirt.color);
  p.push(`<g data-layer="suit">${fab('M98,236 L96,553 L117,553 L120,272 L123,553 L144,553 L142,236 Z',s.show?(s.trousers||s.color):'#3a3a3a',s.fabric==='satijn'?'wol':s.fabric)}</g>`);
  p.push(`<g data-layer="shoes"><ellipse cx="106" cy="557" rx="12" ry="5" fill="${esc(g.shoes.color)}"/><ellipse cx="134" cy="557" rx="12" ry="5" fill="${esc(g.shoes.color)}"/></g>`);
  // arms + hands
  p.push(`<g data-layer="suit"><path d="M89,104 Q80,170 84,238" stroke="${sc}" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M151,104 Q160,170 156,238" stroke="${sc}" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M84,236 L84,244 M156,236 L156,244" stroke="${esc(g.shirt.color)}" stroke-width="12" fill="none"/></g>`);
  p.push(`<g data-layer="body"><circle cx="84" cy="252" r="6.5" fill="${skin}"/><circle cx="156" cy="252" r="6.5" fill="${skin}"/><rect x="114" y="74" width="12" height="26" rx="5" fill="${skin}"/><ellipse cx="120" cy="57" rx="15.5" ry="19.5" fill="${skin}"/></g>`);
  const hc=esc(g.hair);
  if(g.hairStyle==='kort')p.push(`<path data-layer="body" d="M104,56 Q103,34 120,35 Q138,34 136,56 Q131,45 120,45 Q109,45 104,56Z" fill="${hc}"/>`);
  if(g.hairStyle==='krullen')p.push(`<g data-layer="body">${[[106,46],[112,39],[120,36],[128,39],[134,46],[110,47],[130,47],[120,43]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="${hc}"/>`).join('')}</g>`);
  if(g.hairStyle==='lang')p.push(`<path data-layer="body" d="M104,58 Q101,33 120,34 Q139,33 136,58 Q131,45 120,45 Q109,45 104,58Z M133,52 Q140,60 138,82 L131,80 Q134,66 133,52Z" fill="${hc}"/><circle data-layer="body" cx="120" cy="32" r="6" fill="${hc}"/>`);
  if(g.beard)p.push(`<path data-layer="body" d="M105,62 Q106,80 120,82 Q134,80 135,62 Q132,72 120,73 Q108,72 105,62Z" fill="${hc}" fill-opacity=".9"/>`);
  // shirt
  p.push(`<path data-layer="shirt" d="M106,94 L134,94 L133,240 L107,240 Z" fill="${esc(g.shirt.color)}"/><path data-layer="shirt" d="M112,92 L120,100 L128,92 L126,98 L120,104 L114,98Z" fill="${esc(shade(g.shirt.color,-.08))}"/>`);
  const vest=g.vest.show||s.cut==='driedelig';
  if(vest)p.push(`<g data-layer="vest">${fab('M103,108 L112,108 L120,150 L128,108 L137,108 L139,232 L120,240 L101,232 Z',g.vest.color,s.fabric==='tweed'?'tweed':'satijn')}<circle cx="120" cy="170" r="1.8" fill="${esc(shade(g.vest.color,-.3))}"/><circle cx="120" cy="190" r="1.8" fill="${esc(shade(g.vest.color,-.3))}"/><circle cx="120" cy="210" r="1.8" fill="${esc(shade(g.vest.color,-.3))}"/></g>`);
  // tie
  if(g.tie.show){const tcol=esc(g.tie.color);p.push(g.tie.type==='strik'?`<g data-layer="tie"><path d="M109,96 L120,102 L109,108Z M131,96 L120,102 L131,108Z" fill="${tcol}"/><rect x="117" y="99" width="6" height="6" rx="1.5" fill="${esc(shade(g.tie.color,-.2))}"/></g>`:`<g data-layer="tie"><path d="M116,98 L124,98 L125,104 L123,160 L120,166 L117,160 L115,104Z" fill="${tcol}"/><path d="M116,98 L124,98 L122,104 L118,104Z" fill="${esc(shade(g.tie.color,-.2))}"/></g>`);}
  // jacket
  if(s.show){const dbl=s.cut==='double',vY=dbl?190:172;
    const L=`M86,102 L113,95 L${dbl?126:120},${vY} L${dbl?124:118},248 L92,248 Q87,180 86,102 Z`,R=`M154,102 L127,95 L120,${vY} L122,248 L148,248 Q153,180 154,102 Z`;
    let jk=fab(R,s.color,s.fabric)+fab(L,s.color,s.fabric);
    const lap=s.lapel==='shawl'||s.cut==='smoking'&&s.lapel==='shawl'?`M113,95 Q98,135 120,${vY}Z`:s.lapel==='peak'?`M113,95 L99,107 L110,115 L104,127 L120,${vY}Z`:`M113,95 L104,111 L109,117 L104,125 L120,${vY}Z`;
    const lapR=lap.replace(/(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)/g,(m,x,y)=>`${240-Number(x)},${y}`);
    const lapCol=s.cut==='smoking'?shade(s.color,s.color==='#1d1d1f'?.12:-.18):shade(s.color,-.1);
    jk+=`<path d="${lap}" fill="${esc(lapCol)}"/><path d="${lapR}" fill="${esc(lapCol)}"/>`;
    if(s.cut==='smoking')jk+=`<path d="${lap}" fill="url(#sxSatin)"/><path d="${lapR}" fill="url(#sxSatin)"/>`;
    const bc=esc(shade(s.color,s.color==='#1d1d1f'?.25:-.35));
    jk+=dbl?`<circle cx="113" cy="200" r="2.2" fill="${bc}"/><circle cx="127" cy="200" r="2.2" fill="${bc}"/><circle cx="113" cy="222" r="2.2" fill="${bc}"/><circle cx="127" cy="222" r="2.2" fill="${bc}"/>`:`<circle cx="120" cy="${vY+12}" r="2.2" fill="${bc}"/>`;
    jk+=`<path d="M94,214 L108,214" stroke="${bc}" stroke-width="1" opacity=".6"/><path d="M132,128 L146,126" stroke="${bc}" stroke-width="1" opacity=".6"/>`;
    p.push(`<g data-layer="suit">${jk}</g>`);
    if(g.pocket.show)p.push(`<path data-layer="pocket" d="M133,127 L145,125 L140,117Z M136,126 L142,118 L143,125Z" fill="${esc(g.pocket.color)}"/>`);
    if(g.flower.show)p.push(`<g data-layer="flower"><ellipse cx="102" cy="124" rx="6" ry="2.4" transform="rotate(-40 102 124)" fill="#4a5a3a"/><circle cx="105" cy="118" r="5" fill="${esc(g.flower.color)}"/><circle cx="105" cy="118" r="2.2" fill="${esc(shade(g.flower.color,-.18))}"/></g>`);
  }
  return p.join('');
}
function lookSVG(L,opts={}){
  const v=L.view||'both',both=v==='both';
  const fig=(svg,x,scale=1)=>`<g transform="translate(${x} ${both?20:0}) scale(${scale})">${svg}</g>`;
  const inner=both?fig(groomSVG(L.groom),0,.93)+fig(brideSVG(L.bride),240,.93)+'':v==='bride'?fig(brideSVG(L.bride),120):fig(groomSVG(L.groom),120);
  const floor=`<ellipse cx="240" cy="${both?572:566}" rx="${both?210:120}" ry="14" fill="#000" fill-opacity=".12"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" ${opts.size?`width="${opts.size[0]}" height="${opts.size[1]}"`:''} class="sx-svg-el">${DEFS}<rect width="480" height="600" fill="url(#sxStage)"/>${opts.plain?'':`<text x="240" y="28" text-anchor="middle" font-family="Georgia,serif" font-size="12" letter-spacing="4" fill="#b98a48" fill-opacity=".8">BELLES CREATORS · SHOWROOM</text>`}${floor}${inner}</svg>`;
}
function lookPrompt(L){
  const b=L.bride,g=L.groom,d=b.dress,s=g.suit,skinName=hex=>SKIN_NAME[SKIN.indexOf(hex)]||'natural';
  const bride=`a bride (${skinName(b.skin)} skin tone, ${colorName(b.hair)} ${EN[b.hairStyle]||''} hair) wearing ${d.show?`a ${EN[d.sil]} wedding dress in ${colorName(d.color)} ${EN[d.fabric]}, ${EN[d.neck]} neckline, ${EN[d.sleeve]}${d.train&&!['short','jumpsuit'].includes(d.sil)?`, a ${['','short','long','cathedral'][d.train]} train`:''}${d.sash?`, a ${colorName(d.sashColor)} waist sash`:''}`:'an elegant outfit'}${b.veil.show?`, a ${EN[b.veil.type]} ${colorName(b.veil.color)} veil${b.veil.lace?' with lace edge':''}`:''}${b.bouquet.show?`, holding a ${EN[b.bouquet.type]} bouquet of ${colorName(b.bouquet.color)} and ${colorName(b.bouquet.color2)} flowers${b.bouquet.green?' with greenery':''}`:''}${b.jewel.show?`, ${b.jewel.metal==='zilver'?'silver':b.jewel.metal==='rose'?'rose gold':'gold'} jewellery`:''}`;
  const groom=`a groom (${skinName(g.skin)} skin tone${g.hairStyle!=='kaal'?`, ${colorName(g.hair)} ${EN[g.hairStyle]||''} hair`:', shaved head'}${g.beard?', a neat beard':''}) wearing ${s.show?`a ${colorName(s.color)} ${EN[s.fabric]} ${EN[s.cut]} with ${EN[s.lapel]}${s.trousers?` and ${colorName(s.trousers)} trousers`:''}`:'a shirt and trousers'}, a ${colorName(g.shirt.color)} shirt${g.tie.show?`, a ${colorName(g.tie.color)} ${EN[g.tie.type]}`:''}${g.vest.show||s.cut==='driedelig'?`, a ${colorName(g.vest.color)} waistcoat`:''}${g.pocket.show?`, a ${colorName(g.pocket.color)} pocket square`:''}${g.flower.show?`, a ${colorName(g.flower.color)} boutonniere`:''}`;
  const who=L.view==='bride'?bride:L.view==='groom'?groom:`${groom}, standing next to ${bride}`;
  return `Photorealistic full-length luxury wedding fashion photograph in a soft cream studio: ${who}. Follow the sketch exactly for the silhouettes, cut, colours and accessories, but make it look like a real high-end bridal editorial photo with natural fabric drape, real textures and soft light. Faces natural and elegant. No text.`;
}

/* ================= Decor Studio ================= */
const DEFAULT_DECOR={scene:'diner',
  room:{wall:'drapes',wallColor:'#5c1420',floor:'hout',ceiling:'slingers',light:'warm'},
  table:{shape:'lang',cloth:'#fbf6ee',fabric:'linnen',drape:'recht'},runner:{type:'fluweel',color:'#8c2433'},
  center:{type:'hoog',c1:'#fbf6ee',c2:'#e9c4c7',c3:'#8c2433',green:true,vase:'goud'},candles:{type:'taper',color:'#fbf6ee',count:3},
  chairs:{type:'chiavari',color:'#d8ae6a'},settings:{charger:'goud',napkin:'#8c2433',glass:true},
  arch:{type:'rond',material:'goud',flowers:'hoek'},aisle:{type:'loper',color:'#fbf6ee',deco:'lantaarns'},
  plan:{tables:8,perTable:10,guests:80}};
const DLAYERS={
  diner:[
    {id:'room',name:'Ruimte',ctrls:[{k:'room.wall',t:'chips',l:'Wand',opts:[['drapes','Drapering'],['wit','Wit'],['groen','Groenwand'],['licht','Lichtgordijn'],['steen','Steen']]},{k:'room.wallColor',t:'color',l:'Kleur wand'},{k:'room.floor',t:'chips',l:'Vloer',opts:[['hout','Hout'],['marmer','Marmer'],['tapijt','Tapijt'],['gras','Gras']]},{k:'room.ceiling',t:'chips',l:'Plafond',opts:[['geen','Niets'],['slingers','Groene slingers'],['kroonluchters','Kroonluchters'],['lichtjes','Lichtsnoeren'],['bloemenwolk','Bloemenwolk']]},{k:'room.light',t:'chips',l:'Licht',opts:[['dag','Daglicht'],['warm','Warm'],['kaars','Kaarslicht'],['koel','Koel']]}]},
    {id:'table',name:'Tafel & linnen',ctrls:[{k:'table.shape',t:'chips',l:'Tafel',opts:[['lang','Lange tafel'],['rond','Ronde tafel']]},{k:'table.cloth',t:'color',l:'Tafelkleed'},{k:'table.fabric',t:'chips',l:'Stof',opts:[['linnen','Linnen'],['satijn','Satijn'],['fluweel','Fluweel'],['kant','Kant']]},{k:'table.drape',t:'chips',l:'Afwerking',opts:[['recht','Recht'],['plooien','Plooien'],['swags','Swags'],['naakt','Houten tafel']]}]},
    {id:'runner',name:'Loper',ctrls:[{k:'runner.type',t:'chips',l:'Soort',opts:[['geen','Geen'],['fluweel','Fluweel'],['satijn','Satijn'],['eucalyptus','Eucalyptus-slinger']]},{k:'runner.color',t:'color',l:'Kleur'}]},
    {id:'center',name:'Centerpiece',ctrls:[{k:'center.type',t:'chips',l:'Soort',opts:[['hoog','Hoog bloemstuk'],['laag','Lage bloemen'],['kandelaars','Kandelaars'],['lantaarns','Lantaarns'],['pampas','Pampas'],['mix','Mix']]},{k:'center.c1',t:'color',l:'Bloem 1'},{k:'center.c2',t:'color',l:'Bloem 2'},{k:'center.c3',t:'color',l:'Bloem 3'},{k:'center.green',t:'toggle',l:'Groen'},{k:'center.vase',t:'chips',l:'Vaas & metaal',opts:[['goud','Goud'],['glas','Glas'],['zilver','Zilver'],['wit','Wit']]}]},
    {id:'candles',name:'Kaarsen',ctrls:[{k:'candles.type',t:'chips',l:'Soort',opts:[['geen','Geen'],['taper','Dinerkaarsen'],['stomp','Stompkaarsen'],['drijf','Drijfkaarsen']]},{k:'candles.color',t:'color',l:'Kleur'},{k:'candles.count',t:'range',l:'Per tafel',min:1,max:8}]},
    {id:'chairs',name:'Stoelen',ctrls:[{k:'chairs.type',t:'chips',l:'Soort',opts:[['chiavari','Chiavari'],['ghost','Ghost'],['rotan','Rotan'],['fluweel','Fluweel']]},{k:'chairs.color',t:'color',l:'Kleur'}]},
    {id:'settings',name:'Couverts',ctrls:[{k:'settings.charger',t:'chips',l:'Onderbord',opts:[['goud','Goud'],['zilver','Zilver'],['glas','Glas'],['wit','Wit'],['geen','Geen']]},{k:'settings.napkin',t:'color',l:'Servet'},{k:'settings.glass',t:'toggle',l:'Glazen'}]}],
  ceremonie:[
    {id:'room',name:'Ruimte',ctrls:[{k:'room.wall',t:'chips',l:'Achtergrond',opts:[['tuin','Tuin'],['drapes','Drapering'],['wit','Wit'],['groen','Groenwand'],['licht','Lichtgordijn'],['steen','Steen']]},{k:'room.wallColor',t:'color',l:'Kleur'},{k:'room.floor',t:'chips',l:'Vloer',opts:[['gras','Gras'],['hout','Hout'],['marmer','Marmer'],['tapijt','Tapijt']]},{k:'room.light',t:'chips',l:'Licht',opts:[['dag','Daglicht'],['warm','Warm'],['kaars','Kaarslicht'],['koel','Koel']]}]},
    {id:'arch',name:'Boog',ctrls:[{k:'arch.type',t:'chips',l:'Vorm',opts:[['rond','Rond'],['rechthoek','Rechthoek'],['driehoek','Driehoek'],['maan','Maanpoort'],['drapes','Drapering'],['geen','Geen']]},{k:'arch.material',t:'chips',l:'Materiaal',opts:[['goud','Goud'],['wit','Wit'],['hout','Hout'],['brons','Brons']]},{k:'arch.flowers',t:'chips',l:'Bloemen',opts:[['hoek','In de hoeken'],['vol','Volledig'],['asym','Asymmetrisch'],['geen','Geen']]},{k:'center.c1',t:'color',l:'Bloem 1'},{k:'center.c2',t:'color',l:'Bloem 2'},{k:'center.c3',t:'color',l:'Bloem 3'},{k:'center.green',t:'toggle',l:'Groen'}]},
    {id:'aisle',name:'Gangpad',ctrls:[{k:'aisle.type',t:'chips',l:'Gangpad',opts:[['loper','Loper'],['blaadjes','Bloemblaadjes'],['geen','Niets']]},{k:'aisle.color',t:'color',l:'Kleur'},{k:'aisle.deco',t:'chips',l:'Langs het gangpad',opts:[['lantaarns','Lantaarns'],['bloemen','Bloemen'],['kaarsen','Kaarsen'],['pampas','Pampas'],['geen','Niets']]}]},
    {id:'chairs',name:'Stoelen',ctrls:[{k:'chairs.type',t:'chips',l:'Soort',opts:[['chiavari','Chiavari'],['ghost','Ghost'],['rotan','Rotan'],['fluweel','Fluweel']]},{k:'chairs.color',t:'color',l:'Kleur'}]}]};
const METAL={goud:'#d8ae6a',zilver:'#cfd0d8',glas:'#dfeef0',wit:'#f4efe6',brons:'#9a6a3a',hout:'#8a5a36'};
const DPRESETS=[
  ['Bordeaux & goud',{room:{wall:'drapes',wallColor:'#5c1420',ceiling:'kroonluchters',light:'kaars'},table:{cloth:'#fbf6ee',fabric:'satijn',drape:'recht'},runner:{type:'fluweel',color:'#8c2433'},center:{type:'kandelaars',c1:'#8c2433',c2:'#fbf6ee',c3:'#e9c4c7',vase:'goud'},candles:{type:'taper',color:'#fbf6ee'},chairs:{type:'chiavari',color:'#d8ae6a'},settings:{charger:'goud',napkin:'#8c2433'}}],
  ['Tuinfeest',{room:{wall:'groen',wallColor:'#4a5a3a',floor:'gras',ceiling:'lichtjes',light:'warm'},table:{shape:'lang',cloth:'#efe1c6',fabric:'linnen',drape:'naakt'},runner:{type:'eucalyptus'},center:{type:'laag',c1:'#fbf6ee',c2:'#e9c4c7',c3:'#e8d3b0',green:true,vase:'glas'},candles:{type:'stomp',color:'#fbf6ee'},chairs:{type:'rotan',color:'#c49a6c'},settings:{charger:'glas',napkin:'#a9b8a2'}}],
  ['Wit & groen',{room:{wall:'wit',wallColor:'#f4efe6',floor:'marmer',ceiling:'slingers',light:'dag'},table:{shape:'rond',cloth:'#ffffff',fabric:'satijn',drape:'plooien'},runner:{type:'geen'},center:{type:'hoog',c1:'#ffffff',c2:'#fbf6ee',c3:'#a9b8a2',green:true,vase:'glas'},candles:{type:'drijf',color:'#ffffff'},chairs:{type:'ghost',color:'#ffffff'},settings:{charger:'zilver',napkin:'#ffffff'}}],
  ['Boho pampas',{room:{wall:'steen',wallColor:'#e8d3b0',floor:'hout',ceiling:'bloemenwolk',light:'warm'},table:{cloth:'#efe1c6',fabric:'linnen',drape:'naakt'},runner:{type:'satijn',color:'#e8d3b0'},center:{type:'pampas',c1:'#e8d3b0',c2:'#c9a7a0',c3:'#b45a6a',vase:'hout'},chairs:{type:'rotan',color:'#c49a6c'},settings:{charger:'glas',napkin:'#c9a7a0'}}]];

function cluster(x,y,r,cols,green,n=7,seed=1){let s=seed;const rnd=()=>{s=(s*9301+49297)%233280;return s/233280;};const out=[];
  if(green)for(let i=0;i<Math.max(3,n/2);i++){const a=rnd()*Math.PI*2,d=r*(.6+rnd()*.6);out.push(`<ellipse cx="${(x+Math.cos(a)*d).toFixed(1)}" cy="${(y+Math.sin(a)*d*.8).toFixed(1)}" rx="${(r*.45).toFixed(1)}" ry="${(r*.18).toFixed(1)}" transform="rotate(${Math.round(a*57)} ${(x+Math.cos(a)*d).toFixed(1)} ${(y+Math.sin(a)*d*.8).toFixed(1)})" fill="${rnd()>.5?'#4a5a3a':'#7d8465'}"/>`);}
  for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,d=r*rnd()*.75,fr=r*(.28+rnd()*.22),c=cols[i%cols.length];const cx=(x+Math.cos(a)*d).toFixed(1),cy=(y+Math.sin(a)*d*.8).toFixed(1);out.push(`<circle cx="${cx}" cy="${cy}" r="${fr.toFixed(1)}" fill="${esc(c)}"/><circle cx="${cx}" cy="${cy}" r="${(fr*.42).toFixed(1)}" fill="${esc(shade(c,-.18))}"/>`);}
  return out.join('');}
function flame(x,y,s=1){return `<circle cx="${x}" cy="${y}" r="${10*s}" fill="url(#sxGlow)"/><path d="M${x},${y-5*s} Q${x+2.4*s},${y} ${x},${y+2*s} Q${x-2.4*s},${y} ${x},${y-5*s}Z" fill="#ffcf6b"/>`;}
function chair(x,y,t,c,sc=1){c=esc(c);const w=34*sc,h=72*sc,x0=x-w/2;
  if(t==='chiavari')return `<g><rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${3*sc}" fill="none" stroke="${c}" stroke-width="${3*sc}"/>${[1,2,3].map(i=>`<path d="M${x0+i*w/4},${y+8*sc}V${y+h-14*sc}" stroke="${c}" stroke-width="${2*sc}"/>`).join('')}<path d="M${x0},${y+h-14*sc}H${x0+w}" stroke="${c}" stroke-width="${2.5*sc}"/></g>`;
  if(t==='ghost')return `<rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${10*sc}" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".7" stroke-width="${1.6*sc}"/>`;
  if(t==='rotan')return `<g><ellipse cx="${x}" cy="${y+h*.38}" rx="${w*.62}" ry="${h*.45}" fill="${c}"/><ellipse cx="${x}" cy="${y+h*.38}" rx="${w*.62}" ry="${h*.45}" fill="url(#sxWeave)"/></g>`;
  return `<g><rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${14*sc}" fill="${c}"/><rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${14*sc}" fill="url(#sxVelvet)"/>${[0,1,2].map(i=>`<circle cx="${x}" cy="${y+16*sc+i*16*sc}" r="${1.5*sc}" fill="#000" fill-opacity=".3"/>`).join('')}</g>`;}
function decorSVG(D,opts={}){
  const r=D.room,cols=[D.center.c1,D.center.c2,D.center.c3],out=[];
  // wall
  if(D.scene==='ceremonie'&&r.wall==='tuin')out.push(`<rect width="640" height="320" fill="#cfe0e6"/><rect y="0" width="640" height="320" fill="url(#sxStage)" opacity=".35"/><path d="M0,250 Q80,200 160,240 T320,230 T480,240 T640,225 V320 H0Z" fill="#4a5a3a"/><path d="M0,250 Q80,200 160,240 T320,230 T480,240 T640,225 V320 H0Z" fill="url(#sxLeaf)"/>`);
  else{const wc=r.wall==='wit'?(r.wallColor&&r.wallColor!=='#5c1420'?r.wallColor:'#f4efe6'):r.wall==='licht'?'#140707':r.wallColor;
    out.push(`<rect width="640" height="320" fill="${esc(wc)}"/>`);
    if(r.wall==='drapes')out.push(`<rect width="640" height="320" fill="url(#sxDrape)"/><path d="M0,0 Q160,46 320,10 Q480,46 640,0 V18 Q480,64 320,28 Q160,64 0,18Z" fill="${esc(shade(wc,-.2))}"/>`);
    if(r.wall==='groen')out.push(`<rect width="640" height="320" fill="#3c4c30"/><rect width="640" height="320" fill="url(#sxLeaf)"/>`);
    if(r.wall==='steen')out.push(`<rect width="640" height="320" fill="url(#sxBrick)"/>`);
    if(r.wall==='licht'){for(let i=0;i<22;i++){const x=15+i*29;out.push(`<path d="M${x},0V${200+((i*37)%90)}" stroke="#3a2a1a" stroke-width=".6"/>`);for(let j=0;j<9;j++){const y=12+j*26+((i*13)%14);if(y<200+((i*37)%90))out.push(`<circle cx="${x}" cy="${y}" r="4" fill="url(#sxGlow)"/><circle cx="${x}" cy="${y}" r="1.3" fill="#ffe7a8"/>`);}}}
  }
  // floor
  const fl={hout:['#6b4630','url(#sxPlank)'],marmer:['#e9e4dc','url(#sxMarble)'],tapijt:[shade(r.wallColor||'#5c1420',-.25),''],gras:['#5b7a3a','url(#sxLeaf)']}[r.floor]||['#6b4630',''];
  out.push(`<rect y="320" width="640" height="100" fill="${esc(fl[0])}"/>${fl[1]?`<rect y="320" width="640" height="100" fill="${fl[1]}"/>`:''}<rect y="318" width="640" height="6" fill="#000" fill-opacity=".15"/>`);
  // ceiling
  if(D.scene==='diner'){
    if(r.ceiling==='slingers')for(let k=0;k<3;k++){const x0=k*213;out.push(`<path d="M${x0},6 Q${x0+106},70 ${x0+213},6" stroke="#4a5a3a" stroke-width="7" fill="none"/><path d="M${x0},6 Q${x0+106},70 ${x0+213},6" stroke="#7d8465" stroke-width="3" stroke-dasharray="6 7" fill="none"/>`+cluster(x0+106,38,12,cols,false,4,k+3));}
    if(r.ceiling==='kroonluchters')[200,440].forEach(x=>out.push(`<path d="M${x},0V40" stroke="#b98a48" stroke-width="2"/><path d="M${x-40},58 Q${x},86 ${x+40},58" stroke="#d8ae6a" stroke-width="3" fill="none"/><path d="M${x-28},44 Q${x},64 ${x+28},44" stroke="#d8ae6a" stroke-width="2.5" fill="none"/><circle cx="${x}" cy="44" r="6" fill="#d8ae6a"/>${[-40,-20,0,20,40].map(o=>flame(x+o,o===0?70:Math.abs(o)===40?52:66,.9)).join('')}${[-30,-10,10,30].map(o=>`<path d="M${x+o},62 l-3,10 l3,6 l3,-6z" fill="#fff" fill-opacity=".7"/>`).join('')}`));
    if(r.ceiling==='lichtjes')for(let k=0;k<4;k++){const x0=k*160;out.push(`<path d="M${x0},0 Q${x0+80},${50+k%2*14} ${x0+160},0" stroke="#3a2a1a" stroke-width=".8" fill="none"/>`);for(let i=1;i<10;i++){const t=i/10,x=x0+160*t,y=4*(50+k%2*14)*t*(1-t)/2;out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="url(#sxGlow)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="#ffe7a8"/>`);}}
    if(r.ceiling==='bloemenwolk')out.push(cluster(320,40,90,cols,D.center.green,60,7)+cluster(160,30,50,cols,D.center.green,22,4)+cluster(480,30,50,cols,D.center.green,22,9));
  }
  if(D.scene==='diner'){
    const round=D.table.shape==='rond',xs=round?[200,260,320,380,440]:[85,175,265,375,465,555];
    // chairs behind
    xs.forEach(x=>out.push(chair(x,round?190:186,D.chairs.type,D.chairs.color,round?.95:1)));
    // table
    const cloth=D.table.cloth,naked=D.table.drape==='naakt';
    if(round){const top=`M110,270 A210,26 0 0 1 530,270 L540,372 Q320,392 100,372 Z`;
      out.push(naked?`<ellipse cx="320" cy="270" rx="210" ry="26" fill="#8a5a36"/><path d="M200,290 L196,380 M440,290 L444,380" stroke="#6b4630" stroke-width="10"/>`:fab(top,cloth,D.table.fabric)+`<ellipse cx="320" cy="270" rx="210" ry="26" fill="${esc(shade(cloth,.08))}"/>`);
      if(!naked&&D.table.drape==='plooien')for(let i=0;i<14;i++)out.push(`<path d="M${120+i*30},290 L${114+i*31},378" stroke="#000" stroke-opacity=".1" stroke-width="2"/>`);
    }else{out.push(naked?`<path d="M40,262 L600,262 L616,280 L24,280Z" fill="#8a5a36"/><path d="M24,280 H616 V292 H24Z" fill="#6b4630"/><path d="M60,292 V380 M580,292 V380 M320,292 V380" stroke="#5a3a26" stroke-width="12"/>`:`<path d="M40,262 L600,262 L616,280 L24,280Z" fill="${esc(shade(cloth,.08))}"/>`+fab('M24,280 H616 V380 H24Z',cloth,D.table.fabric));
      if(!naked&&D.table.drape==='plooien')for(let i=0;i<20;i++)out.push(`<path d="M${40+i*30},282 V380" stroke="#000" stroke-opacity=".1" stroke-width="2"/>`);
      if(!naked&&D.table.drape==='swags')for(let i=0;i<5;i++){const x=24+i*118.4;out.push(`<path d="M${x},282 Q${x+59},322 ${x+118.4},282" stroke="${esc(D.runner.color)}" stroke-width="9" fill="none" opacity=".9"/>`+cluster(x,286,8,cols,D.center.green,4,i+11));}
    }
    // runner
    if(D.runner.type!=='geen'){
      if(D.runner.type==='eucalyptus')for(let i=0;i<40;i++){const x=round?130+i*9.5:50+i*13.8;out.push(`<ellipse cx="${x}" cy="${round?266+Math.sin(i)*3:270+Math.sin(i)*2}" rx="7" ry="3" transform="rotate(${i%2?25:-25} ${x} 270)" fill="${i%3?'#a9b8a2':'#7d8465'}"/>`);}
      else out.push(round?`<ellipse cx="320" cy="270" rx="70" ry="9" fill="${esc(D.runner.color)}"/>`:`<path d="M60,266 L580,266 L588,274 L52,274Z" fill="${esc(D.runner.color)}"/>${D.runner.type==='satijn'?'<path d="M60,266 L580,266 L588,274 L52,274Z" fill="url(#sxSatin)"/>':'<path d="M60,266 L580,266 L588,274 L52,274Z" fill="url(#sxVelvet)"/>'}${round?'':`<path d="M300,274 H340 V330 L320,322 L300,330Z" fill="${esc(D.runner.color)}"/>`}`);
    }
    // glasses + chargers + napkins
    const set=round?[170,245,320,395,470]:[85,175,265,375,465,555];
    set.forEach(x=>{if(D.settings.glass)out.push(`<path d="M${x+18},258 q4,-14 8,0 q-4,6 -8,0z M${x+22},258 v8 M${x+18},266 h8" stroke="#fff" stroke-opacity=".75" fill="#fff" fill-opacity=".18" stroke-width="1"/>`);
      if(D.settings.charger!=='geen')out.push(`<ellipse cx="${x}" cy="${round?282:276}" rx="21" ry="5" fill="${esc(METAL[D.settings.charger])}" ${D.settings.charger==='glas'?'fill-opacity=".55"':''}/><ellipse cx="${x}" cy="${round?281:275}" rx="15" ry="3.4" fill="#fff"/>`);
      out.push(`<path d="M${x-6},${round?279:273} l6,-7 l6,7z" fill="${esc(D.settings.napkin)}"/>`);});
    // centerpieces
    const cps=round?[320]:[150,320,490],ty=round?268:266,vc=METAL[D.center.vase]||'#d8ae6a';
    const piece=(x,type,i)=>{const o=[];
      if(type==='hoog'){o.push(`<path d="M${x-4},${ty} L${x-2},${ty-96} L${x+2},${ty-96} L${x+4},${ty}Z" fill="${esc(vc)}" ${D.center.vase==='glas'?'fill-opacity=".5"':''}/><ellipse cx="${x}" cy="${ty}" rx="12" ry="3" fill="${esc(vc)}"/>`);o.push(cluster(x,ty-120,34,cols,D.center.green,18,i+2));if(D.center.green)o.push(`<path d="M${x-26},${ty-108} Q${x-44},${ty-80} ${x-40},${ty-56} M${x+26},${ty-108} Q${x+44},${ty-80} ${x+42},${ty-60}" stroke="#4a5a3a" stroke-width="2.5" fill="none"/>`);}
      if(type==='laag')o.push(cluster(x,ty-8,26,cols,D.center.green,12,i+5)+cluster(x-46,ty-5,14,cols,D.center.green,5,i+8)+cluster(x+46,ty-5,14,cols,D.center.green,5,i+9));
      if(type==='kandelaars'){o.push(`<path d="M${x},${ty} V${ty-70} M${x-30},${ty-70} Q${x},${ty-40} ${x+30},${ty-70} M${x-16},${ty-80} Q${x},${ty-62} ${x+16},${ty-80}" stroke="${esc(vc)}" stroke-width="3" fill="none"/><ellipse cx="${x}" cy="${ty}" rx="12" ry="3" fill="${esc(vc)}"/>`);[-30,-16,0,16,30].forEach(dx=>{const top=ty-(Math.abs(dx)===30?70:dx===0?84:80);o.push(`<rect x="${x+dx-2}" y="${top-26}" width="4" height="26" fill="${esc(D.candles.color)}"/>`+flame(x+dx,top-30,.9));});o.push(cluster(x,ty-6,16,cols,D.center.green,7,i+3));}
      if(type==='lantaarns')[-24,0,24].forEach((dx,k)=>{const h=k===1?54:40;o.push(`<rect x="${x+dx-11}" y="${ty-h}" width="22" height="${h}" rx="3" fill="#fff" fill-opacity=".12" stroke="${esc(vc)}" stroke-width="2"/><path d="M${x+dx-13},${ty-h} L${x+dx},${ty-h-10} L${x+dx+13},${ty-h}" stroke="${esc(vc)}" stroke-width="2" fill="${esc(vc)}"/>`+flame(x+dx,ty-h/2,.9));});
      if(type==='pampas'){o.push(`<path d="M${x-12},${ty} Q${x},${ty-40} ${x+12},${ty}Z" fill="${esc(vc)}"/>`);[-50,-25,0,25,50].forEach((a,k)=>o.push(`<ellipse cx="${x+a*.9}" cy="${ty-70-Math.abs(a)*.2}" rx="9" ry="34" transform="rotate(${a*.5} ${x} ${ty})" fill="${k%2?'#efe1c6':'#e8d3b0'}" fill-opacity=".92"/>`));o.push(cluster(x,ty-30,16,cols,false,6,i+4));}
      return o.join('');};
    cps.forEach((x,i)=>{const t=D.center.type==='mix'?(i===1||round?'hoog':'kandelaars'):D.center.type;out.push(piece(x,t,i));});
    // table candles
    if(D.candles.type!=='geen'){const n=D.candles.count,span=round?260:460,x0=round?190:90;for(let i=0;i<n;i++){const x=x0+(i+.5)*span/n;if(cps.some(c=>Math.abs(c-x)<26))continue;
      if(D.candles.type==='taper')out.push(`<rect x="${x-2}" y="${ty-34}" width="4" height="30" fill="${esc(D.candles.color)}"/><rect x="${x-5}" y="${ty-6}" width="10" height="6" fill="${esc(vc)}"/>`+flame(x,ty-38,.8));
      if(D.candles.type==='stomp')out.push(`<rect x="${x-7}" y="${ty-22}" width="14" height="22" rx="2" fill="${esc(D.candles.color)}"/>`+flame(x,ty-26,.9));
      if(D.candles.type==='drijf')out.push(`<rect x="${x-9}" y="${ty-30}" width="18" height="30" rx="3" fill="#dfeef0" fill-opacity=".35" stroke="#fff" stroke-opacity=".6"/><ellipse cx="${x}" cy="${ty-20}" rx="7" ry="2" fill="${esc(D.candles.color)}"/>`+flame(x,ty-24,.7));}}
  }else{
    // ceremony: aisle, arch, chairs
    const ac=METAL[D.arch.material]||'#d8ae6a';
    if(D.aisle.type==='loper')out.push(`<path d="M300,322 L340,322 L430,420 L210,420Z" fill="${esc(D.aisle.color)}"/>`);
    if(D.aisle.type==='blaadjes')for(let i=0;i<70;i++){const t=(i*37%100)/100,y=322+t*98,w=20+t*100,x=320+((i*53%100)/100-.5)*w*2;out.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(2+t*3).toFixed(1)}" ry="${(1+t*1.6).toFixed(1)}" fill="${esc(i%3?D.aisle.color:cols[i%3])}"/>`);}
    const T=D.arch.type,fl=D.arch.flowers,g=D.center.green;
    if(T==='rond')out.push(`<path d="M220,322 V150 A100,100 0 0 1 420,150 V322" stroke="${esc(ac)}" stroke-width="8" fill="none"/>`);
    if(T==='rechthoek')out.push(`<path d="M220,322 V70 H420 V322" stroke="${esc(ac)}" stroke-width="8" fill="none"/>`);
    if(T==='driehoek')out.push(`<path d="M220,322 V150 L320,50 L420,150 V322" stroke="${esc(ac)}" stroke-width="8" fill="none"/>`);
    if(T==='maan')out.push(`<circle cx="320" cy="196" r="118" stroke="${esc(ac)}" stroke-width="8" fill="none"/><path d="M250,322 V290 M390,322 V290" stroke="${esc(ac)}" stroke-width="6"/>`);
    if(T==='drapes')out.push(`<path d="M220,322 V70 M420,322 V70 M210,70 H430" stroke="${esc(ac)}" stroke-width="7"/><path d="M220,72 Q250,200 236,322 L220,322Z M420,72 Q390,200 404,322 L420,322Z" fill="${esc(D.aisle.color)}" fill-opacity=".85"/><path d="M220,72 Q320,130 420,72" stroke="${esc(D.aisle.color)}" stroke-width="10" fill="none"/>`);
    if(T!=='geen'&&fl!=='geen'){const pts=fl==='vol'?(T==='maan'?Array.from({length:12},(_,i)=>[320+118*Math.cos(i/12*Math.PI*2),196+118*Math.sin(i/12*Math.PI*2)]):[[220,300],[220,240],[220,180],[240,110],[290,62],[350,62],[400,110],[420,180],[420,240],[420,300]]):fl==='hoek'?[[228,96],[250,74],[412,300],[398,316]]:[[220,170],[226,120],[250,80],[290,60],[220,230]];
      pts.forEach(([x,y],i)=>out.push(cluster(x,y,fl==='vol'?22:30,cols,g,fl==='vol'?8:14,i+1)));}
    out.push(cluster(232,322,26,cols,g,10,21)+cluster(408,322,26,cols,g,10,22));
    // chairs, rows on both sides
    [[350,.55],[372,.7],[396,.86]].forEach(([y,s],row)=>{for(let k=0;k<3;k++){const dx=(70+k*60)*(.7+s*.5);out.push(chair(320-dx-30*s,y-40*s,D.chairs.type,D.chairs.color,s)+chair(320+dx+30*s,y-40*s,D.chairs.type,D.chairs.color,s));}
      const ex=48*(.7+s*.6);const d=D.aisle.deco;
      [320-ex-14*s,320+ex+14*s].forEach((x,k)=>{if(d==='lantaarns')out.push(`<rect x="${x-8*s}" y="${y-26*s}" width="${16*s}" height="${26*s}" rx="2" fill="#fff" fill-opacity=".12" stroke="${esc(ac)}" stroke-width="1.6"/>`+flame(x,y-13*s,.6*s));
        if(d==='bloemen')out.push(cluster(x,y-10*s,16*s,cols,g,6,row*2+k+30));
        if(d==='kaarsen')out.push(`<rect x="${x-5*s}" y="${y-18*s}" width="${10*s}" height="${18*s}" fill="#fbf6ee"/>`+flame(x,y-21*s,.6*s));
        if(d==='pampas')out.push(`<ellipse cx="${x}" cy="${y-30*s}" rx="${7*s}" ry="${26*s}" fill="#efe1c6"/>`);});});
  }
  // light mood
  const L={warm:'<rect width="640" height="420" fill="#ff9f40" fill-opacity=".1"/>',kaars:'<rect width="640" height="420" fill="#ff9f40" fill-opacity=".1"/><rect width="640" height="420" fill="url(#sxVignette)"/>',koel:'<rect width="640" height="420" fill="#6aa0ff" fill-opacity=".08"/>'}[r.light]||'';
  out.push(L);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" ${opts.size?`width="${opts.size[0]}" height="${opts.size[1]}"`:''} class="sx-svg-el">${DEFS}${out.join('')}</svg>`;
}
function decorPrompt(D){
  const c=`${colorName(D.center.c1)}, ${colorName(D.center.c2)} and ${colorName(D.center.c3)} flowers${D.center.green?' with lush greenery':''}`;
  const wall={drapes:`${colorName(D.room.wallColor)} draped fabric walls`,wit:'clean white walls',groen:'a lush greenery wall',licht:'a curtain of warm fairy lights',steen:'natural stone walls',tuin:'an outdoor garden setting'}[D.room.wall]||'';
  const light={dag:'bright natural daylight',warm:'warm golden light',kaars:'romantic candlelight',koel:'cool elegant light'}[D.room.light]||'';
  if(D.scene==='ceremonie')return `Photorealistic photo of a luxury wedding ceremony setup: ${wall}, ${D.arch.type!=='geen'?`a ${({rond:'round-top',rechthoek:'rectangular',driehoek:'triangular',maan:'circular moon gate',drapes:'draped'})[D.arch.type]} ${({goud:'gold',wit:'white',hout:'wooden',brons:'bronze'})[D.arch.material]} ceremony arch${D.arch.flowers!=='geen'?` decorated with ${c}`:''}`:'no arch'}, ${D.aisle.type==='loper'?`a ${colorName(D.aisle.color)} aisle runner`:D.aisle.type==='blaadjes'?'an aisle covered in flower petals':'a natural aisle'}${D.aisle.deco!=='geen'?`, the aisle lined with ${({lantaarns:'lanterns',bloemen:'flower arrangements',kaarsen:'candles',pampas:'pampas grass'})[D.aisle.deco]}`:''}, rows of ${colorName(D.chairs.color)} ${({chiavari:'chiavari',ghost:'clear ghost',rotan:'rattan',fluweel:'velvet'})[D.chairs.type]} chairs, ${light}. Follow the layout and colours of the sketch. Elegant, high-end wedding photography, no people, no text.`;
  return `Photorealistic photo of a luxury wedding dinner table setup: ${wall}, ${({slingers:'hanging greenery garlands',kroonluchters:'crystal chandeliers',lichtjes:'strings of warm lights',bloemenwolk:'a floating flower cloud installation',geen:''})[D.room.ceiling]||''}, a ${D.table.shape==='rond'?'round':'long'} ${D.table.drape==='naakt'?'wooden table':`table with a ${colorName(D.table.cloth)} ${({linnen:'linen',satijn:'satin',fluweel:'velvet',kant:'lace'})[D.table.fabric]} tablecloth`}${D.runner.type!=='geen'?`, a ${D.runner.type==='eucalyptus'?'eucalyptus garland':`${colorName(D.runner.color)} ${D.runner.type==='satijn'?'satin':'velvet'}`} runner`:''}, centerpieces: ${({hoog:'tall flower arrangements on slim vases',laag:'low lush flower arrangements',kandelaars:'candelabras with taper candles',lantaarns:'lanterns with candles',pampas:'pampas grass arrangements',mix:'a mix of tall flower arrangements and candelabras'})[D.center.type]} with ${c}, ${({goud:'gold',zilver:'silver',glas:'glass',wit:'white'})[D.settings.charger]||'no'} charger plates, ${colorName(D.settings.napkin)} napkins, ${colorName(D.chairs.color)} ${({chiavari:'chiavari',ghost:'clear ghost',rotan:'rattan',fluweel:'velvet'})[D.chairs.type]} chairs, ${light}. Follow the layout and colours of the sketch. Elegant, high-end wedding photography, no people, no text.`;
}
/* What this setup needs, matched against the inventory by name. */
function decorNeeds(D){
  const p=D.plan,t=clamp(+p.tables||0,0,200),per=clamp(+p.perTable||0,0,40),n=[];const chairKw={chiavari:'chiavari',ghost:'ghost',rotan:'rotan',fluweel:'fluweel'}[D.chairs.type];const chName={chiavari:'Chiavari-stoelen',ghost:'Ghost-stoelen',rotan:'Rotan stoelen',fluweel:'Fluwelen stoelen'}[D.chairs.type];
  if(D.scene==='diner'){
    n.push({label:chName,qty:t*per,kw:['stoel',chairKw]},{label:D.table.shape==='rond'?'Ronde tafels':'Lange tafels',qty:t,kw:D.table.shape==='rond'?['tafel','ronde']:['tafel','!ronde']});
    if(D.runner.type==='fluweel'||D.runner.type==='satijn')n.push({label:'Tafellopers',qty:t,kw:['loper']});
    if(D.center.type==='kandelaars'||D.center.type==='mix')n.push({label:'Kandelaars',qty:t*(D.center.type==='mix'?2:3),kw:['kandelaar']});
    if(D.center.type==='lantaarns')n.push({label:'Lantaarns',qty:t*3,kw:['lantaarn']});
    if(D.center.type==='hoog'||D.center.type==='mix')n.push({label:'Hoge vazen',qty:t,kw:['vaas|vazen']});
    if(D.candles.type!=='geen')n.push({label:'Kaarsen',qty:t*D.candles.count,kw:['kaars']});
    if(D.settings.charger!=='geen')n.push({label:'Onderborden',qty:t*per,kw:['onderbord']});
    if(D.room.wall==='licht'||D.room.ceiling==='lichtjes')n.push({label:'Lichtsnoeren',qty:6,kw:['licht']});
  }else{
    const g=clamp(+p.guests||0,0,2000);
    n.push({label:chName,qty:g,kw:['stoel',chairKw]});
    if(D.arch.type!=='geen')n.push({label:'Ceremonieboog',qty:1,kw:['boog']});
    if(D.aisle.type==='loper')n.push({label:'Gangpadloper',qty:1,kw:['loper','!tafelloper']});
    if(D.aisle.deco==='lantaarns')n.push({label:'Lantaarns',qty:Math.ceil(g/20)*2,kw:['lantaarn']});
    if(D.aisle.deco==='kaarsen')n.push({label:'Kaarsen',qty:Math.ceil(g/20)*2,kw:['kaars']});
  }
  const inv=host.inventory()||[];
  // Match whole words (so "tafel" never matches "tafellopers"); a chair of another model is offered as an alternative.
  const words=i=>String(i.name||'').toLowerCase().split(/[^a-zà-ÿ]+/).filter(Boolean);
  const one=(w,k)=>w===k||w===k+'s'||w===k+'en'||w===k+'n'||w.endsWith(k)||w.endsWith(k+'s')||w.endsWith(k+'en')||(k!=='tafel'&&w.startsWith(k));
  const has=(i,k)=>{if(k[0]==='!')return !has(i,k.slice(1));const ws=words(i);return k.split(/[| ]/).length>1&&k.includes(' ')?k.split(' ').every(p=>ws.some(w=>one(w,p))):k.split('|').some(p=>ws.some(w=>one(w,p)));};
  return n.filter(x=>x.qty>0).map(x=>{const kw=x.kw.filter(Boolean);let m=inv.find(i=>kw.every(k=>has(i,k)));let alt=false;if(!m&&kw.length>1){m=inv.find(i=>has(i,kw[0]));alt=!!m;}return {...x,item:m||null,alt,free:m?Math.max(0,m.stock-m.reserved):0};});
}

/* ================= shared editor ================= */
const ST={showroom:null,decor:null};
function newState(kind){return {kind,wid:'',spec:clone(kind==='showroom'?DEFAULT_LOOK:DEFAULT_DECOR),layer:kind==='showroom'?'dress':'center',fig:'bride',tool:'select',brush:6,color:'#8c2433',alpha:1,zoom:1,draw:{},undo:[],redo:[],name:'',editId:null,ai:{busy:false,img:null,err:'',note:'',instr:''},venue:null};}
function S(){return ST[cur.kind];}
let cur={kind:null,el:null};
function figKey(s){return s.kind==='showroom'?(s.spec.view==='both'?'both':s.spec.view):s.spec.scene;}
function layersOf(s){return s.kind==='showroom'?LAYERS[s.fig]:DLAYERS[s.spec.scene];}
function snapshot(s){return JSON.stringify({spec:s.spec,draw:s.draw});}
function pushUndo(){const s=S();s.undo.push(snapshot(s));if(s.undo.length>40)s.undo.shift();s.redo=[];}
function restore(snap){const s=S(),o=JSON.parse(snap);s.spec=o.spec;s.draw=o.draw||{};}

function svgNow(s,opts){return s.kind==='showroom'?lookSVG(s.spec,opts):decorSVG(s.spec,opts);}
function dims(s){return s.kind==='showroom'?[480,600]:[640,420];}

function ctrlHTML(c,v,base){
  const k=base+c.k;
  if(c.t==='chips')return `<div class="sx-c"><span>${esc(c.l)}</span><div class="sx-chips">${c.opts.map(([o,l])=>`<button type="button" data-a="set" data-k="${k}" data-v="${o}" class="${o===v?'on':''}">${esc(l)}</button>`).join('')}</div></div>`;
  if(c.t==='swatch')return `<div class="sx-c"><span>${esc(c.l)}</span><div class="sx-sw">${c.opts.map(o=>`<button type="button" data-a="set" data-k="${k}" data-v="${o}" class="${o===v?'on':''}" style="background:${o}" aria-label="${o}"></button>`).join('')}</div></div>`;
  if(c.t==='color'){const pal=[...new Set([...(host.palette(S().wid)||[]).filter(isHex),...SWATCH])].slice(0,24);return `<div class="sx-c"><span>${esc(c.l)}</span><div class="sx-sw">${c.allowEmpty?`<button type="button" data-a="set" data-k="${k}" data-v="" class="none ${!v?'on':''}" aria-label="Zelfde">=</button>`:''}${pal.map(o=>`<button type="button" data-a="set" data-k="${k}" data-v="${o}" class="${o===v?'on':''}" style="background:${o}" aria-label="${o}"></button>`).join('')}<label class="sx-pick" title="Eigen kleur"><input type="color" data-a="color" data-k="${k}" value="${isHex(v)?v:'#ffffff'}"></label></div></div>`;}
  if(c.t==='range')return `<div class="sx-c"><span>${esc(c.l)}${c.labels?`: <b>${esc(c.labels[v]||v)}</b>`:`: <b>${v}</b>`}</span><input type="range" data-a="range" data-k="${k}" min="${c.min}" max="${c.max}" step="1" value="${v}" style="--p:${Math.round((v-c.min)/(c.max-c.min)*100)}%"></div>`;
  if(c.t==='toggle')return `<div class="sx-c sx-row"><span>${esc(c.l)}</span><button type="button" class="sx-tg ${v?'on':''}" data-a="set" data-k="${k}" data-v="${v?'':'1'}" aria-pressed="${!!v}"><i></i></button></div>`;
  return '';}
const base=s=>s.kind==='showroom'?s.fig+'.':'';
function layerPanel(s){const L=layersOf(s),obj=s.kind==='showroom'?s.spec[s.fig]:s.spec;
  return `<div class="sx-h">Lagen</div><div class="sx-layers">${L.map(l=>{const vis=l.show?getPath(obj,l.show)!==false:true;return `<div class="sx-ly ${l.id===s.layer?'on':''}"><button type="button" class="nm" data-a="layer" data-v="${l.id}">${esc(l.name)}</button>${l.show?`<button type="button" class="eye ${vis?'':'off'}" data-a="set" data-k="${base(s)+l.show}" data-v="${vis?'':'1'}" aria-label="${vis?'Verbergen':'Tonen'}" title="${vis?'Verbergen':'Tonen'}">${vis?'◉':'○'}</button>`:''}</div>`;}).join('')}</div>`;}
function propPanel(s){const L=layersOf(s),l=L.find(x=>x.id===s.layer)||L[0],obj=s.kind==='showroom'?s.spec[s.fig]:s.spec;
  return `<div class="sx-h">${esc(l.name)}</div>${l.ctrls.map(c=>ctrlHTML(c,getPath(obj,c.k),base(s))).join('')}`;}
function toolbar(s){const t=s.tool;return `<div class="sx-tools" role="toolbar" aria-label="Gereedschap">
<button type="button" data-a="tool" data-v="select" class="${t==='select'?'on':''}" title="Selecteren: klik op een kledingstuk">⌖ Selecteren</button><button type="button" data-a="tool" data-v="brush" class="${t==='brush'?'on':''}" title="Penseel">✎ Penseel</button><button type="button" data-a="tool" data-v="erase" class="${t==='erase'?'on':''}" title="Gum">⌫ Gum</button>
${t!=='select'?`<label class="sx-mini">Dikte<input type="range" min="1" max="40" value="${s.brush}" data-a="brush" style="--p:${Math.round((s.brush-1)/39*100)}%"></label>${t==='brush'?`<label class="sx-mini">Kleur<input type="color" value="${s.color}" data-a="pcolor"></label><label class="sx-mini">Dekking<input type="range" min="10" max="100" value="${Math.round(s.alpha*100)}" data-a="alpha" style="--p:${Math.round((s.alpha*100-10)/90*100)}%"></label>`:''}<button type="button" data-a="clear" title="Tekening wissen">Wissen</button>`:''}
<span class="sx-sep"></span><button type="button" data-a="undo" ${s.undo.length?'':'disabled'} title="Ongedaan maken">↶</button><button type="button" data-a="redo" ${s.redo.length?'':'disabled'} title="Opnieuw">↷</button>
<button type="button" data-a="zoom" data-v="-1" title="Uitzoomen">−</button><span class="sx-z">${Math.round(s.zoom*100)}%</span><button type="button" data-a="zoom" data-v="1" title="Inzoomen">+</button>
<span class="sx-sep"></span><button type="button" data-a="png" title="Download als afbeelding">⤓ PNG</button></div>`;}
function weddingSel(s){const ws=host.weddings();if(!s.wid||!ws.some(w=>w.id===s.wid))s.wid=ws[0]?.id||'';return `<label class="sx-wsel"><span>Wedding</span><select data-a="wedding">${ws.map(w=>`<option value="${esc(w.id)}" ${w.id===s.wid?'selected':''}>${esc(w.couple)}</option>`).join('')}</select></label>`;}
function savedList(s){
  const list=s.kind==='showroom'?((host.board(s.wid)||{}).looks||[]):((host.decor(s.wid)||{}).designs||[]);
  const thumb=x=>s.kind==='showroom'?lookSVG(x.spec,{plain:true}):decorSVG(x.spec);
  return `<div class="sx-saved">${list.length?list.map(x=>`<article class="sx-card ${x.id===s.editId?'on':''}"><button type="button" class="th" data-a="load" data-v="${esc(x.id)}" aria-label="Open ${esc(x.name)}">${thumb(x)}</button><div class="mt"><b>${esc(x.name)}</b><span>${esc(new Date(x.updated||Date.now()).toLocaleDateString('nl-BE',{day:'numeric',month:'short'}))}</span></div><div class="ac"><button type="button" data-a="dup" data-v="${esc(x.id)}">Kopie</button><button type="button" data-a="del" data-v="${esc(x.id)}">${s.confirmDel===x.id?'Zeker?':'Wis'}</button></div></article>`).join(''):`<p class="sx-empty">Nog niets bewaard voor dit koppel.</p>`}</div>`;}
function aiPanel(s){const a=s.ai,demo=!host.cloud||typeof host.cloud.aiImage!=='function';
  const what=s.kind==='showroom'?'van deze look':'van deze opstelling';
  return `<div class="sx-ai">
<div class="sx-aih"><div><b>✨ Echte foto ${what}</b><p>De AI maakt van je schets een realistische foto. Daarna pas je ze aan met een zin, of open je ze in de editor om verder te werken met penseel, gum en kleuren.</p></div>
<div class="sx-aib"><button type="button" class="bc-btn sm" data-a="ai" ${a.busy?'disabled':''}>${a.busy?'Bezig…':'✨ Maak foto'}</button>${s.kind==='decor'?`<label class="bc-btn ghost sm sx-file">📷 Zaalfoto aankleden<input type="file" accept="image/*" data-a="venue"></label>`:''}</div></div>
${demo?'<p class="sx-note">Demomodus: de AI werkt alleen in het echte atelier (online). Hier zie je je schets als voorbeeld.</p>':''}
${a.err?`<p class="sx-err" role="alert">${esc(a.err)}</p>`:''}${a.note?`<p class="sx-note">${esc(a.note)}</p>`:''}
${a.img?`<div class="sx-res"><img src="${a.img}" alt="AI-foto"><div class="sx-resa"><form data-a="edit" class="sx-edit"><input name="instr" maxlength="300" placeholder="${s.kind==='showroom'?'Bv. maak de mouwen van kant, voeg een cape toe':'Bv. meer kaarsen, roze rozen in plaats van wit'}" value="${esc(a.instr)}"><button class="bc-btn sm" type="submit" ${a.busy?'disabled':''}>Pas aan</button></form><div class="sx-row2"><button type="button" class="bc-btn ghost sm" data-a="dl">⤓ Download</button>${host.saveImage?'<button type="button" class="bc-btn ghost sm" data-a="keep">Bewaar en bewerk</button>':''}</div></div></div>`:''}
</div>`;}
function presetRow(s){const P=s.kind==='showroom'?PRESETS:DPRESETS;return `<div class="sx-presets"><span>Stijlideeën</span>${P.map(([n],i)=>`<button type="button" data-a="preset" data-v="${i}">${esc(n)}</button>`).join('')}${(host.palette(S().wid)||[]).length?'<button type="button" data-a="moodcol">Kleuren van het moodboard</button>':''}</div>`;}
function headRow(s){
  if(s.kind==='showroom'){const v=s.spec.view;return `<div class="sx-seg">${[['both','Koppel'],['bride','Bruid'],['groom','Bruidegom']].map(([k,l])=>`<button type="button" data-a="view" data-v="${k}" class="${v===k?'on':''}">${l}</button>`).join('')}</div>${v==='both'?`<div class="sx-seg">${[['bride','Bewerk bruid'],['groom','Bewerk bruidegom']].map(([k,l])=>`<button type="button" data-a="fig" data-v="${k}" class="${s.fig===k?'on':''}">${l}</button>`).join('')}</div>`:''}`;}
  return `<div class="sx-seg">${[['diner','Dinertafel'],['ceremonie','Ceremonie']].map(([k,l])=>`<button type="button" data-a="scene" data-v="${k}" class="${s.spec.scene===k?'on':''}">${l}</button>`).join('')}</div>`;}
function needsPanel(s){if(s.kind!=='decor')return '';const D=s.spec,rows=decorNeeds(D);
  return `<section class="sx-needs"><div class="sx-h">Wat heb je nodig?</div><div class="sx-plan">${D.scene==='diner'?`<label>Tafels<input type="number" min="0" max="200" value="${esc(D.plan.tables)}" data-a="plan" data-k="tables"></label><label>Gasten per tafel<input type="number" min="0" max="40" value="${esc(D.plan.perTable)}" data-a="plan" data-k="perTable"></label>`:`<label>Gasten<input type="number" min="0" max="2000" value="${esc(D.plan.guests)}" data-a="plan" data-k="guests"></label>`}</div>
<div class="sx-tbl">${rows.map(r=>{const ok=r.item&&!r.alt&&r.free>=r.qty;return `<div class="sx-tr"><span class="l">${esc(r.label)}</span><span class="q">${r.qty}</span><span class="i">${r.item?(r.alt?'Ander model: ':'')+esc(r.item.name)+' · '+r.free+' vrij':'Niet in inventaris'}</span><span class="bc-pill ${ok?'ok':r.item?'gold':'line'}">${ok?'Genoeg':r.alt?'Ander model':r.item?'Tekort '+(r.qty-r.free):'Huren of kopen'}</span></div>`;}).join('')||'<p class="sx-empty">Vul het aantal tafels of gasten in.</p>'}</div>
<div class="sx-row2"><button type="button" class="bc-btn sm" data-a="reserve" ${rows.some(r=>r.item&&!r.alt&&r.free>0)?'':'disabled'}>Reserveer uit inventaris</button><button type="button" class="bc-btn ghost sm" data-a="tolist">Zet op de opbouwlijst</button></div></section>`;}

function render(){const s=S(),el=cur.el;if(!el||!s)return;const [w,h]=dims(s);
  el.innerHTML=`<div class="sx ${s.kind==='decor'?'sx-decor':''}">
<div class="sx-top">${weddingSel(s)}${headRow(s)}</div>
${presetRow(s)}
${toolbar(s)}
<div class="sx-body"><aside class="sx-left">${layerPanel(s)}</aside>
<div class="sx-stage"><div class="sx-canvas" style="width:${Math.round((s.kind==='showroom'?560:820)*s.zoom)}px;max-width:${s.zoom>1?'none':'100%'};aspect-ratio:${w}/${h}"><div class="sx-svg">${svgNow(s)}</div><canvas class="sx-draw ${s.tool!=='select'?'on':''}" width="${w*2}" height="${h*2}"></canvas></div></div>
<aside class="sx-right">${propPanel(s)}</aside></div>
<div class="sx-save"><input data-a="name" maxlength="60" placeholder="${s.kind==='showroom'?'Naam van de look, bv. Look 1 · kant':'Naam, bv. Diner · bordeaux'}" value="${esc(s.name)}"><button type="button" class="bc-btn sm" data-a="save">${s.editId?'Bijwerken':'Bewaar bij dit koppel'}</button>${s.editId?'<button type="button" class="bc-btn ghost sm" data-a="new">Nieuw ontwerp</button>':''}</div>
${needsPanel(s)}
${aiPanel(s)}
<div class="sx-h">Bewaard voor dit koppel</div>${savedList(s)}
</div>`;
  paintDrawing();}
function paintDrawing(){const s=S(),cv=cur.el&&cur.el.querySelector('.sx-draw');if(!cv)return;const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);const src=s.draw[figKey(s)];if(src){const im=new Image();im.onload=()=>ctx.drawImage(im,0,0,cv.width,cv.height);im.src=src;}}
function refreshSVG(){const s=S(),box=cur.el&&cur.el.querySelector('.sx-svg');if(box)box.innerHTML=svgNow(s);}
function refreshPanels(){const s=S();const l=cur.el.querySelector('.sx-left'),r=cur.el.querySelector('.sx-right');if(l)l.innerHTML=layerPanel(s);if(r)r.innerHTML=propPanel(s);const tb=cur.el.querySelector('.sx-tools');if(tb)tb.outerHTML=toolbar(s);const nd=cur.el.querySelector('.sx-needs');if(nd)nd.outerHTML=needsPanel(s);}

function setVal(k,v){const s=S();pushUndo();
  let val=v;const old=getPath(s.spec,k);if(typeof old==='boolean')val=!!v;else if(typeof old==='number')val=Number(v);
  setPath(s.spec,k,val);refreshSVG();refreshPanels();}
function bind(el){
  el.addEventListener('click',e=>{const b=e.target.closest('[data-a]');const s=S();
    if(!b){const g=e.target.closest('[data-layer]');if(g&&s.tool==='select'){const id=g.getAttribute('data-layer');if(s.kind==='showroom'&&s.spec.view==='both'){const svg=el.querySelector('.sx-svg svg'),pt=svg.getBoundingClientRect();s.fig=(e.clientX-pt.left)/pt.width<.5?'groom':'bride';}if(layersOf(s).some(l=>l.id===id)){s.layer=id;render();}}return;}
    const a=b.dataset.a,v=b.dataset.v;
    if(['color','range','brush','pcolor','alpha','name','plan','wedding','venue'].includes(a)&&b.tagName!=='BUTTON')return;
    if(a==='set'){setVal(b.dataset.k,v);}
    else if(a==='layer'){s.layer=v;refreshPanels();}
    else if(a==='fig'){s.fig=v;if(!layersOf(s).some(l=>l.id===s.layer))s.layer=layersOf(s)[1].id;render();}
    else if(a==='view'){pushUndo();s.spec.view=v;if(v!=='both')s.fig=v;render();}
    else if(a==='scene'){pushUndo();s.spec.scene=v;s.layer=v==='diner'?'center':'arch';render();}
    else if(a==='tool'){s.tool=v;render();}
    else if(a==='clear'){pushUndo();delete s.draw[figKey(s)];paintDrawing();refreshPanels();}
    else if(a==='undo'&&s.undo.length){s.redo.push(snapshot(s));restore(s.undo.pop());render();}
    else if(a==='redo'&&s.redo.length){s.undo.push(snapshot(s));restore(s.redo.pop());render();}
    else if(a==='zoom'){s.zoom=clamp(Math.round((s.zoom+(+v)*.25)*100)/100,.5,2);render();}
    else if(a==='png'){exportPNG().then(u=>download(u,(s.name||(s.kind==='showroom'?'look':'decor'))+'.png')).catch(()=>toast('Exporteren lukt niet'));}
    else if(a==='preset'){const P=(s.kind==='showroom'?PRESETS:DPRESETS)[+v];if(!P)return;pushUndo();const keep=s.kind==='showroom'?{bs:s.spec.bride.skin,gs:s.spec.groom.skin,bh:s.spec.bride.hair,gh:s.spec.groom.hair}:null;s.spec=deepMerge(clone(s.kind==='showroom'?DEFAULT_LOOK:DEFAULT_DECOR),clone(P[1]));if(keep){s.spec.bride.skin=keep.bs;s.spec.groom.skin=keep.gs;s.spec.bride.hair=keep.bh;s.spec.groom.hair=keep.gh;}else s.spec.plan=clone(S().spec.plan||DEFAULT_DECOR.plan);if(!s.name)s.name=P[0];render();}
    else if(a==='moodcol'){const pal=(host.palette(S().wid)||[]).filter(isHex);if(!pal.length)return;pushUndo();
      if(s.kind==='showroom'){const b=s.spec.bride,g=s.spec.groom;b.dress.sashColor=pal[1]||pal[0];b.bouquet.color=pal[0];b.bouquet.color2=pal[2]||pal[1]||pal[0];g.tie.color=pal[3]||pal[2]||pal[0];g.pocket.color=pal[1]||pal[0];g.vest.color=pal[3]||pal[0];}
      else{const D=s.spec;D.center.c1=pal[0];D.center.c2=pal[1]||pal[0];D.center.c3=pal[2]||pal[0];D.runner.color=pal[3]||pal[2]||pal[0];D.settings.napkin=pal[2]||pal[0];}
      render();toast('Kleuren van het moodboard toegepast');}
    else if(a==='save')saveDesign();
    else if(a==='new'){s.editId=null;s.name='';render();}
    else if(a==='load'||a==='dup'){const x=listOf(s).find(y=>y.id===v);if(!x)return;pushUndo();s.spec=deepMerge(clone(s.kind==='showroom'?DEFAULT_LOOK:DEFAULT_DECOR),clone(x.spec));s.draw=clone(x.draw||{});s.editId=a==='load'?x.id:null;s.name=a==='load'?x.name:x.name+' (kopie)';render();window.scrollTo&&cur.el.scrollIntoView({behavior:'smooth',block:'start'});}
    else if(a==='del'){if(s.confirmDel!==v){s.confirmDel=v;render();setTimeout(()=>{if(s.confirmDel===v){s.confirmDel=null;render();}},4000);return;}s.confirmDel=null;const arr=listOf(s);const i=arr.findIndex(y=>y.id===v);if(i>=0){const nm=arr[i].name;arr.splice(i,1);if(s.editId===v)s.editId=null;host.commit((s.kind==='showroom'?'Look verwijderd: ':'Decorontwerp verwijderd: ')+nm,s.wid);}}
    else if(a==='ai')runAI();
    else if(a==='dl'&&s.ai.img)download(s.ai.img,(s.name||'ai-foto')+'.png');
    else if(a==='keep'&&s.ai.img)keepImage();
    else if(a==='reserve')reserve();
    else if(a==='tolist')toList();
  });
  el.addEventListener('input',e=>{const t=e.target,a=t.dataset&&t.dataset.a,s=S();if(!a)return;if(t.type==='range')t.style.setProperty('--p',Math.round((t.value-t.min)/(t.max-t.min)*100)+'%');
    if(a==='color'){setPath(s.spec,t.dataset.k,t.value);refreshSVG();}
    if(a==='range'){const sp=t.closest('.sx-c')?.querySelector('b');setPath(s.spec,t.dataset.k,Number(t.value));if(sp){const c=(layersOf(s).flatMap(l=>l.ctrls).find(c=>base(s)+c.k===t.dataset.k));sp.textContent=c&&c.labels?c.labels[t.value]:t.value;}refreshSVG();}
    if(a==='brush')s.brush=+t.value;if(a==='alpha')s.alpha=(+t.value)/100;if(a==='pcolor')s.color=t.value;if(a==='name')s.name=t.value.slice(0,60);
  });
  el.addEventListener('change',e=>{const t=e.target,a=t.dataset&&t.dataset.a,s=S();if(!a)return;
    if(a==='color'||a==='range'){s.undo.push(s.lastSnap||snapshot(s));s.redo=[];refreshPanels();}
    if(a==='wedding'){s.wid=t.value;s.editId=null;render();}
    if(a==='plan'){s.spec.plan[t.dataset.k]=clamp(parseInt(t.value,10)||0,0,2000);refreshPanels();}
    if(a==='venue'&&t.files&&t.files[0])venuePhoto(t.files[0]);
  });
  el.addEventListener('focusin',e=>{const t=e.target;if(t.dataset&&(t.dataset.a==='color'||t.dataset.a==='range'))S().lastSnap=snapshot(S());});
  el.addEventListener('submit',e=>{const f=e.target;if(f.dataset.a!=='edit')return;e.preventDefault();const s=S(),instr=String(new FormData(f).get('instr')||'').trim();if(!instr||!s.ai.img)return;s.ai.instr=instr;editAI(instr);});
  // drawing
  let drawing=false,last=null;
  const pos=(cv,e)=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height];};
  el.addEventListener('pointerdown',e=>{const cv=e.target.closest('.sx-draw');const s=S();if(!cv||s.tool==='select')return;e.preventDefault();cv.setPointerCapture(e.pointerId);drawing=true;s.undo.push(snapshot(s));s.redo=[];last=pos(cv,e);stroke(cv,last,last);});
  el.addEventListener('pointermove',e=>{if(!drawing)return;const cv=e.target.closest('.sx-draw')||el.querySelector('.sx-draw');const p=pos(cv,e);stroke(cv,last,p);last=p;});
  const end=()=>{if(!drawing)return;drawing=false;const s=S(),cv=el.querySelector('.sx-draw');if(cv)s.draw[figKey(s)]=cv.toDataURL('image/png');refreshPanels();};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
}
function stroke(cv,a,b){const s=S(),ctx=cv.getContext('2d');ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=s.brush*2;
  if(s.tool==='erase'){ctx.globalCompositeOperation='destination-out';ctx.strokeStyle='#000';}else{ctx.globalAlpha=s.alpha;ctx.strokeStyle=s.color;}
  ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0]+.01,b[1]);ctx.stroke();ctx.restore();}
function listOf(s){if(s.kind==='showroom'){const b=host.board(s.wid);if(!b)return [];if(!Array.isArray(b.looks))b.looks=[];return b.looks;}const d=host.decor(s.wid);if(!d)return [];if(!Array.isArray(d.designs))d.designs=[];return d.designs;}
function saveDesign(){const s=S();if(!s.wid){toast('Kies eerst een wedding');return;}const arr=listOf(s);
  const name=(s.name||'').trim()||(s.kind==='showroom'?'Look '+(arr.length+1):'Decor '+(arr.length+1));
  let draw=clone(s.draw);const size=JSON.stringify(draw).length;if(size>180000){draw={};toast('De tekening is te groot om mee te bewaren; download ze als PNG.');}
  const item={id:s.editId||uid(),name,spec:clone(s.spec),draw,updated:new Date().toISOString()};if(s.kind==='decor')item.scene=s.spec.scene;
  const i=arr.findIndex(x=>x.id===item.id);if(i>=0)arr[i]=item;else arr.unshift(item);if(arr.length>30)arr.length=30;
  s.editId=item.id;s.name=name;host.commit((s.kind==='showroom'?'Look bewaard: ':'Decorontwerp bewaard: ')+name,s.wid);toast('Bewaard');}

/* ---------- export ---------- */
function loadImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});}
async function exportPNG(maxW){const s=S(),[w,h]=dims(s),k=maxW?maxW/w:2,cv=document.createElement('canvas');cv.width=Math.round(w*k);cv.height=Math.round(h*k);const ctx=cv.getContext('2d');
  const svg=svgNow(s,{size:[cv.width,cv.height]});const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  try{const im=await loadImg(url);ctx.drawImage(im,0,0,cv.width,cv.height);}finally{URL.revokeObjectURL(url);}
  const d=s.draw[figKey(s)];if(d){const im=await loadImg(d);ctx.drawImage(im,0,0,cv.width,cv.height);}
  return cv.toDataURL('image/png');}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=String(name).replace(/[^\w .()-]+/g,'_');document.body.appendChild(a);a.click();a.remove();}
async function shrink(dataUrl,max=1280){const im=await loadImg(dataUrl);const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const cv=document.createElement('canvas');cv.width=Math.round(im.naturalWidth*k);cv.height=Math.round(im.naturalHeight*k);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.9);}

/* ---------- AI ---------- */
function aiErr(e){const m=e&&e.message||'Er ging iets mis';if(e&&e.status===403)return m+' Vraag de admin om het SQL-bestand van 1 december uit te voeren.';return m;}
async function callAI(payload){const s=S();s.ai.busy=true;s.ai.err='';s.ai.note='';render();
  try{
    if(!host.cloud||typeof host.cloud.aiImage!=='function'){s.ai.img=payload.image;s.ai.note='Voorbeeld zonder AI.';return;}
    const out=await host.cloud.aiImage(payload);const img=out&&out.images&&out.images[0];if(!img)throw new Error('Geen beeld ontvangen van de AI');s.ai.img=img;
  }catch(e){s.ai.err=aiErr(e);}finally{s.ai.busy=false;render();}}
async function runAI(){const s=S();let png;try{png=await shrink(await exportPNG(960),1280);}catch(e){toast('De schets omzetten lukt niet');return;}
  const prompt=s.kind==='showroom'?lookPrompt(s.spec):decorPrompt(s.spec);
  await callAI({prompt,image:png,size:s.kind==='showroom'?'1024x1536':'1536x1024',forceRatio:true,quality:'medium',n:1});}
async function editAI(instr){const s=S();let img=s.ai.img;try{img=await shrink(img,1280);}catch(e){}
  await callAI({prompt:`Edit this ${s.kind==='showroom'?'wedding fashion photo':'wedding decor photo'}: ${instr}. Keep everything else the same, photorealistic.`,image:img,size:'auto',quality:'medium',n:1});}
async function venuePhoto(file){if(!/^image\//.test(file.type)){toast('Kies een foto');return;}if(file.size>15*1024*1024){toast('Foto is groter dan 15 MB');return;}
  const r=new FileReader();r.onload=async()=>{let img;try{img=await shrink(String(r.result),1536);}catch(e){toast('Deze foto kan niet gelezen worden');return;}
    await callAI({prompt:'Decorate this wedding venue photo, keep the architecture, perspective and light of the room. Add: '+decorPrompt(S().spec).replace(/^Photorealistic photo of /,''),image:img,size:'auto',quality:'medium',n:1});};r.readAsDataURL(file);}
async function keepImage(){const s=S(),w=host.weddings().find(x=>x.id===s.wid);try{await host.saveImage({image:s.ai.img,wid:s.wid,title:(s.name||(s.kind==='showroom'?'Look':'Decor'))+' · AI',couple:w?w.couple:'',date:w?w.date:''});}catch(e){toast('Bewaren lukt niet: '+(e.message||e));}}

/* ---------- inventory ---------- */
function reserve(){const s=S(),rows=decorNeeds(s.spec).filter(r=>r.item&&!r.alt&&r.free>0);if(!rows.length)return;const done=[];rows.forEach(r=>{const take=Math.min(r.qty,r.free);r.item.reserved+=take;done.push(take+' '+r.item.name);});host.commit('Gereserveerd voor decor: '+done.join(', '),s.wid);toast('Gereserveerd: '+done.join(', '));}
function toList(){const s=S(),d=host.decor(s.wid);if(!d){toast('Kies eerst een wedding');return;}if(!Array.isArray(d.items))d.items=[];const D=s.spec,rows=decorNeeds(D);
  const lines=rows.map(r=>`${r.label} × ${r.qty}`);
  if(D.scene==='diner')lines.push(`Centerpiece: ${({hoog:'hoog bloemstuk',laag:'lage bloemen',kandelaars:'kandelaars',lantaarns:'lantaarns',pampas:'pampas',mix:'mix'})[D.center.type]}`);
  else lines.push(`Ceremonieboog ${D.arch.type} met bloemen`);
  let n=0;lines.forEach(l=>{if(!d.items.some(i=>i.label===l)){d.items.push({id:'x'+uid(),label:l,done:false});n++;}});host.commit('Op de opbouwlijst: '+n+' onderdelen',s.wid);toast(n?n+' onderdelen op de opbouwlijst':'Alles stond al op de opbouwlijst');}

/* ---------- mount ---------- */
function mount(kind,el,h){host=Object.assign(host,h||{});if(!ST[kind])ST[kind]=newState(kind);cur={kind,el};const s=ST[kind];if(h&&h.wid&&!s.wid)s.wid=h.wid;
  if(!el.dataset.sx){el.dataset.sx='1';bind(el);}render();}
window.BCStudios={showroom:(el,h)=>mount('showroom',el,h),decor:(el,h)=>mount('decor',el,h),_lookSVG:lookSVG,_decorSVG:decorSVG,_lookPrompt:lookPrompt,_decorPrompt:decorPrompt};
})();
