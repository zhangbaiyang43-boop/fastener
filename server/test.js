'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {createServer, fillChinese, launchError} = require('./server');
const english = require('./english');
const {open} = require('./store');

let failed = 0;
function assert(cond, msg) {
  if (cond) return;
  failed += 1;
  console.error('FAIL ' + msg);
}

function call(port, method, p, opts) {
  opts = opts || {};
  return new Promise((resolve, reject) => {
    const data = opts.body == null ? null : (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body));
    const headers = {'Origin':'http://127.0.0.1:' + port, 'Host':'127.0.0.1:' + port};
    if (opts.origin) headers.Origin = opts.origin;
    if (opts.cookie) headers.Cookie = opts.cookie;
    if (opts.headers) Object.assign(headers, opts.headers);
    if (data != null) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(data);
    }
    const req = http.request({host:'127.0.0.1', port, method, path:p, headers}, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (e) {}
        const set = res.headers['set-cookie'] || [];
        const list = Array.isArray(set) ? set : [set];
        resolve({status:res.statusCode, json, text, headers:res.headers, setCookie:list.filter(Boolean)});
      });
    });
    req.on('error', reject);
    if (data != null) req.write(data);
    req.end();
  });
}

function cookieOf(res) {
  return res.setCookie.map(s => s.split(';')[0]).join('; ');
}

function leadBody(company) {
  return {
    company, cat:'冷镦/成型设备', area:'浙江宁波', intro:'做四工位、五工位冷镦机',
    prod1:'四工位冷镦机｜M4-M12，60-180件/分钟', person:'赵工', phone:'13800001111',
    wechat:'zhao_demo', scale:'2010年成立，50人', cases:'某标件厂 四工位冷镦机 6台\n第二行不拆',
    expo:'上海展', lead:'标准机 30-45天', warranty:'整机12个月', resp:'远程2小时', consent:true
  };
}

