// SPDX-License-Identifier: GPL-3.0-or-later
// Documentation fixture. Serve the actual built assets on an intercepted, synthetic origin.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { strict as assert } from 'node:assert';
import { encode, decode } from '@msgpack/msgpack';

const root = resolve(import.meta.dirname, '..');
const fixture = JSON.parse(readFileSync(join(root, 'tests/glasshouse.json'), 'utf8'));
const base = 'http://127.0.0.1:19876/';
const themes=['aquascape','reef','planted','sun'];

export async function render(browser, dist, output, {route, lang, theme, width, height, board=10}) {
  const ctx = await browser.newContext({viewport:{width,height}, deviceScaleFactor:1,
    timezoneId:'Europe/Berlin', locale:'en-GB', serviceWorkers:'block', reducedMotion:'reduce'});
  const page = await ctx.newPage();
  const {info,state,config} = structuredClone(fixture);
  if (board === 8) {
    Object.assign(info,{sunriser:'SunRiser8',wifi:false,pwm_count:8});
    state.sunriser='8';
    delete state.pwms[9]; delete state.pwms[10];
  }
  const mobile = width === 390;
  const errors = [], images = [];
  try {
    page.setDefaultTimeout(10000);
    await page.addInitScript(([l,t]) => {
      localStorage.setItem('sunriser.language',l);
      localStorage.setItem('sunriser.theme',t);
    }, [lang,theme]);
    await page.clock.setFixedTime(new Date(state.time*1000));
    page.on('pageerror', e => errors.push(e.message));
    await ctx.route('**/*', async r => {
      const req=r.request(), u=new URL(req.url()), file=u.pathname.slice(1);
      const reject=()=>{ errors.push(req.method()+' '+u.href); return r.abort('blockedbyclient'); };
      if (u.origin+'/'!==base) return reject();
      const mp=v=>r.fulfill({contentType:'application/x-msgpack',body:Buffer.from(encode(v))});
      if (req.method()==='POST' && !file) {
        const keys=decode(req.postDataBuffer());
        if (!Array.isArray(keys) || !keys.every(k=>typeof k==='string')) return reject();
        return mp({time:state.time,...Object.fromEntries(keys.map(k=>[k,config[k]??null]))});
      }
      if(req.method()!=='GET')return reject();
      if(file==='state')return mp(state);
      if(file==='firmware.mp')return mp(info);
      if(file==='bootload.mp')return mp({version:'1.008',sunriser:info.sunriser,timestamp:info.timestamp});
      if(file==='weather')return mp(Array(info.pwm_count).fill(null));
      if(file==='ok')return r.fulfill({body:'OK'});
      if(file && !/^(?:[ap]\/[-a-zA-Z0-9._]+|index\.html|notices\.html)$/.test(file))return reject();
      if(file.startsWith('p/')){
        images.push(file);
      }
      return r.fulfill({path:join(dist,file||'index.html')});
    });
    const target=route==='notices'?'notices.html':'#'+(route==='overview'?'index':route);
    await page.goto(base+target);
    const selector={overview:'.photo-ready img',schedules:'.curve-graph',sensors:'main input',
      weather:'main select',channels:'main input',recovery:'#example',clock:'#timezone-preset',
      help:'a[href="notices.html"]',notices:'#photography'};
    await page.locator(selector[route]).first().waitFor({state:'attached'});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForLoadState('networkidle');
    if(route==='overview'){
      assert.equal(images.length,1);
      assert(images[0].startsWith('p/'+theme+'-'), images[0]);
    }
    if(route==='recovery')await page.getByRole('button',{name:lang==='en'?'Preview example':/Beispiel.*[Vv]orschau|[Vv]orschau.*Beispiel/}).click();
    const focus={overview:12,schedules:98,recovery:400,clock:150};
    if(mobile && route in focus)
      await page.locator(route==='overview'?'.photo-ready':selector[route]).first()
        .evaluate((node,top)=>scrollBy(0,node.getBoundingClientRect().top-top),focus[route]);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const metrics=await page.evaluate(()=>({language:document.documentElement.lang,
      overflow:document.documentElement.scrollWidth-innerWidth,height:document.documentElement.scrollHeight}));
    assert.equal(metrics.overflow,0);
    assert.equal(metrics.language,lang);
    const png=await page.screenshot({fullPage:!mobile,animations:'disabled'});
    assert.deepEqual(errors,[]);
    const webp=execFileSync('cwebp',['-quiet','-q','94','-m','4','-metadata','none','-o','-','--','-'],{input:png,maxBuffer:16000000});
    assert.equal(webp.subarray(8,12).toString(),'WEBP');
    for (const tag of ['EXIF','XMP ','ICCP']) assert(!webp.includes(tag));
    writeFileSync(output,webp);
    return {...metrics,images};
  } finally {await ctx.close();}
}

export function chromium() {
  // Documentation tools are external to the runtime and to the application lock.
  const tools=resolve(process.env.PLAYWRIGHT_ROOT || root,'package.json');
  return createRequire(tools)('playwright').chromium;
}
if (resolve(process.argv[1])===import.meta.filename) {
  const out=resolve(process.argv[2]||join(root,'build/glasshouse'));
  mkdirSync(out,{recursive:true});
  const browser=await chromium().launch({args:['--disable-background-networking']});
  try {
    console.log(browser.version(),execFileSync('cwebp',['-version']).toString().trim());
    const files=['channels-desktop-en','overview-desktop-de','overview-desktop-en',
      'overview-mobile-en','schedules-desktop-en','schedules-mobile-de','schedules-mobile-en',
      'sensors-desktop-en','weather-desktop-en'];
    for(const theme of ['planted','reef','sun'])for(const device of ['desktop','mobile'])
      files.push('overview-'+device+'-'+theme);
    for(const name of files){
      const [route,device,variant]=name.split('-');
      const theme=themes.includes(variant)?variant:'aquascape',lang=variant==='de'?'de':'en';
      const [width,height]=device==='mobile'?[390,844]:[1440,1000];
      console.log(name,await render(browser,join(root,'dist'),join(out,name+'.webp'),{route,lang,theme,width,height}));
    }
  } finally {await browser.close();}
}
