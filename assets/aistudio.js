/* Belles Creators · Atelier — AI Studio (owner only).
   Wizard that turns a photo of a venue (or nothing at all) into a decorated wedding visual,
   with free choice of style, colours, light, flowers, elements and AI settings.
   The result opens as a normal maquette in the atelier editor, so every atelier tool
   (cut/paste, colours, brush, eraser, blend, shadows, move, rotate…) keeps working on it.
   Images come from the Supabase edge function `ai-maquette`; without it (local demo, or the
   function not installed yet) a simulated preview is shown. */
(function(){
'use strict';
const W=960,H=540;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isHex=c=>/^#[0-9a-f]{6}$/i.test(c||'');
const LS='bc_ai_studio_v1',LS_PAL='bc_ai_palettes_v1';
const lsGet=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v;}catch(e){return d;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};

/* ================= options ================= */
const FORMATS=[
  ['board','Presentatiebord','Beeld + palet + notities'],
  ['mood','Moodboard','4 varianten op één pagina'],
  ['single','Enkel beeld','Volle foto met bijschrift'],
  ['ba','Voor & na','Originele zaal naast het ontwerp'],
  ['book','Mini wedding book','Cover, ontwerp, palet en keuzes']
];
const MOMENTS=[
  ['ceremony','Ceremonie','wedding ceremony setup with aisle and seating for guests'],
  ['cocktail','Vin d’honneur','elegant wedding cocktail reception area'],
  ['dinner','Diner','wedding dinner reception with dressed tables'],
  ['party','Feest & dansvloer','wedding party with a dance floor and evening atmosphere'],
  ['lounge','Lounge','stylish wedding lounge area for guests'],
  ['photo','Fotowand','wedding photo backdrop and photo corner'],
  ['entrance','Inkom','decorated wedding venue entrance and welcome area']
];
const STYLES=[
  ['luxe','Luxe & glamour','luxurious glamorous decor, crystal chandeliers, gold accents, abundant florals'],
  ['romantic','Romantisch','romantic decor, soft draping fabrics, roses and peonies, candlelight'],
  ['boho','Boho','bohemian decor, pampas grass, macrame, dried flowers, rattan, warm natural textures'],
  ['minimal','Minimalistisch','minimalist modern decor, clean lines, refined simplicity, lots of negative space'],
  ['garden','Tuin & natuur','garden decor, lush greenery, wildflowers, wooden elements, fairy lights'],
  ['afro','Afro-chic','elegant afro-chic decor, rich textiles, bold patterns, gold and earthy tones, tropical flowers'],
  ['classic','Klassiek','timeless classic decor, white linens, tall candelabras, symmetrical arrangements'],
  ['royal','Royal','royal palace style decor, velvet, gilded details, grand florals, regal atmosphere'],
  ['modern','Modern art','modern art-gallery style decor, sculptural florals, acrylic and mirror details'],
  ['rustic','Rustiek','rustic decor, wooden tables, linen, olive branches, lanterns'],
  ['medit','Mediterraans','mediterranean decor, terracotta, lemons, olive trees, whitewashed details'],
  ['oriental','Oosters','oriental decor, lanterns, rich carpets, low lounge seating, brass details'],
  ['vintage','Vintage','vintage decor, antique furniture, lace, vintage glassware, muted tones'],
  ['blacktie','Black tie','black tie gala decor, dramatic lighting, black and gold, statement florals']
];
const PALETTES=[
  ['velours','Velours bordeaux (huisstijl)',['#2d0809','#7a1f2b','#e6c48f','#fbe9c6']],
  ['blush','Blush & champagne',['#f4d7d7','#e8c9a8','#fffaf3','#c9a96e']],
  ['white','Wit & groen',['#ffffff','#e9efe4','#8fa98a','#4f6b4c']],
  ['allwhite','All white',['#ffffff','#f7f3ec','#e9e2d6','#d9cfbf']],
  ['pastel','Pastel',['#e8c9cc','#cfe3d8','#cfdcea','#ddd3ea','#f1e1a8']],
  ['terra','Terracotta',['#c8643b','#e3a57a','#f1dcc4','#7a5340']],
  ['navy','Navy & zilver',['#1f2d4d','#4a6194','#c7ccd6','#f5f6f8']],
  ['emerald','Smaragd & goud',['#0f4d3a','#2f7a5f','#d4b06a','#f3ead7']],
  ['lilac','Lila & zilver',['#b9a3d1','#e3d9ef','#c9cdd6','#ffffff']],
  ['black','Zwart & goud',['#0d0d0d','#3a3a3a','#c9a24a','#f5ecd9']],
  ['sunset','Sunset',['#f28c6b','#f6b38e','#f9d9a8','#b2475d']],
  ['earth','Aardetinten',['#8b6b4a','#c2a27c','#e7d8c1','#5d6b4f']]
];
const LIGHTS=[
  ['day','Daglicht','bright natural daylight'],
  ['golden','Gouden uur','warm golden hour sunlight'],
  ['candle','Kaarslicht','warm evening candlelight, intimate glow'],
  ['night','Avond & spots','evening ambience with uplighting and spotlights'],
  ['fairy','Lichtjes','soft romantic fairy-light glow']
];
const SEASONS=[['','Geen voorkeur',''],['spring','Lente','spring season, fresh blossoms'],['summer','Zomer','summer season, lush and bright'],['autumn','Herfst','autumn season, warm foliage tones'],['winter','Winter','winter season, cosy and elegant, hints of frost']];
const FLOWERS=[
  ['roses','Rozen','roses'],['peonies','Pioenen','peonies'],['orchids','Orchideeën','orchids'],['hydrangea','Hortensia','hydrangeas'],
  ['calla','Calla’s','calla lilies'],['tulips','Tulpen','tulips'],['wild','Wilde bloemen','wildflowers'],['pampas','Pampas','pampas grass'],
  ['dried','Droogbloemen','dried flowers'],['green','Groen & eucalyptus','eucalyptus and greenery'],['tropical','Tropisch','tropical flowers and palm leaves'],['gyps','Gipskruid','baby’s breath']
];
const AMOUNTS=[['subtle','Subtiel'],['balanced','Gebalanceerd'],['rich','Overvloedig']];
const TABLES=[['','Geen voorkeur',''],['long','Lange tafels','long banquet tables'],['round','Ronde tafels','round guest tables'],['mixed','Gemengd','a mix of long and round tables'],['king','Koningstafel','one grand king’s table'],['none','Geen tafels','no dining tables']];
const ELEMENTS=[
  ['arch','Bloemenboog / altaar','a floral ceremony arch',1],
  ['aisle','Gangpad met bloemen','an aisle lined with flowers and candles',0],
  ['tables','Gedekte tafels','fully dressed tables with tableware and centerpieces',1],
  ['candles','Kaarslicht','lots of warm candlelight',1],
  ['chand','Kroonluchters','crystal chandeliers',0],
  ['draping','Stofdrapering','elegant ceiling and wall fabric draping',0],
  ['lights','Lichtsnoeren','string fairy lights overhead',0],
  ['sweet','Sweetheart table','a sweetheart table for the couple',0],
  ['dance','Dansvloer','a dance floor',0],
  ['lounge','Lounge-hoek','a stylish lounge seating area',0],
  ['cake','Wedding cake','an elegant wedding cake display',0],
  ['champ','Champagnetoren','a champagne tower',0],
  ['sign','Welkomstbord','an elegant welcome sign',0],
  ['wall','Bloemenwand','a flower wall backdrop',0],
  ['mirror','Spiegels','decorative mirrors',0],
  ['neon','Neon-tekst','a neon sign',0]
];
const STRENGTH=[['subtle','Subtiel','Add wedding decor but keep the space very recognisable.'],['medium','Gemiddeld','Decorate the space fully for a wedding.'],['full','Volledig','Completely restyle and transform the space.']];
const RATIOS=[['photo','Zoals de foto'],['land','Liggend 3:2','1536x1024'],['port','Staand 2:3','1024x1536'],['square','Vierkant','1024x1024']];
const QUALITY=[['low','Snel'],['medium','Normaal'],['high','Hoog']];
const QUICK=['Meer bloemen','Minder druk','Warmer licht','Meer kaarslicht','Meer goud','Lichter en frisser','Avondsfeer','Meer groen','Andere tafelopstelling','Meer luxe'];
const NAMES=[['#ffffff','white'],['#f7f1ea','ivory'],['#f3e6d3','cream'],['#e8c9a8','champagne'],['#c9a96e','gold'],['#e6c48f','champagne gold'],['#d4af37','gold'],['#b98a48','antique gold'],['#c0c0c0','silver'],['#808080','grey'],['#0d0d0d','black'],['#3b2416','chocolate brown'],['#8b6b4a','warm brown'],['#c2a27c','sand'],['#c8643b','terracotta'],['#b7410e','rust'],['#7a1f2b','burgundy'],['#2d0809','deep bordeaux'],['#b2475d','raspberry'],['#e8a0b0','pink'],['#f4d7d7','blush pink'],['#f28c6b','coral'],['#f6b38e','peach'],['#f1e1a8','butter yellow'],['#e8d36a','yellow'],['#cfe3d8','mint'],['#8fa98a','sage green'],['#4f6b4c','olive green'],['#0f4d3a','emerald green'],['#cfdcea','powder blue'],['#6a9ac7','dusty blue'],['#1f2d4d','navy blue'],['#ddd3ea','lavender'],['#b9a3d1','lilac'],['#6b3fa0','purple']];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>'#'+a.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('');
function colorName(h){if(!isHex(h))return '';const c=rgb(h);let best='',bd=1e9;for(const [x,n] of NAMES){const d=rgb(x).reduce((s,v,i)=>s+(v-c[i])**2,0);if(d<bd){bd=d;best=n;}}return best;}

/* ================= state ================= */
const DEF={format:'board',moment:'dinner',styles:['luxe'],customStyle:'',palette:'velours',custom:['#7a1f2b','#e6c48f','#fbe9c6','#ffffff'],useCustom:false,colorAmount:'balanced',light:'golden',season:'',flowers:['roses','peonies'],customFlowers:'',flowerAmount:'balanced',tables:'long',elements:Object.fromEntries(ELEMENTS.map(e=>[e[0],!!e[3]])),customEls:'',strength:'medium',keep:true,ratio:'photo',quality:'medium',count:1,extra:'',avoid:'',couple:'',date:'',place:'',manual:false,prompt:''};
let S=Object.assign(JSON.parse(JSON.stringify(DEF)),lsGet(LS,{}));
S.elements=Object.assign({},DEF.elements,S.elements||{});
const R={refs:[],source:null,srcW:0,srcH:0,result:null,variants:[],history:[],busy:false,demoNote:false,showPrompt:false};
let host={cloud:null,toast:t=>console.log(t),create:null},root=null;
const toast=t=>{try{host.toast(t);}catch(e){}};
function persist(){const o={...S};lsSet(LS,o);}

/* ================= prompt ================= */
const pick=(list,id)=>list.find(x=>x[0]===id)||list[0];
function paletteColors(){return S.useCustom?S.custom.filter(isHex):pick(PALETTES,S.palette)[2];}
function paletteLabel(){return S.useCustom?'Eigen palet':pick(PALETTES,S.palette)[1];}
function styleLabel(){const l=S.styles.map(id=>pick(STYLES,id)[1]);if(S.customStyle.trim())l.push(S.customStyle.trim());return l.join(' · ')||'Eigen stijl';}
function buildPrompt(){
  const mo=pick(MOMENTS,S.moment),st=pick(STRENGTH,S.strength);
  const p=[];
  if(R.source){p.push(`Transform this venue photo into a beautifully decorated ${mo[2]}.`);p.push(st[2]);if(S.keep)p.push('Keep the exact architecture, walls, windows, floor, perspective and lighting direction of the original photo.');}
  else p.push(`Create a photorealistic image of a beautifully decorated ${mo[2]}${S.place?` at ${S.place}`:''}.`);
  const styles=S.styles.map(id=>pick(STYLES,id)[2]);if(S.customStyle.trim())styles.push(S.customStyle.trim());
  if(styles.length)p.push('Style: '+styles.join('; ')+'.');
  const cols=paletteColors();
  if(cols.length){const amt={subtle:'Use these colours as subtle accents only.',balanced:'Use these colours in a balanced way throughout the decor.',rich:'Make these colours bold and dominant in the decor.'}[S.colorAmount];
    p.push(`Colour palette: ${cols.map(c=>`${colorName(c)} (${c})`).join(', ')}. ${amt}`);}
  p.push('Lighting: '+pick(LIGHTS,S.light)[2]+'.');
  if(S.season)p.push('Season: '+pick(SEASONS,S.season)[2]+'.');
  const fl=S.flowers.map(id=>pick(FLOWERS,id)[2]);if(S.customFlowers.trim())fl.push(S.customFlowers.trim());
  if(fl.length)p.push(`Flowers: ${fl.join(', ')}, ${({subtle:'used sparingly',balanced:'in generous arrangements',rich:'in abundant, overflowing arrangements'})[S.flowerAmount]}.`);
  if(S.tables)p.push('Table setup: '+pick(TABLES,S.tables)[2]+'.');
  const els=ELEMENTS.filter(e=>S.elements[e[0]]).map(e=>e[2]);if(S.customEls.trim())els.push(S.customEls.trim());
  if(els.length)p.push('Include '+els.join(', ')+'.');
  if(S.extra.trim())p.push('Additional wishes: '+S.extra.trim()+'.');
  if(S.avoid.trim())p.push('Avoid: '+S.avoid.trim()+'.');
  p.push('Photorealistic, professional wedding photography, high detail, no people, no text, no watermark.');
  return p.join(' ');
}
const finalPrompt=()=>S.manual&&S.prompt.trim()?S.prompt.trim():buildPrompt();
function sizeFor(w,h){const r=w&&h?w/h:1.5;return r>1.2?'1536x1024':r<.83?'1024x1536':'1024x1024';}
function studioSize(){if(S.ratio==='photo')return sizeFor(R.srcW||3,R.srcH||2);return pick(RATIOS,S.ratio)[2];}

/* ================= reference photos (sent with the text, shared with the editor) ================= */
const MAX_REFS=3;
const refsHTML=()=>`<div class="ai-refs">${R.refs.map((s,i)=>`<span class="ai-refimg"><img src="${s}" alt="Voorbeeldfoto ${i+1}"><button type="button" data-refdel="${i}" title="Verwijderen">✕</button></span>`).join('')}${R.refs.length<MAX_REFS?`<button type="button" class="ai-refadd" data-refadd title="Een foto meesturen als voorbeeld voor de AI">📎 ${R.refs.length?'Nog een foto':'Voorbeeldfoto meesturen'}</button>`:''}<input type="file" class="ai-reffile" accept="image/*" multiple hidden></div>`;
const redrawRefs=()=>document.querySelectorAll('.ai-refs').forEach(n=>{n.outerHTML=refsHTML();});
async function addRefs(files){
  for(const f of files.filter(x=>/^image\//.test(x.type))){
    if(R.refs.length>=MAX_REFS){toast('Maximaal '+MAX_REFS+' voorbeeldfoto’s');break;}
    try{R.refs.push((await fileToData(f,1024)).src);}catch(e){toast(e.message);}
  }
  redrawRefs();
}
// Clicks/changes inside any .ai-refs block (studio or editor). Returns true when handled.
function refsEvent(ev){
  const t=ev.target;
  if(ev.type==='change'){if(!t.classList||!t.classList.contains('ai-reffile'))return false;const f=[...t.files];t.value='';addRefs(f);return true;}
  const b=t.closest&&t.closest('[data-refadd],[data-refdel]');if(!b)return false;
  ev.stopPropagation();
  if(b.dataset.refdel!=null){R.refs.splice(+b.dataset.refdel,1);redrawRefs();}
  else b.closest('.ai-refs').querySelector('.ai-reffile').click();
  return true;
}

/* ================= AI call (shared with the editor) ================= */
function isDemo(){return !host.cloud||typeof host.cloud.aiImage!=='function';}
async function generate(o){
  // o: {prompt, image?, region?, size?, forceRatio?, quality?, n?}; the reference photos in R.refs always go along
  const n=clamp(o.n||1,1,4);
  if(!isDemo()){
    try{
      const r=await host.cloud.aiImage({prompt:o.prompt,image:o.image||null,region:o.region||null,size:o.size||'auto',forceRatio:!!o.forceRatio,quality:o.quality||S.quality,n,refs:R.refs});
      if(r&&Array.isArray(r.images)&&r.images.length)return {images:r.images,demo:false};
      throw new Error('Geen beeld ontvangen');
    }catch(e){
      if(!(e&&(e.status===404||e.code==='no_key'||/not found|no_key|GEMINI_API_KEY/i.test(e.message||''))))throw e;
      if(!R.demoNote){R.demoNote=true;toast('De AI-functie is nog niet geïnstalleerd: je ziet een voorbeeldbeeld.');}
    }
  }
  const imgs=[];for(let i=0;i<n;i++)imgs.push(await fakeResult(o,i));
  return {images:imgs,demo:true};
}
function loadImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});}
function fakeResult(o,seed){
  return new Promise(async resolve=>{
    const pal=(o.palette||paletteColors()).filter(isHex);const P=pal.length?pal:['#e6c48f','#7a1f2b'];
    const [sw,sh]=(o.size&&o.size!=='auto'?o.size:'1536x1024').split('x').map(Number);
    const c=document.createElement('canvas'),x=c.getContext('2d');
    if(o.image){
      const img=await loadImg(o.image);c.width=img.naturalWidth;c.height=img.naturalHeight;
      x.drawImage(img,0,0);const reg=o.region;
      const region=(fn)=>{x.save();if(reg){x.beginPath();x.rect(reg.x*c.width,reg.y*c.height,reg.w*c.width,reg.h*c.height);x.clip();}fn();x.restore();};
      region(()=>{x.filter=`saturate(1.25) brightness(1.06) contrast(1.05) sepia(.15) hue-rotate(${seed*16}deg)`;x.drawImage(img,0,0);x.filter='none';
        x.globalCompositeOperation='soft-light';x.fillStyle=P[seed%P.length];x.fillRect(0,0,c.width,c.height);x.globalCompositeOperation='source-over';
        if(reg){x.fillStyle='rgba(255,230,235,.18)';x.fillRect(0,0,c.width,c.height);}});
      if(!reg){const g=x.createRadialGradient(c.width/2,c.height/2,c.height*.3,c.width/2,c.height/2,c.height*.85);g.addColorStop(0,'rgba(255,240,220,0)');g.addColorStop(1,'rgba(45,8,9,.35)');x.fillStyle=g;x.fillRect(0,0,c.width,c.height);}
    }else{
      c.width=sw/2;c.height=sh/2;
      const g=x.createLinearGradient(0,0,c.width,c.height);P.forEach((col,i)=>g.addColorStop(i/Math.max(1,P.length-1),col));x.fillStyle=g;x.fillRect(0,0,c.width,c.height);
      for(let i=0;i<26;i++){const r=20+((i*37+seed*13)%70);x.globalAlpha=.25;x.fillStyle=P[(i+seed)%P.length];x.beginPath();x.arc((i*97+seed*61)%c.width,(i*53+seed*29)%c.height,r,0,Math.PI*2);x.fill();}
      x.globalAlpha=1;x.fillStyle='rgba(20,4,5,.45)';x.fillRect(0,c.height-56,c.width,56);x.fillStyle='#fbe9c6';x.font='italic 26px Cormorant, Georgia, serif';x.textAlign='center';x.fillText('Voorbeeld · AI nog niet gekoppeld',c.width/2,c.height-20);
    }
    setTimeout(()=>resolve(c.toDataURL('image/jpeg',.88)),500+seed*150);
  });
}

