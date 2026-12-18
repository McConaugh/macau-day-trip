'use strict';
// Run node tools/export-data.cjs 2 from the submission folder.
// Translate display names only. All numeric fields come from the unchanged planner.
const fs = require('node:fs');
const path = require('node:path');
const {points, places, options} = require('../src/planner.js');
const people = Number(process.argv[2] ?? 2);
if (!Number.isInteger(people) || people < 1 || people > 50)
  throw new RangeError('Group size must be an integer from 1 to 50.');
const dest = path.join(__dirname, '..', 'data');
fs.mkdirSync(dest, {recursive:true});
function save(name, rows) {
  const value = item => '"' + String(item).replaceAll('"','""') + '"';
  const data = rows.map(row => row.map(value).join(',')).join('\r\n');
  fs.writeFileSync(path.join(dest, name), '\uFEFF' + data + '\r\n');
  console.log(name + ' contains ' + (rows.length-1) + ' data rows.');
}
const time = x => [Math.floor(x/60), x%60].map(n=>String(n).padStart(2,'0')).join(':');
const yesNo = x => x ? 'Yes' : 'No';
const tags = ['Culture', 'Shopping', 'Daily Life', 'Entertainment'];
const groups = ['Macau Peninsula', 'Taipa', 'Cotai (reclaimed land)', 'Coloane'];
const ports = ['Peninsula Port', 'Hengqin Port'];
const modes = ['Walking', 'Bus', 'Light rail', 'Taxi', 'Free shuttle'];
const code = p => p.id < places.length ? p.code : ports[p.id - places.length];
const titles = [
  'Historic Ruins', 'Old Town Shopping Street', 'Portuguese Quarter', 'Observation Tower',
  'Waterfront Exhibition Hall', 'Morning Market Teahouse', 'Art Museum', 'Creative Shopping District',
  'Theater', 'Food Street', 'Seafront Park', 'Night View Plaza', 'Garden Village', 'Market District',
  'Historic House Museum', 'Shopping Mall', 'Theme Park', 'Waterfront Dining Area',
  'Fishing Village Old Street', 'Beach Park'
];
const attractions = [['ID','District','Simulated attraction','Tags','Opens','Closes','Visit (min)',
  'Meal stop allowed','Light rail access','Shuttle connection','Map X','Map Y']];
for (const p of places) {
  attractions.push([p.code,groups[p.zone],titles[p.id],p.tags.map(t=>tags[t]).join(', '),
    time(p.open),time(p.close),p.dur,yesNo(p.tags.includes(2)),yesNo(p.rail),
    p.shuttle < 0 ? 'None' : code(points[p.shuttle]),p.x,p.y]);
}
save('attractions.csv',attractions);
const legs = [['From','To','Travelers','Mode','Group fare (MOP)','Total time (min)',
  'Walking included (min)','Bus transfers']];
for (const a of points) for (const b of points) if (a.id !== b.id) {
  for (const r of options(a.id,b.id,people))
    legs.push([code(a),code(b),people,modes[r.mode],r.cost,r.min,r.walk,Number(!!r.transfer)]);
}
save('transport-'+people+'p.csv',legs);
