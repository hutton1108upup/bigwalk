import path from 'node:path';
import { chromium } from 'playwright-core';
const base='http://127.0.0.1:8792';
const out='D:/1副业/AI产品/AI网站/11月/游戏-哥飞/bigwalk/.migrate/shots';
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
const shots=[
  ['/map','.map-workspace','map-workspace',{width:1280,height:900}],
  ['/map','.map-location-list','map-list',{width:390,height:844}],
  ['/puzzles/peg-puzzle','.answer-first-reference','peg-figure',{width:390,height:844}],
  ['/walkthrough/red-tower-map-room','.guide-video','video-block',{width:1280,height:900}],
];
for(const [route,sel,name,viewport] of shots){
  const ctx=await b.newContext({viewport});
  const p=await ctx.newPage();
  await p.goto(base+route,{waitUntil:'load'});
  await p.waitForTimeout(500);
  const el=p.locator(sel).first();
  await el.scrollIntoViewIfNeeded().catch(()=>{});
  await p.waitForTimeout(300);
  await p.screenshot({path:path.join(out,name+'.png')});
  console.log('shot',name);
  await ctx.close();
}
await b.close();