/* ================= images ================= */
function fileToData(f,max=1536){
  return new Promise((res,rej)=>{const u=URL.createObjectURL(f),img=new Image();
    img.onload=()=>{const r=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*r);c.height=Math.round(img.height*r);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res({src:c.toDataURL('image/jpeg',.9),w:c.width,h:c.height});};
    img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Afbeelding kan niet gelezen worden'));};img.src=u;});
}
async function extractColors(src,k=5){
  const img=await loadImg(src),c=document.createElement('canvas');c.width=48;c.height=Math.max(1,Math.round(48*img.height/img.width));
  const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height).data,b=new Map();
  for(let i=0;i<d.length;i+=4){const key=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);const e=b.get(key)||{n:0,r:0,g:0,b:0};e.n++;e.r+=d[i];e.g+=d[i+1];e.b+=d[i+2];b.set(key,e);}
  const out=[];for(const e of [...b.values()].sort((a,z)=>z.n-a.n)){const c2=[e.r/e.n,e.g/e.n,e.b/e.n];if(out.every(o=>o.reduce((s,v,i)=>s+(v-c2[i])**2,0)>2600))out.push(c2);if(out.length>=k)break;}
  return out.map(hex);
}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}

/* ================= maquette pages from a result ================= */
const INK='#3b2c25',GOLD='#e6c48f',LIGHT='#f6e8da',MUTED='#d9bfa8',DARKBG='#25090b',CREAM='#f7f1ea';
const T=(x,y,w,h,text,o)=>Object.assign({type:'text',x,y,w,h,text,font:'Cormorant',size:14,color:LIGHT,align:'left',bold:false,italic:false,ls:0,lh:1.35,upper:false,va:'top'},o);
const CAP=(x,y,w,text,o)=>T(x,y,w,14,text,Object.assign({font:'Jost',size:7.5,ls:.28,upper:true,color:GOLD},o));
const RECT=(x,y,w,h,fill,o)=>Object.assign({type:'shape',kind:'rect',x,y,w,h,fill,fill2:null,angle:180,radius:0,sw:0,stroke:GOLD},o);
const OVAL=(x,y,w,h,fill,o)=>RECT(x,y,w,h,fill,Object.assign({kind:'ellipse'},o));
function coverCrop(bw,bh,nw,nh){const ba=bw/bh,ia=nw/nh;return ia>ba?{x:(1-ba/ia)/2,y:0,w:ba/ia,h:1}:{x:0,y:(1-ia/ba)/2,w:1,h:ia/ba};}
const IMG=(x,y,w,h,im,o)=>Object.assign({type:'image',x,y,w,h,src:im?im.src:null,nat:im?{w:im.w,h:im.h}:undefined,crop:im?coverCrop(w,h,im.w,im.h):{x:0,y:0,w:1,h:1},shape:'rect',radius:0,f:{},sw:0,stroke:'#ffffff'},o);
const CAPBAR=text=>[RECT(0,490,960,50,'rgba(20,4,5,0.78)',{fill2:'rgba(20,4,5,0.35)',angle:0}),T(24,505,912,20,text,{size:13.5})];
async function dims(src){const i=await loadImg(src);return {src,w:i.naturalWidth,h:i.naturalHeight};}
async function buildPages(){
  const cols=paletteColors(),res=await dims(R.result),vars=await Promise.all((R.variants.length?R.variants:[R.result]).slice(0,4).map(dims));
  const src=R.source?await dims(R.source):null;
  let logo=null;try{logo=await dims('./assets/img/monogram-mark.png');}catch(e){}
  const els=ELEMENTS.filter(e=>S.elements[e[0]]).map(e=>e[1]);if(S.customEls.trim())els.push(S.customEls.trim());
  const notes='◆  '+[pick(MOMENTS,S.moment)[1],pick(LIGHTS,S.light)[1],...(S.season?[pick(SEASONS,S.season)[1]]:[]),...els.slice(0,5)].join('\n◆  ');
  const sw=(x,y,s,g)=>cols.slice(0,8).map((c,i)=>OVAL(x+i*(s+g),y,s,s,c,{sw:1,stroke:'rgba(230,196,143,0.6)'}));
  const logoEl=(x,y,w)=>logo?IMG(x,y,w,w*logo.h/logo.w,logo,{crop:{x:0,y:0,w:1,h:1}}):null;
  const board={bg:DARKBG,els:[IMG(0,0,600,540,res),RECT(600,0,360,540,'#2d0809'),logoEl(735,26,90),RECT(640,128,280,.8,GOLD,{op:.7}),
    T(620,140,320,58,'{couple}',{font:'Pinyon Script',size:38,align:'center',color:GOLD}),CAP(620,204,320,'{datelong}  ·  {PLACE}',{align:'center',color:MUTED}),
    T(620,232,320,28,styleLabel(),{italic:true,size:18,align:'center'}),CAP(640,282,280,'KLEURENPALET'),...sw(640,302,30,8),
    CAP(640,356,280,'IN HET ONTWERP'),T(640,376,280,110,notes,{font:'Jost',size:9.5,color:MUTED,lh:1.55}),
    T(620,500,320,20,'Created once. Remembered forever.',{italic:true,size:13,align:'center',color:GOLD})].filter(Boolean)};
  const mood={bg:DARKBG,els:[IMG(0,0,560,490,vars[0]),IMG(563,0,397,243,vars[1]||vars[0]),IMG(563,246,197,244,vars[2]||vars[0]),IMG(763,246,197,244,vars[3]||vars[0]),
    T(24,20,320,60,'MOODBOARD\n'+styleLabel().toUpperCase(),{font:'Cinzel',size:13,ls:.06,lh:1.25,shadow:.4}),...CAPBAR('{couple}  |  {date}  |  '+paletteLabel())]};
  const single={bg:DARKBG,els:[IMG(0,0,960,540,res),...CAPBAR('{couple}  |  '+styleLabel()+'  |  {PLACE}'),logoEl(860,452,70)].filter(Boolean)};
  const ba={bg:DARKBG,els:[src?IMG(0,0,478,490,src):IMG(0,0,478,490,null),IMG(482,0,478,490,res),T(20,16,200,30,'VOOR',{font:'Cinzel',size:14,ls:.2,shadow:.5}),T(502,16,200,30,'NA',{font:'Cinzel',size:14,ls:.2,shadow:.5}),...CAPBAR('De transformatie  |  '+styleLabel())]};
  const cover={bg:'#ecd5d8',els:[CAP(0,118,960,'WEDDING MAQUETTE',{align:'center',size:8.5,color:INK,ls:.32}),RECT(440,142,80,.8,'#b7935c'),T(0,160,960,64,'{couple}',{size:46,italic:true,align:'center',color:INK}),CAP(0,236,960,styleLabel(),{align:'center',color:'#8a7464'}),T(0,286,960,26,'{datelong}',{size:18,align:'center',ls:.04,color:INK}),CAP(0,318,960,'{PLACE}',{align:'center',color:'#8a7464'}),T(0,418,960,26,'Created once. Remembered forever.',{italic:true,size:16,align:'center',color:INK})]};
  const pal={bg:CREAM,els:[T(0,78,960,44,'KLEURENPALET',{size:30,align:'center',ls:.08,color:INK}),CAP(0,124,960,paletteLabel(),{align:'center',size:9,color:'#b7935c'})]};
  const n=Math.max(1,cols.length),wsz=Math.min(90,(880-(n-1)*20)/n),x0=(960-(n*wsz+(n-1)*20))/2;
  cols.forEach((c,i)=>{const x=x0+i*(wsz+20);pal.els.push(RECT(x,200,wsz,wsz,c,{radius:14,sw:.8,stroke:'#e2cfb4'}),CAP(x-20,200+wsz+12,wsz+40,c.toUpperCase(),{align:'center',color:'#8a7464',ls:.08}),CAP(x-20,200+wsz+28,wsz+40,colorName(c),{align:'center',color:INK,upper:false,ls:.02,size:8.5}));});
  pal.els.push(T(0,420,960,24,'Deze kleuren staan ook klaar in elke kleurkiezer van deze maquette.',{italic:true,size:14,align:'center',color:'#8a7464'}));
  const choices={bg:CREAM,els:[T(40,32,880,38,'Vos Choix | {couple}',{size:26,color:INK}),CAP(40,74,880,'KIES SAMEN WAT JULLIE WILLEN BEHOUDEN'),...['Stijl: '+styleLabel(),'Kleuren: '+paletteLabel(),'Moment: '+pick(MOMENTS,S.moment)[1],'Licht: '+pick(LIGHTS,S.light)[1],...els.slice(0,5)].slice(0,9).map((s,i)=>({type:'check',x:40+(i%3)*298,y:112+Math.floor(i/3)*92,w:282,h:58,items:[{t:s,done:false}],style:'card',font:'Jost',size:9.5,color:INK,accent:'#b7935c'}))]};
  const pages={board:[board],mood:[mood],single:[single],ba:[ba],book:[cover,board,...(vars.length>1?[mood]:[]),...(src?[ba]:[]),pal,choices]}[S.format]||[board];
  if(S.format!=='book'&&cols.length)pages.push(pal);
  return pages;
}

