// A tour filters the same camera objects as the world rotation. A small
// country gets the same number of turns as a big one, with its own shuffle.
export function createTourDeck({cams, planner, eligible, random = Math.random}) {
  const aliases = new Map([['Czech Republic','Czechia'], ['Curacao','Curaçao']]);
  const country = c => aliases.get(c.country) || c.country;
  const countries = new Map();
  for (const c of cams) {
    const name = country(c);
    if (!name) continue;
    if (!countries.has(name)) countries.set(name, []);
    countries.get(name).push(c);
  }
  const tagged = tag => cams.filter(c => c.tags?.includes(tag));
  const themes = [
    ['beach','Beaches','beaches'], ['wildlife','Wildlife','wildlife'],
    ['night lights','Night lights','city'], ['mountain','Mountains','peaks'],
    ['quality-5','Best views','lake'],
  ].map(([tag,title,cover]) => ({tag,title,cover,cams:tagged(tag)}));
  const solar = (date, golden) => planner.plan(date, golden, eligible);
  let active = null, cursor = 0;
  const bags = new Map();
  function configure(spec) {
    let groups, label;
    if (spec.kind === 'countries') {
      const names = [...new Set(spec.names)].filter(name => countries.has(name));
      if (!names.length) return false;
      groups = names.map(name => countries.get(name));
      label = names.length > 2 ? names.length + ' countries' : names.join(' + ');
      spec = {kind:'countries',names};
    } else if (spec.kind === 'theme') {
      const theme = themes.find(t => t.tag === spec.tag);
      if (!theme?.cams.length) return false;
      groups = [theme.cams];
      label = theme.title;
    } else if (spec.kind === 'sunset') {
      label = spec.golden ? 'Sunset + golden hour' : 'Sunsets only';
    } else return false;
    cursor = 0;
    bags.clear();
    active = {...spec,label,groups};
    return true;
  }
  function available(c, date) {
    if (!active) return false;
    return active.groups ? active.groups.some(group => group.includes(c)) && eligible(c,date)
      : solar(date,active.golden).now.some(slot => slot.cam === c);
  }
  function draw(date, last) {
    if (!active) return null;
    const {groups, golden} = active;
    if (!groups) {
      const {now} = solar(date,golden);
      return (now.find(slot => slot.cam !== last) || now[0])?.cam || null;
    }
    for (let i = 0; i < groups.length; i++) {
      const group = groups[cursor];
      cursor = (cursor+1) % groups.length;
      let bag = (bags.get(group) || []).filter(c => eligible(c,date));
      if (!bag.length) {
        bag = group.filter(c => eligible(c,date));
        for (let j=bag.length-1; j>0; j--) {
          const k = Math.floor(random() * (j+1));
          [bag[k],bag[j]] = [bag[j],bag[k]];
        }
        if (bag.length > 1 && bag[0] === last) [bag[0],bag[1]] = [bag[1],bag[0]];
      }
      bags.set(group,bag);
      if (bag.length) return bag.shift();
    }
    return null;
  }
  return {themes, countries, solar, configure, draw, available,
    get active() {return active;}, clear() {active=null; bags.clear();}};
}
