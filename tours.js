// Tour artwork is illustrative. The viewer opens only the chosen camera.
// Unsplash license (https://unsplash.com/license), bundled for offline menus.
// Source IDs at images.unsplash.com, in the same order as the artwork below:
// photo-1500534623283-312aade485b7
// photo-1468413253725-0d5181091126
// photo-1516426122078-c23e76319801
// photo-1540959733332-eab4deabeeaf
// photo-1464822759023-fed622ff2c3b
// photo-1476514525535-07fb3b4ae5f1
// photo-1516483638261-f4dbaf036963
// photo-1493976040374-85c8e12f0c0e
// photo-1555993539-1732b0258235
// photo-1555881400-74d7acaacd8b
// photo-1500530855697-b586d89ba3ee
const art = {
  sunset: './assets/tours/sunset.webp',
  beaches: './assets/tours/beaches.webp',
  wildlife: './assets/tours/wildlife.webp',
  city: './assets/tours/city.webp',
  peaks: './assets/tours/peaks.webp',
  lake: './assets/tours/lake.webp',
  italy: './assets/tours/italy.webp',
  japan: './assets/tours/japan.webp',
  greece: './assets/tours/greece.webp',
  portugal: './assets/tours/portugal.webp',
  usa: './assets/tours/usa.webp',
};
const highlights = new Map([['Italy','italy'],['Japan','japan'],['Canada','peaks'],
  ['Greece','greece'],['Portugal','portugal'],['United States','usa']]);
