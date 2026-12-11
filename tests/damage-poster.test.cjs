const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = p => fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const html = read("index.html");
const {rankRows} = require("../assets/damage-poster.js");
const data = JSON.parse(read("data/skill-damage.json"));
assert.equal(data.schemaVersion,2);
assert(data.rows.length > 10);
assert.equal(new Set(data.rows.map(r=>r.id)).size,data.rows.length);
const elements = ["光","暗","火","木","水"], types = ["力量型","敏捷型","智慧型"];
for (const row of data.rows) {
  assert(elements.includes(row.element) && types.includes(row.type));
  assert(["super8","star9"].includes(row.starKey));
  const expected = row.attack * (row.directPercent + row.dots.reduce((a,x)=>a+x.percent*x.seconds,0))/100;
  assert(Math.abs(row.damage-expected)<=0.5+1e-6, "Formula: "+row.name);
}
const filters={elements,types,star:"all",includeNft:true};
assert.equal(rankRows(data.rows,filters).length,10);
assert.deepEqual(rankRows(data.rows,{...filters,elements:[]}),[]);
assert.deepEqual(rankRows(data.rows,{...filters,types:[]}),[]);
for (const es of [elements,["火","水"],["光","暗"],["木"]]) {
  for (const ts of [types,["力量型","智慧型"],["敏捷型"]]) {
    for (const star of ["all","super8","star9"]) {
      for(const includeNft of [true,false]){
        const expected=data.rows.filter(r=>es.includes(r.element)&&ts.includes(r.type)&&
          (star==="all"||r.starKey===star)&&(includeNft||!r.name.includes("[T]"))).slice(0,10);
        const actual=rankRows(data.rows,{elements:es,types:ts,star,includeNft});
        assert.deepEqual(actual,expected);
        assert(actual.every((r,i)=>!i||actual[i-1].damage>=r.damage));
      }
    }
  }
}
assert(!html.includes('id="damageCanvas"')&&!html.includes('id="damageDownloadBtn"'));
assert(html.includes('id="posterCanvas"')&&html.includes('id="usageView"'));
assert(html.includes('name="damageElement"')&&html.includes('name="damageType"'));
console.log("Skill damage list check passed:",data.rows.length,"eligible Rangers");