/* ================= UI ================= */
const chip=(grp,id,label,on,sub)=>`<button type="button" class="ai-chip${on?' on':''}" data-g="${grp}" data-v="${esc(id)}">${esc(label)}${sub?`<small>${esc(sub)}</small>`:''}</button>`;
const seg=(grp,list,cur)=>`<div class="bc-seg ai-seg">${list.map(([id,l])=>`<button type="button" class="${cur===id?'on':''}" data-g="${grp}" data-v="${esc(id)}">${esc(l)}</button>`).join('')}</div>`;
const sw=(c,i)=>`<span class="ai-sw" style="background:${c}"${i!=null?` data-i="${i}"`:''}></span>`;
const sec=(n,title,body,open)=>`<details class="ai-card"${open?' open':''}><summary><span class="n">${n}</span><span class="t">${title}</span></summary><div class="ai-body">${body}</div></details>`;
function render(){
  if(!root||!document.body.contains(root))return;
  const keepOpen=[...root.querySelectorAll('details.ai-card')].map(d=>d.open);
  const scroll=root.querySelector('.ai-left')?.scrollTop;
  const myPal=lsGet(LS_PAL,[]);
  const wiz=[
    sec(1,'Foto van de locatie',`<div class="ai-drop" data-a="pick">${R.source?`<img src="${R.source}" alt="Locatie">`:'<b>📷 Sleep een foto van de zaal, tuin of kerk hierheen</b><small>of klik om te kiezen. Geen foto? Dan bedenkt de AI zelf een locatie.</small>'}</div>
      ${R.source?`<div class="ai-row"><button type="button" class="bc-btn ghost sm" data-a="pick">Andere foto</button><button type="button" class="bc-btn ghost sm" data-a="nosrc">Zonder foto</button><button type="button" class="bc-btn ghost sm" data-a="srccolors">Kleuren uit foto halen</button></div>`:''}
      <input type="file" class="ai-file" accept="image/*" hidden>`,true),
    sec(2,'Soort maquette',`<div class="ai-chips grid">${FORMATS.map(f=>chip('format',f[0],f[1],S.format===f[0],f[2])).join('')}</div>`,true),
    sec(3,'Het koppel',`<label class="bc-field"><span>Namen</span><input data-k="couple" value="${esc(S.couple)}" maxlength="140" placeholder="Maya & Dorian"></label>
      <div class="ai-two"><label class="bc-field"><span>Datum</span><input type="date" data-k="date" value="${esc(S.date)}"></label><label class="bc-field"><span>Locatie</span><input data-k="place" value="${esc(S.place)}" maxlength="140" placeholder="Kasteel …"></label></div>`),
    sec(4,'Moment & ruimte',`<div class="ai-chips">${MOMENTS.map(m=>chip('moment',m[0],m[1],S.moment===m[0])).join('')}</div>`),
    sec(5,'Stijl <small>combineer er meerdere</small>',`<div class="ai-chips">${STYLES.map(s=>chip('styles',s[0],s[1],S.styles.includes(s[0]))).join('')}</div>
      <label class="bc-field"><span>Eigen stijl (vrij te beschrijven)</span><input data-k="customStyle" value="${esc(S.customStyle)}" maxlength="300" placeholder="bv. Parijse brasserie, art deco, veel fluweel"></label>`,true),
    sec(6,'Kleuren <small>kies vrij je eigen tinten</small>',`<div class="ai-pals">${PALETTES.map(p=>`<button type="button" class="ai-pal${!S.useCustom&&S.palette===p[0]?' on':''}" data-g="palette" data-v="${p[0]}"><span class="sws">${p[2].map(c=>sw(c)).join('')}</span>${esc(p[1])}</button>`).join('')}
      ${myPal.map((p,i)=>`<span class="ai-pal mine"><button type="button" data-a="loadpal" data-i="${i}"><span class="sws">${p.colors.map(c=>sw(c)).join('')}</span>${esc(p.name)}</button><button type="button" class="x" data-a="delpal" data-i="${i}" title="Verwijderen">✕</button></span>`).join('')}</div>
      <div class="ai-custom${S.useCustom?' on':''}"><div class="ai-ch"><label class="ai-tg"><span class="bc-switch"><input type="checkbox" data-k="useCustom"${S.useCustom?' checked':''}><span></span></span><b>Eigen palet gebruiken</b></label></div>
        <div class="ai-cols">${S.custom.map((c,i)=>`<div class="ai-col"><label class="ai-cp" style="background:${isHex(c)?c:'#000'}"><input type="color" data-c="${i}" value="${isHex(c)?c:'#000000'}"></label><input class="ai-hex" data-hex="${i}" value="${esc(c)}" maxlength="7" spellcheck="false"><small>${esc(colorName(c))}</small><button type="button" class="x" data-a="delcol" data-i="${i}" title="Verwijderen">✕</button></div>`).join('')}
        ${S.custom.length<8?'<button type="button" class="ai-add" data-a="addcol" title="Kleur toevoegen">+</button>':''}</div>
        <div class="ai-row"><button type="button" class="bc-btn ghost sm" data-a="frompal">Start vanaf gekozen palet</button>${R.source?'<button type="button" class="bc-btn ghost sm" data-a="srccolors">Uit de foto</button>':''}<button type="button" class="bc-btn ghost sm" data-a="savepal">Palet bewaren</button></div></div>
      <div class="ai-lbl">Hoeveel kleur</div>${seg('colorAmount',AMOUNTS,S.colorAmount)}`,true),
    sec(7,'Licht & seizoen',`<div class="ai-chips">${LIGHTS.map(l=>chip('light',l[0],l[1],S.light===l[0])).join('')}</div><div class="ai-lbl">Seizoen</div><div class="ai-chips">${SEASONS.map(l=>chip('season',l[0],l[1],S.season===l[0])).join('')}</div>`),
    sec(8,'Bloemen',`<div class="ai-chips">${FLOWERS.map(f=>chip('flowers',f[0],f[1],S.flowers.includes(f[0]))).join('')}</div>
      <label class="bc-field"><span>Andere bloemen</span><input data-k="customFlowers" value="${esc(S.customFlowers)}" maxlength="200" placeholder="bv. ranonkels, magnolia"></label><div class="ai-lbl">Hoeveelheid</div>${seg('flowerAmount',AMOUNTS,S.flowerAmount)}`),
    sec(9,'Tafels & elementen',`<div class="ai-lbl">Tafelopstelling</div><div class="ai-chips">${TABLES.map(t=>chip('tables',t[0],t[1],S.tables===t[0])).join('')}</div>
      <div class="ai-lbl">Elementen</div><div class="ai-toggles">${ELEMENTS.map(e=>`<label class="ai-tg"><span class="bc-switch"><input type="checkbox" data-el="${e[0]}"${S.elements[e[0]]?' checked':''}><span></span></span>${esc(e[1])}</label>`).join('')}</div>
      <label class="bc-field"><span>Eigen elementen</span><input data-k="customEls" value="${esc(S.customEls)}" maxlength="300" placeholder="bv. een gouden schommel, ballonnenboog"></label>`),
    sec(10,'Wensen & wat je niet wil',`<label class="bc-field"><span>Extra wensen</span><textarea data-k="extra" rows="3" maxlength="1200" placeholder="Lange tafels met witte lopers, veel kaarslicht, pampasgras aan het altaar…">${esc(S.extra)}</textarea></label>
      <div class="ai-lbl">Voorbeeldfoto’s <small>bv. een tafel, boeket of decor dat je mooi vindt: de AI gebruikt ze als inspiratie</small></div>${refsHTML()}
      <label class="bc-field"><span>Liever niet</span><input data-k="avoid" value="${esc(S.avoid)}" maxlength="400" placeholder="bv. ballonnen, felle kleuren, plastic"></label>`),
    sec(11,'AI-instellingen',`${R.source?`<div class="ai-lbl">Hoe sterk aanpassen</div>${seg('strength',STRENGTH,S.strength)}<label class="ai-tg"><span class="bc-switch"><input type="checkbox" data-k="keep"${S.keep?' checked':''}><span></span></span>Architectuur behouden (muren, ramen, vloer)</label>`:''}
      <div class="ai-lbl">Beeldverhouding</div>${seg('ratio',RATIOS,S.ratio)}<div class="ai-lbl">Kwaliteit</div>${seg('quality',QUALITY,S.quality)}
      <div class="ai-lbl">Aantal varianten${S.format==='mood'?' (moodboard maakt er altijd 4)':''}</div>${seg('count',[['1','1'],['2','2'],['3','3'],['4','4']],String(S.format==='mood'?4:S.count))}
      <label class="ai-tg"><span class="bc-switch"><input type="checkbox" data-k="manual"${S.manual?' checked':''}><span></span></span>Zelf de AI-opdracht schrijven</label>
      ${S.manual?`<label class="bc-field"><span>AI-opdracht (Engels werkt het best)</span><textarea data-k="prompt" rows="6" maxlength="3800">${esc(S.prompt||buildPrompt())}</textarea></label><button type="button" class="bc-btn ghost sm" data-a="resetprompt">Opnieuw opbouwen uit de keuzes</button>`:`<button type="button" class="ai-link" data-a="showprompt">${R.showPrompt?'Verberg':'Bekijk'} de AI-opdracht</button>${R.showPrompt?`<p class="ai-prompt">${esc(buildPrompt())}</p>`:''}`}`)
  ].join('');
  const prev=`<div class="ai-stage" data-stage>${R.source||R.result?'':'<span class="ph">Upload een foto of kies je opties en klik op “Maquette maken”.</span>'}${R.busy?'<div class="ai-load"><div class="spin"></div><span>'+esc(R.busy)+'</span></div>':''}</div>`;
  const varStrip=R.variants.length>1?`<div class="ai-vars">${R.variants.map((v,i)=>`<button type="button" class="${v===R.result?'on':''}" data-a="var" data-i="${i}"><img src="${v}" alt="Variant ${i+1}"></button>`).join('')}</div>`:'';
  const hist=R.history.length?`<section class="ai-card flat"><div class="ai-h">Eerder gemaakt</div><div class="ai-vars hist">${R.history.map((v,i)=>`<button type="button" data-a="hist" data-i="${i}"><img src="${v}" alt=""></button>`).join('')}</div></section>`:'';
  root.innerHTML=`<div class="ai-grid"><div class="ai-left">${wiz}<button type="button" class="bc-btn ai-go" data-a="go"${R.busy?' disabled':''}>✨ Maquette maken</button></div>
  <div class="ai-right">${isDemo()?'<p class="ai-demo">Demomodus: het “na”-beeld is een nagebootst voorbeeld. Zodra de AI-functie op de server staat, maakt dit echte beelden.</p>':''}
  <section class="ai-card flat"><div class="ai-h">Voor / na</div>${prev}${varStrip}
  <div class="ai-refine"><input class="ai-ref" placeholder="Bijsturen: “maak de bloemen roze”, “voeg een lichtboog toe”…" maxlength="600"${R.result?'':' disabled'}><button type="button" class="bc-btn sm" data-a="refine"${R.result&&!R.busy?'':' disabled'}>Aanpassen</button></div>
  ${refsHTML()}
  <div class="ai-quick">${QUICK.map(q=>`<button type="button" data-q="${esc(q)}"${R.result&&!R.busy?'':' disabled'}>${esc(q)}</button>`).join('')}</div>
  <div class="ai-acts"><button type="button" class="bc-btn ghost sm" data-a="again"${R.result&&!R.busy?'':' disabled'}>↻ Nieuwe variant</button><button type="button" class="bc-btn ghost sm" data-a="usesrc"${R.result&&!R.busy?'':' disabled'}>Verder vanaf dit beeld</button><button type="button" class="bc-btn ghost sm" data-a="dl"${R.result?'':' disabled'}>⬇ Beeld</button>
  <button type="button" class="bc-btn sm" data-a="open"${R.result&&!R.busy?'':' disabled'}>🎨 Bewerk in atelier</button></div>
  <p class="small muted">In het atelier kan je het ontwerp verder knippen, plakken, inkleuren, gommen, blenden, schaduwen geven, verplaatsen en draaien, en met ✨ AI-gebied één stuk laten aanpassen.</p></section>${hist}
  <p class="ai-tagline">Created once. Remembered forever.</p></div></div>`;
  root.querySelectorAll('details.ai-card').forEach((d,i)=>{if(keepOpen[i]!=null)d.open=keepOpen[i];});
  if(scroll)root.querySelector('.ai-left').scrollTop=scroll;
  drawPreview();
}
function drawPreview(){
  const st=root.querySelector('[data-stage]');if(!st)return;
  const load=st.querySelector('.ai-load');
  const before=R.source||null,after=R.result;
  if(!before&&!after)return;
  const add=(src,cls)=>{const i=document.createElement('img');i.src=src;if(cls)i.className=cls;st.insertBefore(i,load);return i;};
  if(before&&after){
    add(before);const wrap=document.createElement('div');wrap.className='aft';const a=document.createElement('img');a.src=after;wrap.appendChild(a);st.insertBefore(wrap,load);
    const h=document.createElement('div');h.className='hdl';st.insertBefore(h,load);
    st.insertAdjacentHTML('beforeend','<span class="tag l">Voor</span><span class="tag r">Na</span>');
    const set=p=>{wrap.style.clipPath=`inset(0 0 0 ${p}%)`;h.style.left=`calc(${p}% - 1.5px)`;};set(50);
    h.onpointerdown=e=>{h.setPointerCapture(e.pointerId);h.onpointermove=ev=>{const r=st.getBoundingClientRect();set(clamp((ev.clientX-r.left)/r.width*100,0,100));};h.onpointerup=()=>{h.onpointermove=null;};};
  }else add(after||before);
}