const icons = {
  play:'<path fill="currentColor" d="M7 4L20 12L7 20Z"/>',
  close:'<path d="M6 6l12 12M6 18L18 6"/>', plus:'<path d="M4 12h16M12 4v16"/>',
  check:'<path d="M4 12l5 5L20 6"/>', search:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>',
  save:'<path d="M6 3h12v18l-6-4-6 4Z"/>',
};
const svg = icon => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+icons[icon]+'</svg>';
const css = `
#rt-tours{--gold:#ffd277;--edge:#ffffff30;--dim:#b8cbdf;width:100%;max-width:none;height:100%;max-height:none;
  position:fixed;inset:0;margin:0;padding:0 max(3.6vw,env(safe-area-inset-left),env(safe-area-inset-right)) env(safe-area-inset-bottom);
  border:none;color:#fff;background:radial-gradient(ellipse at 20% -35%,#20374a,#0c1726 45%,#070e18 90%);
  font:500 clamp(15px,1.45vw,23px)/1.25 system-ui,sans-serif;box-sizing:border-box;overflow:hidden}
#rt-tours[open]{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto}
#rt-tours *{box-sizing:border-box}
#rt-tours button,#rt-tour-status{font:inherit;color:inherit;cursor:pointer;border-radius:32px;padding:.6em 1em;
  border:1px solid var(--edge);display:flex;align-items:center;justify-content:center;gap:.45em;min-height:44px;
  background:#07111d66;white-space:nowrap;font-weight:600;touch-action:manipulation}
#rt-tours svg{width:1.1em;height:1.1em;flex:none}
#rt-tours :focus-visible,#rt-tour-status:focus-visible{outline:3px solid var(--gold,#ffd277);outline-offset:-4px}
#rt-tours button:active{filter:brightness(1.25)}
#rt-tours :disabled{opacity:.5;cursor:default}
#rt-tours header,#rt-tours nav,#rt-tours footer,#rt-tours .line,#rt-tours .actions{
  display:flex;align-items:center;gap:.55em}
#rt-tours header{height:clamp(58px,13vh,132px);border-bottom:1px solid #ffffff20}
#rt-tours header img{width:16vw;max-width:250px}
#rt-tours nav{margin:auto;gap:.2em}
#rt-tours nav button{color:var(--dim);background:none;border-color:transparent}
#rt-tours nav [aria-pressed=true]{background:#ffffff1a;color:white}
#rt-tours .icon{padding:.62em;min-width:44px}
#rt-tours .line{height:clamp(56px,12vh,115px);justify-content:space-between}
#rt-tours h1{margin:0;font-size:clamp(21px,2.65vw,46px);font-weight:620;letter-spacing:-.035em}
#rt-tours main{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#9bb7da66 transparent}
#rt-tours .grid{display:grid;height:100%;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(115px,1fr));gap:clamp(9px,1.25vw,24px)}
#rt-tours .tile,#rt-tours .hero{position:relative;display:flex;flex-direction:column;align-items:flex-start;
  justify-content:flex-end;border-radius:clamp(13px,1.45vw,24px);background-position:center;background-size:cover;
  padding:1em 1.15em;white-space:normal;text-align:left;box-shadow:inset 0 0 0 1px #ffffff24;
  border:none;gap:.2em;text-shadow:0 2px 8px #020815ae}
#rt-tours .tile{background-image:linear-gradient(#04071508 12%,#03102005 30%,#020611f0),var(--pic)}
#rt-tours .tile strong{font-size:1.46em;letter-spacing:-.02em;line-height:1.12}
#rt-tours small{font:500 .9em/1.3 system-ui,sans-serif;color:#e2ebf5}
#rt-tours .corner{position:absolute;right:.8em;top:.75em;width:2em;height:2em;border-radius:50%;display:grid;place-items:center;
  background:#020914a1;border:1px solid #ffffff6b}
#rt-tours .tile[aria-pressed=true]{box-shadow:inset 0 0 0 4px var(--gold)}
#rt-tours .tile[aria-pressed=true] .corner,#rt-tours button.gold,#rt-tours .actions [aria-pressed=true]{
  background:var(--gold);color:#112033;border-color:transparent}
#rt-tours footer{min-height:clamp(66px,14vh,130px);color:var(--dim)}
#rt-tours footer button{color:white}
#rt-tours .summary{margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rt-tours .summary strong{color:white}
#rt-tours .hero{min-height:100%;padding:2em;gap:.7em;background-image:linear-gradient(90deg,#060e1ce6,#060a1661 60%,#09122600),
  linear-gradient(0deg,#070b14ba,transparent 70%),var(--pic)}
#rt-tours .hero h2{font-size:2.25em;line-height:1.09;letter-spacing:-.035em;margin:0;max-width:26em}
#rt-tours .hero .actions{flex-wrap:wrap;margin-top:.7em}
#rt-tours .eyebrow{font-size:.83em;letter-spacing:.13em;color:#ffdc95;text-transform:uppercase;font-weight:700}
#rt-tours .list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(17em,100%),1fr));gap:.6em}
#rt-tours .list button{border-radius:15px;justify-content:space-between;text-align:left;white-space:normal}
#rt-tours .list button[aria-pressed=true]{color:var(--gold);border-color:var(--gold)}
#rt-tours .list button small{white-space:nowrap}
#rt-tours .saved{display:flex;gap:.3em}
#rt-tours .saved button:first-child{flex:1}
#rt-tour-status{position:fixed;right:3vw;top:4vh;z-index:8;background:#06101edb;color:white;
  font:600 clamp(14px,1.2vw,20px) system-ui,sans-serif;border:1px solid #ffffff45;max-width:94vw;white-space:normal}
body:has(#pinned.on) #rt-tour-status:not(.waiting){top:calc(4vh + 36px)}
#rt-tour-status.waiting{top:auto;bottom:12vh;left:50%;right:auto;transform:translateX(-50%);padding:1em 1.6em;
  text-align:center;font-size:clamp(16px,1.5vw,26px);color:#ffdc95;border-radius:22px;width:max-content}
#rt-tour-status[hidden],body.mapmode #rt-tour-status{display:none}
@media(max-width:850px){
  #rt-tours header img{display:none}
  #rt-tours nav{margin-left:0}
  #rt-tours .tile{padding:.85em}
  #rt-tours .tile strong{font-size:1.22em}
  #rt-tours .hero{padding:1.1em}
}
@media(max-width:640px){
  #rt-tours{padding-inline:12px}
  #rt-tours button{padding:.55em .7em}
  #rt-tours .grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(3,minmax(132px,1fr))}
  #rt-tours header,#rt-tours nav{gap:0}
  #rt-tours nav button{padding:.48em}
  #rt-tours .words{display:none}
  #rt-tours .tile{padding:.75em}
  #rt-tours .tile small{font-size:.8em}
  #rt-tours .hero h2{font-size:1.7em}
  #rt-tours footer{flex-wrap:wrap;padding:10px 0;min-height:0}
  #rt-tours .summary{width:100%;font-size:.95em}
  #rt-tours .line button{font-size:.88em}
}
@media(max-height:470px){
  #rt-tours header{height:48px}
  #rt-tours .line{height:48px}
  #rt-tours footer{min-height:54px}
  #rt-tours .hero h2{font-size:1.6em}
}
`;
function node(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function button(title, run, icon, cls) {
  const b = node('button', title, cls);
  if (icon) b.insertAdjacentHTML('afterbegin',svg(icon));
  b.onclick = run;
  return b;
}
const picture = (el, id) => el.style.setProperty('--pic','url("'+art[id]+'")');
const count = n => n+' camera'+(n===1?'':'s');
const pressed = (b,on) => b.setAttribute('aria-pressed',String(on));
function until(t) {
  const m = Math.max(1, Math.ceil(t/60000));
  return m < 60 ? m+' min' : Math.floor(m/60)+' hr '+(m%60)+' min';
}
function localTime(slot) {
  try {
    return new Date(slot.at).toLocaleTimeString([],{
      timeZone:slot.cam.timezone, hour:'numeric', minute:'2-digit'});
  } catch { return new Date(slot.at).toISOString().slice(11,16)+' UTC'; }
}

export function createTours({deck, now, play, reset, search, browse, total, current}) {
  const key = 'roundtrip.countryTours';
  let saved = [], tab, picked, golden, idle, solarTimer, showAll;
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(stored)) saved = stored.filter(Array.isArray).map(
      list=>[...new Set(list.filter(name=>deck.countries.has(name)))]).filter(a=>a.length);
  } catch {}
  const dialog = node('dialog'), status = node('button');
  dialog.id='rt-tours';
  dialog.setAttribute('aria-label','Explore Roundtrip');
  dialog.innerHTML = `
    <header><img alt="Roundtrip" src="./assets/brand/handle-flight-white-horizontal.png">
      <nav aria-label="Browse"></nav>
      <button class="type" aria-label="Type to search">${svg('search')}<span class="words">Type to search</span></button>
      <button class="close icon" aria-label="Close">${svg('close')}</button></header>
    <div class="line"><h1></h1></div><main></main><footer></footer>`;
  status.id='rt-tour-status';
  status.hidden = true;
  status.onclick = () => open();
  document.head.append(node('style',css));
  document.body.append(dialog,status);
  const find = s => dialog.querySelector(s);
  const main = find('main'), footer = find('footer'), line = find('.line');
  const tabs = new Map();
  for (const name of ['Tours','Countries','Saved']) {
    const b = button(name,()=>{showAll=false;render(name);});
    tabs.set(name,b);
    find('nav').append(b);
  }
  find('.close').onclick = close;
  find('.type').onclick = () => {close();search();};
  function nudge() {
    clearTimeout(idle);
    idle = setTimeout(close,120000);
  }
  for (const e of ['pointerdown','keydown','scroll']) dialog.addEventListener(e,nudge,true);
  dialog.onclose = () => {clearTimeout(idle); clearInterval(solarTimer);};
  function close() {dialog.close();}
  function open() {
    if (dialog.open) return;
    picked = new Set(deck.active?.names || []);
    golden = !!deck.active?.golden;
    showAll = false;
    render('Tours');
    dialog.showModal();
    nudge();
  }
  function start(spec) { close(); play(spec); }
  function tile(title, sub, cover, run, icon='play') {
    const b = button('',run,null,'tile');
    picture(b,cover);
    const corner = node('span','','corner');
    corner.innerHTML = svg(icon);
    b.append(corner,node('strong',title),node('small',sub));
    return b;
  }
  function summary(text) {footer.append(node('div',text,'summary'));}
  function home() {
    const grid = node('div','','grid');
    main.append(grid);
    grid.append(tile('Chase the sunset','Follow dusk around the world','sunset',()=>render('Sunset')));
    for (const {title,cover,cams,tag} of deck.themes) {
      grid.append(tile(title,count(cams.length),cover,()=>start({kind:'theme',tag})));
    }
    const label = current();
    summary(label ? 'Playing · '+label : 'World tour  ·  '+count(total));
    if (label) footer.append(button('All cameras',()=>{close();reset();},null,'gold'));
    footer.append(button('All categories',()=>{close();browse();}));
  }
  function toggleCountry(name,b) {
    if (picked.has(name)) picked.delete(name); else picked.add(name);
    pressed(b,picked.has(name));
    const corner = b.querySelector('.corner');
    if (corner) corner.innerHTML = svg(picked.has(name)?'check':'plus');
    countryFooter();
  }
  function countries() {
    line.append(button(showAll?'Featured':'All countries',()=>{showAll=!showAll;render(tab);}));
    const grid = node('div','',showAll?'list':'grid');
    main.append(grid);
    const names = showAll ? [...deck.countries.keys()].sort((a,b)=>a.localeCompare(b)) : highlights.keys();
    for (const name of names) {
      if (!deck.countries.has(name)) continue;
      const sub = count(deck.countries.get(name).length);
      const run = () => toggleCountry(name,b);
      const b = showAll ? button(name,run) : tile(name,sub,highlights.get(name),run,picked.has(name)?'check':'plus');
      if (showAll) b.append(node('small',sub));
      pressed(b,picked.has(name));
      grid.append(b);
    }
    countryFooter();
  }
  function save(items) {
    try {localStorage.setItem(key,JSON.stringify(items));saved=items;return true;}
    catch {footer.replaceChildren();summary('Storage unavailable. You can still play this tour.');
      if (picked.size) footer.append(playCountries([...picked]));return false;}
  }
  function playCountries(names) {
    return button('Play tour',()=>start({kind:'countries',names}),'play','gold');
  }
  function countryFooter() {
    footer.replaceChildren();
    const names = [...picked];
    if (!names.length) {summary(deck.countries.size+' countries and territories  ·  Each selection gets a turn');return;}
    const n = names.reduce((sum,name)=>sum+deck.countries.get(name).length,0);
    const title = names.length>2 ? names.length+' countries' : names.join(' + ');
    summary(title+'  ·  '+count(n));
    const exists = saved.some(list=>list.length===names.length && list.every(name=>picked.has(name)));
    const add = button(exists?'Saved':'Save tour',()=>{if(save([...saved,names]))countryFooter();},exists?'check':'save');
    add.disabled = exists;
    footer.append(button('Clear',()=>{picked.clear();render(tab);}),add,playCountries(names));
  }
  function library() {
    if (!saved.length) {
      const hero = node('div','','hero');
      picture(hero,'lake');
      hero.append(node('h2','Your favorite routes'),node('div','Choose countries and tap Save tour to keep a mix on this device.'),
        button('Choose countries',()=>render('Countries'),null,'gold'));
      main.append(hero);
    } else {
      const list = node('div','','list');
      saved.forEach((names,i)=>{
        const row = node('div','','saved');
        const remove = button('',()=>{if(save(saved.filter((_,j)=>i!==j)))render(tab);},'close','icon');
        remove.setAttribute('aria-label','Remove '+names.join(' + '));
        row.append(button(names.join(' + '),()=>start({kind:'countries',names}),'play'), remove);
        list.append(row);
      });
      main.append(list);
    }
    summary('Saved on this device');
  }
  function sunsets() {
    const hero = node('div','','hero'), eyebrow = node('div','','eyebrow'), title = node('h2'), sub = node('div');
    picture(hero,'sunset');
    const actions = node('div','','actions');
    for (const [value,label] of [[false,'Sunsets only'],[true,'Include golden hour']]) {
      const b = button(label,()=>{golden=value;render(tab);},golden===value?'check':null);
      pressed(b,golden===value);
      actions.append(b);
    }
    hero.append(eyebrow,title,sub,actions);
    main.append(hero);
    summary('Between sunsets, the globe shows a countdown.');
    footer.append(button('Start sunset tour',()=>start({kind:'sunset',golden}),'play','gold'));
    function update() {
      const date = now(), plan = deck.solar(date,golden), slot = plan.now[0] || plan.next;
      eyebrow.textContent = plan.now.length ? 'In the window now' : 'Next sunset';
      title.textContent = slot?.cam.name || 'Looking for the next view';
      sub.textContent = slot ? [slot.cam.country,'Around '+localTime(slot)+' local time',
        plan.now.length ? 'Weather permitting' : 'Starts in '+until(slot.startsAt-date)].join('  ·  ') :
        'No eligible views in the next 24 hours. Try a wider window.';
    }
    update();
    solarTimer = setInterval(update,15000);
  }
  function render(name) {
    tab = name;
    clearInterval(solarTimer);
    for (const [label,b] of tabs) pressed(b,label===(name==='Sunset'?'Tours':name));
    line.replaceChildren(node('h1',({Tours:'Choose a tour',Countries:'Pick one or more countries',
      Saved:'Saved tours',Sunset:'Chase the sunset'})[name]));
    main.replaceChildren();
    main.scrollTop = 0;
    footer.replaceChildren();
    ({Tours:home,Countries:countries,Saved:library,Sunset:sunsets})[name]();
  }
  function sync(waiting=false) {
    const a = deck.active;
    status.hidden = !a;
    if (!a) return;
    let text = a.label+'  ·  Tours';
    if (waiting && a.kind==='sunset') {
      const date=now(), next=deck.solar(date,a.golden).next;
      text = next ? 'Next sunset window in '+until(next.startsAt-date)+'  ·  '+next.cam.name : 'Watching for the next sunset';
    } else if (waiting) text = a.label+'  ·  Waiting for an available camera';
    status.classList.toggle('waiting',waiting);
    if (text !== status.textContent) status.textContent=text;
  }
  return {open,close,sync,isOpen:()=>dialog.open};
}