async function main() {
  assert(launchError({}) === '', 'local launch');
  assert(launchError({SITE_ORIGIN:'https://fastenermachinery.com'}) !== '', 'launch blocks incomplete');
  assert(launchError({
    SITE_ORIGIN:'https://fastenermachinery.com',
    ADMIN_PASSWORD:'a-long-secret',
    OPS_WECHAT:'ops_wx',
    NOTIFY_URL:'https://example.com/hook'
  }) === '', 'launch ready');
  assert(fillChinese("WECHAT:'OPS_WECHAT'", {wechat:'abc'}) === 'WECHAT:"abc"', 'fill wechat');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jiqi-admin-'));
  const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'jiqi-bad-'));
  fs.writeFileSync(path.join(bad, 'suppliers.json'), '{', 'utf8');
  let threw = false;
  try { open(bad, {password:'123456'}); }
  catch (e) { threw = /无法读取/.test(e.message); }
  assert(threw, 'corrupt json throws');

  const notes = [];
  const hook = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      notes.push(Buffer.concat(chunks).toString('utf8'));
      res.writeHead(200, {'Content-Type':'application/json'});
      res.end('{"ok":true}');
    });
  });
  await new Promise(resolve => hook.listen(0, '127.0.0.1', resolve));
  const server = createServer({
    dataDir:dir,
    password:'123456',
    notifyUrl:'http://127.0.0.1:' + hook.address().port + '/hook',
    notifyFormat:'json',
    englishIndex:false,
    wechat:'',
    siteUrl:''
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const health = await call(port, 'GET', '/api/health');
    assert(health.status === 200 && health.json && health.json.admin === true, 'health');
    assert(/no-store/.test(health.headers['cache-control'] || ''), 'health no-store');

    const evil = await call(port, 'POST', '/api/login', {body:{account:'admin', password:'123456'}, origin:'http://evil.example'});
    assert(evil.status === 403, 'origin mismatch ' + evil.status);

    const badJson = await call(port, 'POST', '/api/login', {body:'{'});
    assert(badJson.status === 400, 'bad json ' + badJson.status);
    const health2 = await call(port, 'GET', '/api/health');
    assert(health2.status === 200, 'still up after bad json');

    const wrong = await call(port, 'POST', '/api/login', {body:{account:'admin', password:'nope'}});
    assert(wrong.status === 401 && wrong.json && wrong.json.error === '账号或密码不正确', 'wrong password');

    const anon = await call(port, 'GET', '/api/bootstrap');
    assert(anon.status === 401, 'bootstrap anon');

    const right = await call(port, 'POST', '/api/login', {body:{account:'admin', password:'123456'}});
    assert(right.status === 200 && right.json && right.json.ok, 'login');
    const cookie = cookieOf(right);
    assert(/HttpOnly/i.test(right.setCookie[0] || ''), 'cookie httponly');
    assert(!/\bSecure\b/.test(right.setCookie[0] || ''), 'cookie not secure');
    const httpsLogin = await call(port, 'POST', '/api/login', {body:{account:'admin', password:'123456'}, headers:{'X-Forwarded-Proto':'https'}});
    assert(/\bSecure\b/.test(httpsLogin.setCookie[0] || ''), 'cookie secure on https');
    const boot = right.json.bootstrap;
    assert(boot && boot.suppliers.length === 0 && boot.leads.length === 0, 'empty db');
    assert(boot.ads && boot.ads.master === false && boot.ads.feed.on === false && boot.ads.pin.on === false && boot.ads.sponsor.on === false, 'ads default off');
    assert(boot.spend.today === 0 && boot.spend.d7 === 0 && boot.spend.d14 === 0 && boot.value === 200, 'spend starts at 0');
    assert(boot.summary.today.roi === undefined && boot.summary.today.contactUv === 0, 'no fake roi');

    const missing = await call(port, 'POST', '/api/suppliers', {cookie, body:{id:999, name:'没有'}});
    assert(missing.status === 404, 'unknown supplier ' + missing.status);

    const joinBad = await call(port, 'POST', '/api/join', {body:{company:'甲', consent:false}});
    assert(joinBad.status === 400, 'join rejected');
    const join = await call(port, 'POST', '/api/join', {body:leadBody('宁波某某成型机械有限公司')});
    assert(join.status === 200 && join.json.id === 'L1', 'join id ' + (join.json && join.json.id));
    assert(notes.some(t => t.includes('中文入驻') && t.includes('宁波某某成型机械有限公司')), 'join notified');
    const join2 = await call(port, 'POST', '/api/join', {body:leadBody('东莞某某包装设备有限公司')});
    assert(join2.json && join2.json.id === 'L2', 'second lead');

    const drafted = await call(port, 'POST', '/api/leads/L1/draft', {cookie, body:{}});
    assert(drafted.status === 200 && drafted.json && drafted.json.id === 1, 'draft id ' + (drafted.json && drafted.json.id));
    const sup = drafted.json.bootstrap.suppliers.find(s => s.id === 1);
    assert(sup && sup.status === 'draft' && sup.years === 16 && sup.staff === 50, 'draft map years/staff ' + JSON.stringify(sup && {status:sup.status, years:sup.years, staff:sup.staff}));
    assert(sup.prods[0].name === '四工位冷镦机', 'draft product');
    assert(sup.dl.lead === '标准机 30-45天', 'draft lead time');
    assert(sup.cases[0].t === '某标件厂 四工位冷镦机 6台' && sup.expo.length === 0, 'case first line only');
    assert(drafted.json.bootstrap.leads.find(l => l.id === 'L1').status === 'drafted', 'lead drafted');
    const again = await call(port, 'POST', '/api/leads/L1/draft', {cookie, body:{}});
    assert(again.json && again.json.id === 1 && again.json.bootstrap.suppliers.length === 1, 'draft twice');

    const drafted2 = await call(port, 'POST', '/api/leads/L2/draft', {cookie, body:{}});
    assert(drafted2.json && drafted2.json.id === 2, 'second draft');
    let pub = await call(port, 'GET', '/data/suppliers.json');
    assert(pub.status === 200 && Array.isArray(pub.json) && pub.json.length === 0, 'drafts hidden');

    const edited = JSON.parse(JSON.stringify(sup));
    edited.intro = '改过的简介';
    const saved = await call(port, 'POST', '/api/suppliers', {cookie, body:edited});
    assert(saved.status === 200 && saved.json && saved.json.diffs && saved.json.diffs.length === 1 && saved.json.diffs[0].field === 'intro', 'one field diff ' + JSON.stringify(saved.json && saved.json.diffs));

    const badPhone = JSON.parse(JSON.stringify(saved.json.bootstrap.suppliers.find(s => s.id === 1)));
    badPhone.status = 'published';
    badPhone.contact.phone = '12';
    const blocked = await call(port, 'POST', '/api/suppliers', {cookie, body:badPhone});
    assert(blocked.status === 400 && blocked.json && blocked.json.error === '上架前请填写电话，至少 8 位数字', 'phone error ' + (blocked.json && blocked.json.error));
    const still = await call(port, 'GET', '/api/bootstrap', {cookie});
    const stillSup = still.json.suppliers.find(s => s.id === 1);
    assert(stillSup.status === 'draft' && stillSup.intro === '改过的简介', 'rejected publish kept draft');

    const okBody = JSON.parse(JSON.stringify(stillSup));
    okBody.status = 'published';
    okBody.contact.phone = '13800001111';
    const published = await call(port, 'POST', '/api/suppliers', {cookie, body:okBody});
    assert(published.status === 200 && published.json.ok, 'publish');
    pub = await call(port, 'GET', '/data/suppliers.json');
    assert(pub.json.length === 1 && pub.json[0].name === '宁波某某成型机械有限公司', 'public has published');
    assert(!Object.prototype.hasOwnProperty.call(pub.json[0], 'status'), 'public has no status');
    assert(!pub.text.includes('东莞某某包装设备有限公司'), 'draft not in public');

    const hidden = ['/data/leads.json', '/data/runtime/auth.json', '/data/runtime/events.jsonl', '/data/runtime/leads.json', '/data/runtime/inquiries.json', '/data/runtime/en-catalog.json', '/inquiries.json', '/server/server.js', '/server/store.js', '/admin/../data/runtime/auth.json'];
    for (const p of hidden) {
      const res = await call(port, 'GET', p);
      assert(res.status === 404 && !res.text.includes('"salt"') && !res.text.includes('createServer'), 'hidden ' + p + ' ' + res.status);
    }

    const page = await call(port, 'GET', '/admin');
    assert(page.status === 200 && page.text.includes('id="app"') && page.text.includes("ADMUI.start('a')"), 'admin page');
    assert(/no-store/.test(page.headers['cache-control'] || ''), 'admin no-store');
    const slash = await call(port, 'GET', '/admin/');
    assert(slash.status === 200 && slash.text.includes('id="app"'), 'admin slash');
    const old = await call(port, 'GET', '/admin/a.html');
    assert(old.status === 302 && old.headers.location === '/admin', 'a.html redirects');
    const zh = await call(port, 'GET', '/zh');
    assert(zh.status === 200 && zh.text.includes('紧固件设备通'), 'zh index');
    assert(zh.text.includes('WECHAT:""') && !zh.text.includes('your_wechat_id') && !zh.text.includes('OPS_WECHAT'), 'zh wechat empty');
    assert(zh.text.includes('/api/join') && zh.text.includes('/api/events') && zh.text.includes('sendBeacon'), 'zh wired');
    assert(zh.text.includes('厂家信息由厂家提供，平台不担保交易'), 'zh footer');
    assert(zh.text.includes('fonts/inter.css') && zh.text.includes('vendor/qrcode.min.js'), 'local assets');
    assert(!zh.text.includes('138-0000-0001') && !zh.text.includes('重置') && !zh.text.includes('cdn.jsdelivr') && !zh.text.includes('cdnjs.cloudflare'), 'no demo or cdn');
    assert(!zh.text.includes('fastener_demo') && !zh.text.includes('FORM_ENDPOINT') && !zh.text.includes('示例占位'), 'demo storage gone');
    const zhSlash = await call(port, 'GET', '/zh/');
    assert(zhSlash.status === 301 && zhSlash.headers.location === '/zh', 'zh slash');
    const en = await call(port, 'GET', '/');
    assert(en.status === 200 && en.text.includes('Fastener Machinery') && en.text.includes('Request a quote'), 'english home');
    assert(en.text.includes('noindex,follow'), 'english not indexed yet');
    assert(en.text.includes('/machines/cold-heading') && en.text.includes('lang="en"'), 'english nav');
    assert(!en.text.includes('—') && !en.text.includes('–') && !en.text.includes('tel:'), 'english home plain');
    const cold = await call(port, 'GET', '/machines/cold-heading');
    assert(cold.status === 200 && cold.text.includes('Cold heading machine manufacturers'), 'cold page');
    assert(!cold.text.includes('SIJIN'), 'unlisted maker hidden');
    const absent = await call(port, 'GET', '/makers/sijin');
    assert(absent.status === 404, 'sijin hidden until published ' + absent.status);
    const map = await call(port, 'GET', '/sitemap.xml');
    assert(map.status === 200 && !map.text.includes('/machines/thread-rolling'), 'sitemap hidden until indexed');
    const robots = await call(port, 'GET', '/robots.txt');
    assert(robots.status === 200 && robots.text.includes('Disallow: /admin') && !robots.text.includes('Sitemap:'), 'robots without sitemap');
    const onMap = english.sitemap('https://fastenermachinery.com', [], true);
    assert(onMap.includes('/machines/thread-rolling') && onMap.includes('/privacy') && !onMap.includes('/makers/sijin'), 'sitemap when indexed');
    assert(english.robots('https://fastenermachinery.com', true).includes('Sitemap:'), 'robots when indexed');
    const fontCss = await call(port, 'GET', '/fonts/inter.css');
    assert(fontCss.status === 200 && fontCss.text.includes('inter-latin-400-normal.woff2') && !fontCss.text.includes('./files/') && !fontCss.text.includes('jsdelivr'), 'font css');
    const fontFile = await call(port, 'GET', '/fonts/inter-latin-400-normal.woff2');
    assert(fontFile.status === 200 && /font\/woff2/.test(fontFile.headers['content-type'] || ''), 'font file');
    const qr = await call(port, 'GET', '/vendor/qrcode.min.js');
    assert(qr.status === 200 && qr.text.includes('QRCode'), 'qrcode local');

    const batch = await call(port, 'POST', '/api/events', {body:{events:[
      {visitor:'vc', session:'sc', type:'view', step:'home', props:{src:'group'}},
      {visitor:'vc', session:'sc', type:'open_card', step:'hall', supplierId:1, props:{from:'home'}},
      {visitor:'vc', session:'sc', type:'contact_wechat', step:'hall_contact', props:{}},
      {visitor:'vc', session:'sc', type:'session_end', step:'hall_contact', props:{last_step:'contact_wechat'}},
      {visitor:'vh', session:'sh', type:'view', step:'home', props:{}},
      {visitor:'vh', session:'sh', type:'session_end', step:'home', props:{last_step:'home'}},
      {visitor:'vs', session:'ss', type:'open_card', step:'hall', supplierId:1, props:{from:'share'}},
      {visitor:'vs', session:'ss', type:'session_end', step:'hall', props:{last_step:'hall'}},
      {visitor:'vq', session:'sq', type:'search', step:'filter', props:{q:'机密搜索词', q_len:4}},
      {visitor:'vo', session:'so', type:'view', step:'home', props:{src:'ops'}}
    ]}});
    assert(batch.status === 200 && batch.json.stored === 9, 'stored events ' + (batch.json && batch.json.stored));
    const asAdmin = await call(port, 'POST', '/api/events', {cookie, body:{visitor:'va', session:'sa', type:'view', step:'home', props:{}}});
    assert(asAdmin.status === 200 && asAdmin.json.stored === 0, 'admin session ignored');
    const unknown = await call(port, 'POST', '/api/events', {body:{visitor:'vx', session:'sx', type:'nope', step:'home'}});
    assert(unknown.status === 400, 'unknown event');

    const after = await call(port, 'GET', '/api/bootstrap', {cookie});
    const today = after.json.summary.today;
    assert(today.uv === 2 && today.hallUv === 2 && today.contactUv === 1, 'metrics ' + JSON.stringify({uv:today.uv, hall:today.hallUv, contact:today.contactUv}));
    assert(after.json.summary.d7.uv === 2 && after.json.summary.d14.uv === 2, 'windows use 7 and 14');
    const homeDrop = today.drops.find(d => d.id === 'home');
    const hallDrop = today.drops.find(d => d.id === 'hall');
    assert(homeDrop.arrive === 2 && homeDrop.lost === 1, 'home drop ' + JSON.stringify(homeDrop));
    assert(hallDrop.lost === 1, 'hall drop');
    const seen = [];
    Object.keys(after.json.sessions.today).forEach(k => after.json.sessions.today[k].forEach(s => seen.push(k + ':' + s.visitor)));
    assert(seen.indexOf('home:vh') >= 0 && seen.indexOf('hall:vs') >= 0, 'drop sessions ' + seen.join(','));
    assert(!seen.some(s => s.endsWith(':vc') || s.endsWith(':vs') && s.startsWith('home')), 'share is not a home drop ' + seen.join(','));
    assert(after.json.spend.today === 0 && today.contactUv === 1 && today.roi === undefined, 'roi inputs without a fake number');
    const qEvent = after.json.events.find(e => e.visitor === 'vq');
    assert(qEvent && qEvent.props.q == null && qEvent.props.q_len === 4, 'search text dropped');
    assert(!fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8').includes('机密搜索词'), 'search text not on disk');
    assert(!after.json.events.some(e => e.visitor === 'vo' || e.visitor === 'va' || e.visitor === 'vx'), 'ignored visitors');

    const ads = await call(port, 'PUT', '/api/ads', {cookie, body:{
      master:true,
      feed:{on:true, every:9, advertiser:'甲', title:'标', body:'', link:'http://x', start:'2026-11-01', end:'2026-11-30', spend:12},
      pin:{on:false, supplierId:'', start:'', end:'', spend:0},
      sponsor:{on:true, brand:'一二三四五六七八九十一二三', link:'https://a.example', start:'', end:'', spend:0}
    }});
    assert(ads.status === 200 && ads.json.bootstrap.ads.feed.every === '5', 'feed every fallback');
    assert(ads.json.bootstrap.ads.sponsor.brand === '一二三四五六七八九十一二', 'brand sliced ' + ads.json.bootstrap.ads.sponsor.brand);
    const settings = await call(port, 'PUT', '/api/settings', {cookie, body:{spend:{today:0, d7:30, d14:80, extra:999}, value:200}});
    assert(settings.json.bootstrap.spend.today === 0 && settings.json.bootstrap.spend.d7 === 30 && settings.json.bootstrap.spend.extra === undefined, 'spend whitelist');

    const status = await call(port, 'POST', '/api/leads/L2/status', {cookie, body:{status:'contacted'}});
    assert(status.status === 200 && status.json.bootstrap.leads.find(l => l.id === 'L2').status === 'contacted', 'lead contacted');
    const ignore = await call(port, 'POST', '/api/leads/L2/status', {cookie, body:{status:'drafted'}});
    assert(ignore.status === 200 && ignore.json.bootstrap.leads.find(l => l.id === 'L2').status === 'contacted', 'drafted status ignored');

    const bootEn = await call(port, 'GET', '/api/bootstrap', {cookie});
    const row = JSON.parse(JSON.stringify(bootEn.json.suppliers.find(s => s.id === 1)));
    row.name = '思进智能成形装备股份有限公司';
    const renamed = await call(port, 'POST', '/api/suppliers', {cookie, body:row});
    assert(renamed.status === 200, 'rename for english ' + renamed.status);
    const maker = await call(port, 'GET', '/makers/sijin');
    assert(maker.status === 200 && maker.text.includes('SIJIN INTELLIGENT FORMING MACHINERY'), 'sijin page');
    assert(!maker.text.includes('13800001111') && !maker.text.includes('tel:') && !/\d{8,}/.test(maker.text), 'no phone on maker');
    const coldListed = await call(port, 'GET', '/machines/cold-heading');
    assert(coldListed.text.includes('/makers/sijin') && !coldListed.text.includes('13800001111'), 'category lists sijin');
    const badInquiry = await call(port, 'POST', '/api/inquiry', {body:{name:'Al', company:'Bolt Co', email:'not-an-email', product:'M8 bolt header', consent:true}});
    assert(badInquiry.status === 400 && badInquiry.json && /email/i.test(badInquiry.json.error || ''), 'inquiry email');
    const inquiry = await call(port, 'POST', '/api/inquiry', {body:{
      name:'Ann Cole', company:'Lakeside Bolt', email:'ann@lakesidebolt.example', phone:'+1 414 555 0133',
      product:'M8 hex bolt, 3-die header', volume:'200000 per month', message:'Need a quote.',
      maker:'sijin', category:'cold-heading', page:'/makers/sijin', consent:true, website:''
    }});
    assert(inquiry.status === 200 && inquiry.json && inquiry.json.id === 'E1', 'inquiry id ' + (inquiry.json && inquiry.json.id));
    assert(notes.some(t => t.includes('英文询盘') && t.includes('Lakeside')), 'inquiry notified');
    const seenEn = await call(port, 'GET', '/api/bootstrap', {cookie});
    const savedEn = seenEn.json.inquiries && seenEn.json.inquiries[0];
    assert(savedEn && savedEn.email === 'ann@lakesidebolt.example' && savedEn.makerName.indexOf('SIJIN') === 0 && savedEn.legalName === '思进智能成形装备股份有限公司', 'inquiry stored');
    assert(!JSON.stringify(savedEn).includes('13800001111'), 'inquiry has no factory phone');
    const pubNow = await call(port, 'GET', '/data/suppliers.json');
    assert(!pubNow.text.includes('ann@lakesidebolt.example'), 'inquiry not public');
    const marked = await call(port, 'POST', '/api/inquiries/E1/status', {cookie, body:{status:'contacted'}});
    assert(marked.status === 200 && marked.json.bootstrap.inquiries[0].status === 'contacted', 'inquiry contacted');
    const anonMark = await call(port, 'POST', '/api/inquiries/E1/status', {body:{status:'new'}});
    assert(anonMark.status === 401, 'inquiry status locked');
    assert(seenEn.json.enCatalog && seenEn.json.enCatalog.makers.some(m => m.slug === 'sijin'), 'english catalog in admin');
    const anonEn = await call(port, 'POST', '/api/en-catalog/maker', {body:{slug:'nope'}});
    assert(anonEn.status === 401, 'english catalog locked');
    const planted = await call(port, 'POST', '/api/en-catalog/maker', {cookie, body:{
      originalSlug:'sijin', slug:'sijin', supplierId:1, legalName:'思进智能成形装备股份有限公司',
      enName:'SIJIN INTELLIGENT FORMING MACHINERY CO., LTD.', nameNote:'Registered English name.',
      category:'cold-heading', city:'Ningbo, Zhejiang, China',
      address:'699 Jinghua Road, Ningbo National Hi-Tech Zone, Ningbo, Zhejiang, China',
      intro:'Makes multi-station cold forming machines. Edited in the English admin.',
      products:[{name:'SJBF series', spec:''}], phone:'19998887777'
    }});
    assert(planted.status === 200, 'english maker saved ' + (planted.json && planted.json.error));
    const editedPage = await call(port, 'GET', '/makers/sijin');
    assert(editedPage.status === 200 && editedPage.text.includes('Edited in the English admin'), 'english page uses catalog');
    assert(!editedPage.text.includes('19998887777'), 'english admin drops phone');
    const zhRow = planted.json.bootstrap.suppliers.find(s => s.id === 1);
    assert(zhRow && zhRow.intro === '改过的简介' && zhRow.contact.phone === '13800001111', 'chinese record unchanged');
    assert(!fs.readFileSync(path.join(dir, 'en-catalog.json'), 'utf8').includes('19998887777'), 'phone not in english catalog');
    const pagesBody = JSON.parse(JSON.stringify(planted.json.bootstrap.enCatalog));
    pagesBody.home.h1 = 'Machines for fastener plants.';
    const pages = await call(port, 'POST', '/api/en-catalog/pages', {cookie, body:{home:pagesBody.home, steps:pagesBody.steps, categories:pagesBody.categories}});
    assert(pages.status === 200, 'english pages saved ' + (pages.json && pages.json.error));
    const homeEn = await call(port, 'GET', '/');
    assert(homeEn.text.includes('Machines for fastener plants.'), 'english home copy');
    const stillMaker = await call(port, 'GET', '/makers/sijin');
    assert(stillMaker.text.includes('Edited in the English admin'), 'maker copy kept');
    const added = await call(port, 'POST', '/api/en-catalog/maker', {cookie, body:{
      slug:'sample-mill', supplierId:1, legalName:'不是思进', enName:'Sample Mill',
      category:'cold-heading', city:'Ningbo, Zhejiang, China', address:'Test road',
      intro:'This listing should stay hidden.', products:[]
    }});
    assert(added.status === 200, 'english maker added ' + (added.json && added.json.error));
    const hiddenMaker = await call(port, 'GET', '/makers/sample-mill');
    assert(hiddenMaker.status === 404, 'english maker hidden without chinese match');
    const removed = await call(port, 'POST', '/api/en-catalog/maker/remove', {cookie, body:{slug:'sample-mill'}});
    assert(removed.status === 200 && removed.json.bootstrap.enCatalog.makers.every(m => m.slug !== 'sample-mill'), 'english maker removed');

    const out = await call(port, 'POST', '/api/logout', {cookie, body:{}});
    assert(out.status === 200, 'logout');
    const afterOut = await call(port, 'GET', '/api/bootstrap', {cookie});
    assert(afterOut.status === 401, 'cookie cleared');

    for (let i = 0; i < 5; i++) {
      const res = await call(port, 'POST', '/api/login', {body:{account:'admin', password:'nope'}});
      assert(res.status === 401 || res.status === 429, 'fail ' + i + ' ' + res.status);
    }
    const locked = await call(port, 'POST', '/api/login', {body:{account:'admin', password:'123456'}});
    assert(locked.status === 429 && locked.json && locked.json.error === '已锁定 10 分钟', 'locked ' + (locked.json && locked.json.error));

    const againStore = open(dir, {password:'123456'});
    const kept = againStore.suppliers.find(s => s.id === 1);
    assert(kept && kept.intro === '改过的简介' && kept.status === 'published', 'restart keeps supplier');
    assert(againStore.ads.master === true && againStore.ads.sponsor.brand.length === 12, 'restart keeps ads');
    assert(againStore.events.some(e => e.visitor === 'vc') && !againStore.events.some(e => e.visitor === 'vo'), 'restart keeps events');
    assert(!againStore.suppliers.some(s => /某某/.test(s.name) && s.id > 2), 'no demo seed');
  } finally {
    await new Promise(resolve => server.close(resolve));
    await new Promise(resolve => hook.close(resolve));
    fs.rmSync(dir, {recursive:true, force:true});
    fs.rmSync(bad, {recursive:true, force:true});
  }

  const rot = fs.mkdtempSync(path.join(os.tmpdir(), 'jiqi-rot-'));
  try {
    const first = open(rot, {password:'123456'});
    assert(first.checkPassword('123456'), 'seed password');
    const second = open(rot, {password:'correct-horse'});
    assert(second.checkPassword('correct-horse') && !second.checkPassword('123456'), 'password rotated');
  } finally {
    fs.rmSync(rot, {recursive:true, force:true});
  }

  global.window = global;
  require(path.join(__dirname, '..', 'admin', 'data.js'));
  const ADM = global.ADM;
  ADM.state.range = 'today';
  assert(ADM.roi().roi === null, 'file demo today roi is null');
  ADM.state.range = 'd14';
  assert(ADM.metrics().uv === 86 && ADM.metrics().hallUv === 34 && ADM.metrics().contactUv === 6, 'file demo summary');
  assert(Math.round(ADM.roi().roi * 100) === 50, 'file demo d14 roi 50');
  assert(ADM.slotState('feed') === '总开关关闭，前台不展示', 'ads off copy');
  const demo = JSON.parse(JSON.stringify(ADM.state.suppliers[0]));
  demo.intro = '只改简介';
  const one = ADM.saveSupplier(demo);
  assert(one && one.ok && one.diffs.length === 1 && one.diffs[0].field === 'intro', 'file demo one diff');
  demo.status = 'published';
  demo.contact.phone = '12';
  const phone = ADM.saveSupplier(demo);
  assert(phone && phone.ok === false && phone.error === '上架前请填写电话，至少 8 位数字', 'file demo phone');
  const id = ADM.draftFromLead('L1');
  const mapped = ADM.state.suppliers.find(s => s.id === id);
  assert(id === 7 && mapped.status === 'draft' && mapped.years === 16 && mapped.staff === 50 && mapped.prods[0].name === '四工位冷镦机', 'file demo draft');
  assert(ADM.state.remote === false && typeof ADM.connect === 'function' && typeof ADM.dropSessions === 'function', 'file demo stays local');
  assert(ADM.visibleEvents().some(e => e.visitor === 'v8f21'), 'file demo events');

  if (failed) {
    console.error(failed + ' failed');
    process.exit(1);
  }
  console.log('PASS');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