/* ================= actions ================= */
async function setSource(f){
  try{const r=await fileToData(f);R.source=r.src;R.srcW=r.w;R.srcH=r.h;R.result=null;R.variants=[];render();}
  catch(e){toast(e.message);}
}
async function run(label,fn){
  if(R.busy)return;R.busy=label;render();
  try{await fn();}catch(e){console.warn('AI',e);toast('Er ging iets mis: '+String(e.message||e).slice(0,160));}
  R.busy=false;render();
}
function keepHistory(list){R.history=[...list,...R.history.filter(x=>!list.includes(x))].slice(0,12);}
function go(extra){
  return run(S.format==='mood'?'4 varianten worden ontworpen…':'De bruiloft wordt ontworpen…',async()=>{
    const prompt=finalPrompt()+(extra||''),n=S.format==='mood'?4:clamp(+S.count||1,1,4);
    const r=await generate({prompt,image:R.source,size:studioSize(),forceRatio:S.ratio!=='photo',n});
    R.variants=r.images;R.result=r.images[0];keepHistory(r.images);
    toast(r.demo?'Voorbeeld klaar (demo)':'Maquette klaar: open hem in het atelier om verder te werken');
  });
}
function refine(text){
  text=String(text||'').trim();if(!text||!R.result)return;
  return run('Wordt aangepast…',async()=>{
    const d=await dims(R.result);
    const r=await generate({prompt:`Edit this wedding visualization: ${text}. Keep everything else the same. Photorealistic.`,image:R.result,size:sizeFor(d.w,d.h),n:1,fidelity:'high'});
    const i=R.variants.indexOf(R.result);R.result=r.images[0];if(i>=0)R.variants[i]=R.result;else R.variants=[R.result];keepHistory([R.result]);
  });
}
async function openInAtelier(){
  if(!host.create){toast('Atelier niet beschikbaar');return;}
  await run('Maquette wordt klaargezet…',async()=>{
    const pages=await buildPages();
    const title=(S.couple?`${pick(FORMATS,S.format)[1]} – ${S.couple}`:`AI ${pick(FORMATS,S.format)[1].toLowerCase()}`).slice(0,140);
    await host.create({title,couple:S.couple,date:S.date,place:S.place,pages,palette:paletteColors()});
  });
}
function onClick(ev){
  if(refsEvent(ev))return;
  const b=ev.target.closest('button,[data-a]');if(!b||!root.contains(b))return;
  if(b.dataset.g){
    const g=b.dataset.g,v=b.dataset.v;
    if(g==='styles'||g==='flowers'){const a=S[g],i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);}
    else if(g==='palette'){S.palette=v;S.useCustom=false;}
    else if(g==='count')S.count=+v;
    else S[g]=v;
    persist();render();return;
  }
  if(b.dataset.q){refine(b.dataset.q);return;}
  const a=b.dataset.a;if(!a)return;
  const i=+b.dataset.i;
  ({
    pick:()=>root.querySelector('.ai-file').click(),
    nosrc:()=>{R.source=null;R.srcW=R.srcH=0;render();},
    srccolors:async()=>{if(!R.source)return;S.custom=await extractColors(R.source,5);S.useCustom=true;persist();render();toast('Kleuren uit de foto gehaald');},
    addcol:()=>{const last=S.custom[S.custom.length-1]||'#e6c48f';S.custom.push(last);S.useCustom=true;persist();render();},
    delcol:()=>{S.custom.splice(i,1);persist();render();},
    frompal:()=>{S.custom=[...pick(PALETTES,S.palette)[2]];S.useCustom=true;persist();render();},
    savepal:()=>{const name=(prompt('Naam van dit palet','Mijn palet')||'').trim().slice(0,40);if(!name)return;const l=lsGet(LS_PAL,[]);l.unshift({name,colors:S.custom.filter(isHex)});lsSet(LS_PAL,l.slice(0,12));render();toast('Palet bewaard');},
    loadpal:()=>{const p=lsGet(LS_PAL,[])[i];if(p){S.custom=[...p.colors];S.useCustom=true;persist();render();}},
    delpal:()=>{const l=lsGet(LS_PAL,[]);l.splice(i,1);lsSet(LS_PAL,l);render();},
    showprompt:()=>{R.showPrompt=!R.showPrompt;render();},
    resetprompt:()=>{S.prompt=buildPrompt();persist();render();},
    go:()=>go(),
    again:()=>go(' Create a different variation with a new arrangement.'),
    refine:()=>refine(root.querySelector('.ai-ref').value),
    var:()=>{R.result=R.variants[i];render();},
    hist:()=>{R.result=R.history[i];if(!R.variants.includes(R.result))R.variants=[R.result];render();},
    usesrc:async()=>{const d=await dims(R.result);R.source=R.result;R.srcW=d.w;R.srcH=d.h;R.variants=[R.result];render();toast('Dit beeld is nu de basis voor het volgende ontwerp');},
    dl:()=>download(R.result,'belles-ai-'+Date.now()+'.jpg'),
    open:openInAtelier
  }[a]||(()=>{}))();
}
function onInput(ev){
  const t=ev.target;
  if(t.dataset.k){const k=t.dataset.k;S[k]=t.type==='checkbox'?t.checked:t.value;persist();
    if(t.type==='checkbox'){if(k==='manual'&&t.checked&&!S.prompt)S.prompt=buildPrompt();render();}
    else if(R.showPrompt){const p=root.querySelector('.ai-prompt');if(p)p.textContent=buildPrompt();}
    return;}
  if(t.dataset.el){S.elements[t.dataset.el]=t.checked;persist();if(R.showPrompt)render();return;}
  if(t.dataset.c!=null){const i=+t.dataset.c;S.custom[i]=t.value;S.useCustom=true;persist();const col=t.closest('.ai-col');col.querySelector('.ai-cp').style.background=t.value;col.querySelector('.ai-hex').value=t.value;col.querySelector('small').textContent=colorName(t.value);
    if(ev.type==='change')render();return;}
  if(t.dataset.hex!=null){let v=t.value.trim();if(v&&v[0]!=='#')v='#'+v;if(!isHex(v))return;const i=+t.dataset.hex;S.custom[i]=v.toLowerCase();S.useCustom=true;persist();const col=t.closest('.ai-col');col.querySelector('.ai-cp').style.background=v;col.querySelector('input[type=color]').value=v.toLowerCase();col.querySelector('small').textContent=colorName(v);return;}
}
function studio(el,h){
  host=Object.assign(host,h||{});root=el;el.classList.add('ai-studio');
  if(!el.dataset.bound){el.dataset.bound='1';
    el.addEventListener('click',onClick);el.addEventListener('input',onInput);el.addEventListener('change',ev=>{if(refsEvent(ev))return;if(ev.target.classList.contains('ai-file')){const f=ev.target.files[0];ev.target.value='';if(f)setSource(f);return;}if(ev.target.type==='color'||ev.target.type==='checkbox'&&ev.target.dataset.el)onInput(ev);});
    el.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.classList.contains('ai-ref')){ev.preventDefault();refine(ev.target.value);}});
    el.addEventListener('dragover',ev=>{if(ev.target.closest('.ai-drop')){ev.preventDefault();ev.target.closest('.ai-drop').classList.add('drag');}});
    el.addEventListener('dragleave',ev=>{const d=ev.target.closest('.ai-drop');if(d)d.classList.remove('drag');});
    el.addEventListener('drop',ev=>{const d=ev.target.closest('.ai-drop');if(!d)return;ev.preventDefault();const f=[...(ev.dataTransfer?.files||[])].find(x=>/^image\//.test(x.type));if(f)setSource(f);});
  }
  render();
}
window.BCAI={studio,generate,isDemo:()=>isDemo(),setHost:h=>{host=Object.assign(host,h||{});},quick:QUICK,palette:()=>paletteColors(),styleHint:()=>{const st=S.styles.map(id=>pick(STYLES,id)[2]);if(S.customStyle.trim())st.push(S.customStyle.trim());return st.join('; ');},sizeFor,colorName,refsHTML,refsEvent,_buildPrompt:buildPrompt};
})();
