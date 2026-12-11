const {chromium} = require("playwright-core");
const assert = require("node:assert/strict");
const {rankRows} = require("../assets/damage-poster.js");
const data = require("../data/skill-damage.json");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,
    headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try {
    await page.goto("http://127.0.0.1:8765/#skill-damage",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.querySelectorAll("#damageList li").length===10);
    assert(await page.locator("#damageView").isVisible());
    assert(!await page.locator("#posterView").isVisible());
    assert.equal(await page.locator("#damageCanvas").count(),0);
    for(const value of ["光","暗","木"]) await page.locator('input[name="damageElement"][value="'+value+'"]').uncheck();
    await page.locator('input[name="damageType"][value="敏捷型"]').uncheck();
    await page.locator("#damageStarSelect").selectOption("star9");
    await page.locator("#damageIncludeNft").uncheck();
    const expected=rankRows(data.rows,{elements:["火","水"],types:["力量型","智慧型"],star:"star9",includeNft:false});
    const names=await page.locator("#damageList li > strong:first-child").allTextContents();
    assert.deepEqual(names,expected.map(r=>r.name));
    await page.locator('input[name="damageElement"][value="火"]').uncheck();
    await page.locator('input[name="damageElement"][value="水"]').uncheck();
    assert.equal(await page.locator("#damageList li").count(),0);
    await page.locator("#usageTab").click();
    assert(await page.locator("#usageView").isVisible());
    assert(!await page.locator("#damageView").isVisible());
    await page.locator("#damageTab").click();
    assert(await page.locator("#damageView").isVisible());
    assert.deepEqual(errors,[]);
    console.log("Skill damage browser filter test passed.");
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
