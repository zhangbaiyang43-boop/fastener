'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {open, isoLocal, stamp} = require('./store');
const english = require('./english');
const notify = require('./notify');

const ROOT = path.resolve(__dirname, '..');
const MAX_BODY = 1024 * 1024;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const MS_CAP = 30 * 60 * 1000;

const TYPES = {
  view:['src'],
  first_screen:['full', 'part'],
  search:['q_len'],
  dd_open:['key'],
  tap_filter:['key', 'value'],
  clear:[],
  no_result:['cat', 'area', 'verified', 'expo', 'q_len'],
  open_card:['from'],
  stay:[],
  contact_call:[],
  contact_wechat:[],
  share_open:[],
  share_copy_link:[],
  share_copy_text:[],
  share_native:['ok'],
  join_click:[],
  join_submit:['lead_id'],
  session_end:['last_step', 'path'],
  ad_show:['slot', 'ad_id'],
  ad_click:['slot', 'ad_id']
};

const MIME = {
  '.html':'text/html; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.ico':'image/x-icon',
  '.woff2':'font/woff2'
};

function sendHtml(res, status, html, method, extra) {
  const buf = Buffer.from(html, 'utf8');
  const headers = Object.assign({
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Length':buf.length
  }, extra || {});
  res.writeHead(status, headers);
  res.end(method === 'HEAD' ? undefined : buf);
}

function siteOrigin(req) {
  const env = process.env.SITE_ORIGIN;
  if (env) return String(env).replace(/\/$/, '');
  const host = req.headers.host || '127.0.0.1:8787';
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  return proto + '://' + host;
}

function send(res, status, body, extra) {
  const json = JSON.stringify(body);
  const headers = Object.assign({
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Length':Buffer.byteLength(json)
  }, extra || {});
  res.writeHead(status, headers);
  res.end(json);
}

function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function cookieHeader(sid, secure) {
  const base = sid
    ? 'sid=' + sid + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + Math.floor(SESSION_MS / 1000)
    : 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
  return secure ? base + '; Secure' : base;
}

function cookieSecure(req) {
  return req.headers['x-forwarded-proto'] === 'https';
}

function safeWechat(value) {
  const id = String(value || '').trim();
  if (!id || id === 'your_wechat_id' || id === 'OPS_WECHAT') return '';
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) return '';
  return id;
}

function safeHttpsOrigin(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return '';
    return url.origin;
  } catch (e) {
    return '';
  }
}

function publishContext(opts) {
  opts = opts || {};
  const origin = safeHttpsOrigin(opts.siteUrl != null ? opts.siteUrl : process.env.SITE_ORIGIN);
  return {
    index: opts.englishIndex != null ? !!opts.englishIndex : process.env.EN_INDEX === '1',
    wechat: safeWechat(opts.wechat != null ? opts.wechat : process.env.OPS_WECHAT),
    siteUrl: origin ? origin + '/zh' : '',
    notifyUrl: opts.notifyUrl != null ? String(opts.notifyUrl) : (process.env.NOTIFY_URL || ''),
    notifyFormat: opts.notifyFormat || process.env.NOTIFY_FORMAT || 'json'
  };
}

function fillChinese(html, pub) {
  pub = pub || {};
  return String(html)
    .replace("WECHAT:'OPS_WECHAT'", 'WECHAT:' + JSON.stringify(pub.wechat || ''))
    .replace("SITE_URL:'OPS_SITE_URL'", 'SITE_URL:' + JSON.stringify(pub.siteUrl || ''));
}

function launchError(env) {
  const src = env || process.env;
  const origin = String(src.SITE_ORIGIN || '').trim();
  if (!origin) return '';
  let url;
  try { url = new URL(origin); }
  catch (e) { return 'SITE_ORIGIN 必须是 https 网址'; }
  if (url.protocol !== 'https:') return 'SITE_ORIGIN 必须是 https 网址';
  const password = String(src.ADMIN_PASSWORD || '');
  if (!password || password === '123456' || password.indexOf('换成') >= 0) return '上线前请设置 ADMIN_PASSWORD，不要用 123456';
  const wechat = String(src.OPS_WECHAT || '').trim();
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(wechat) || wechat === 'your_wechat_id' || wechat === 'OPS_WECHAT') return '上线前请设置 OPS_WECHAT';
  const hook = String(src.NOTIFY_URL || '').trim();
  if (!hook || hook.indexOf('替换') >= 0) return '上线前请设置 NOTIFY_URL';
  try {
    const hookUrl = new URL(hook);
    if (hookUrl.protocol !== 'http:' && hookUrl.protocol !== 'https:') return '上线前请设置 NOTIFY_URL';
  } catch (e) {
    return '上线前请设置 NOTIFY_URL';
  }
  return '';
}

function originOk(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  let url;
  try { url = new URL(origin); } catch (e) { return false; }
  return url.host === (req.headers.host || '');
}

function readBody(req, form) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const fail = err => { if (settled) return; settled = true; reject(err); };
    const ok = val => { if (settled) return; settled = true; resolve(val); };
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) {
        const err = new Error('too large');
        err.status = 413;
        fail(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return ok({});
      if (form) {
        const out = {};
        new URLSearchParams(text).forEach((v, k) => { out[k] = v; });
        return ok(out);
      }
      try { ok(JSON.parse(text)); }
      catch (e) {
        const err = new Error('bad json');
        err.status = 400;
        fail(err);
      }
    });
    req.on('error', fail);
  });
}

function sessionOf(req, sessions) {
  const sid = cookies(req).sid;
  if (!sid) return null;
  const row = sessions.get(sid);
  if (!row) return null;
  if (row.exp < Date.now()) {
    sessions.delete(sid);
    return null;
  }
  return row;
}

function requireUser(req, res, sessions) {
  if (sessionOf(req, sessions)) return true;
  send(res, 401, {ok:false, error:'未登录'});
  return false;
}

function clip(value, max) {
  if (value == null) return '';
  if (typeof value === 'number' && isFinite(value)) return value;
  if (typeof value === 'boolean') return value;
  return String(value).slice(0, max || 80);
}

function normalizeEvent(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {error:'事件格式不正确'};
  const type = String(raw.type || '');
  if (!Object.prototype.hasOwnProperty.call(TYPES, type)) return {error:'未知事件'};
  const visitor = String(raw.visitor || raw.visitor_id || '');
  const session = String(raw.session || raw.session_id || '');
  if (!/^[A-Za-z0-9_.-]{1,64}$/.test(visitor) || !/^[A-Za-z0-9_.-]{1,64}$/.test(session)) return {error:'事件缺少访客或会话'};
  const propsIn = raw.props && typeof raw.props === 'object' ? Object.assign({}, raw.props) : {};
  if (propsIn.src === 'ops' || raw.src === 'ops') return {skip:true};
  delete propsIn.q;
  delete propsIn.phone;
  delete propsIn.wechat;
  delete propsIn.company;
  const props = {};
  TYPES[type].forEach(key => {
    if (propsIn[key] == null || propsIn[key] === '') return;
    if (key === 'q_len' || key === 'full' || key === 'part') props[key] = Number(propsIn[key]) || 0;
    else if (key === 'ok') props[key] = !!propsIn[key];
    else props[key] = clip(propsIn[key], key === 'path' ? 500 : 80);
  });
  let supplierId = raw.supplierId != null ? raw.supplierId : raw.supplier_id;
  if (supplierId == null || supplierId === '') supplierId = '';
  else {
    const n = Number(supplierId);
    supplierId = Number.isFinite(n) ? n : '';
  }
  const ms = Math.min(MS_CAP, Math.max(0, Number(raw.ms) || 0));
  return {
    event:{
      id:'e' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
      ts:isoLocal(new Date()),
      visitor, session, type,
      step:clip(raw.step || '', 40),
      ms, supplierId, props
    }
  };
}

function eventList(body) {
  if (Array.isArray(body)) return body;
  if (body && Array.isArray(body.events)) return body.events;
  if (body && body.type) return [body];
  return null;
}

function safeFile(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath.split('?')[0]); }
  catch (e) { return null; }
  if (decoded.indexOf('\0') >= 0) return null;
  const rel = decoded.replace(/^[/\\]+/, '');
  if (!rel) return path.join(ROOT, 'index.html');
  const parts = rel.split(/[/\\]/);
  if (parts.some(p => p === '..' || p === '.')) return null;
  const head = parts[0].toLowerCase();
  if (head === 'data' || head === 'server' || head === 'node_modules') return null;
  if (parts.some(p => p.startsWith('.'))) return null;
  const blocked = ['auth.json', 'leads.json', 'inquiries.json', 'events.jsonl', 'changes.json', 'ads.json', 'settings.json', 'suppliers.json', 'public-suppliers.json', 'en-catalog.json'];
  if (blocked.indexOf(parts[parts.length - 1].toLowerCase()) >= 0) return null;
  const full = path.resolve(ROOT, rel);
  const rootPrefix = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (full !== ROOT && full.indexOf(rootPrefix) !== 0) return null;
  return full;
}

function serveStatic(req, res, pathname) {
  let file = safeFile(pathname);
  if (!file) {
    send(res, 404, {ok:false, error:'没有这个文件'});
    return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    send(res, 404, {ok:false, error:'没有这个文件'});
    return;
  }
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext];
  if (!type) {
    send(res, 404, {ok:false, error:'没有这个文件'});
    return;
  }
  const buf = fs.readFileSync(file);
  res.writeHead(200, {
    'Content-Type':type,
    'Cache-Control':'no-store',
    'Content-Length':buf.length
  });
  res.end(buf);
}

async function handle(req, res, store, sessions, pub) {
  const host = 'http://' + (req.headers.host || '127.0.0.1');
  let url;
  try { url = new URL(req.url, host); }
  catch (e) { send(res, 400, {ok:false, error:'地址不正确'}); return; }
  let pathname = url.pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch (e) { send(res, 400, {ok:false, error:'地址不正确'}); return; }
  const method = req.method || 'GET';

  if (pathname === '/api/health' && method === 'GET') {
    send(res, 200, {ok:true, admin:true});
    return;
  }
  if (pathname === '/api/session' && method === 'GET') {
    send(res, 200, {ok:true, authed:!!sessionOf(req, sessions)});
    return;
  }
  if (pathname === '/data/suppliers.json' && method === 'GET') {
    send(res, 200, store.publicSuppliers());
    return;
  }

  const leadRoute = pathname.match(/^\/api\/leads\/([^/]+)\/(status|draft)$/);
  const inquiryRoute = pathname.match(/^\/api\/inquiries\/([^/]+)\/status$/);
  const isWrite = method === 'POST' || method === 'PUT';
  if (isWrite && !originOk(req)) {
    send(res, 403, {ok:false, error:'来源不正确'});
    return;
  }

  if (pathname === '/api/login' && method === 'POST') {
    const body = await readBody(req);
    const account = String(body.account || '').trim();
    const password = String(body.password || '');
    if (password.length > 128) {
      send(res, 401, {ok:false, error:'账号或密码不正确'});
      return;
    }
    const result = store.loginResult(account, password);
    if (!result.ok) {
      send(res, result.status, {ok:false, error:result.error});
      return;
    }
    const sid = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, {account:'admin', exp:Date.now() + SESSION_MS});
    send(res, 200, {ok:true, bootstrap:store.bootstrap()}, {'Set-Cookie':cookieHeader(sid, cookieSecure(req))});
    return;
  }

  if (pathname === '/api/logout' && method === 'POST') {
    const sid = cookies(req).sid;
    if (sid) sessions.delete(sid);
    send(res, 200, {ok:true}, {'Set-Cookie':cookieHeader('', cookieSecure(req))});
    return;
  }

  if (pathname === '/api/inquiry' && method === 'POST') {
    const type = String(req.headers['content-type'] || '');
    const form = type.includes('application/x-www-form-urlencoded');
    const body = await readBody(req, form);
    const cleaned = english.cleanInquiry(body, store.publicSuppliers());
    const origin = siteOrigin(req);
    if (cleaned.spam) {
      if (form) {
        res.writeHead(303, {Location:'/inquiry/sent', 'Cache-Control':'no-store'});
        res.end();
      } else send(res, 200, {ok:true, id:'E0'});
      return;
    }
    if (cleaned.error) {
      if (form) sendHtml(res, 400, english.quoteError(origin, cleaned.error), method);
      else send(res, 400, {ok:false, error:cleaned.error});
      return;
    }
    const saved = store.addInquiry(Object.assign({at:stamp()}, cleaned.value));
    console.log('英文询盘 ' + saved.id + ' ' + saved.company + (saved.makerName ? ' ' + saved.makerName : ''));
    await notify.send(pub.notifyUrl, pub.notifyFormat, notify.inquiryText(saved));
    if (form) {
      res.writeHead(303, {Location:'/inquiry/sent?id=' + saved.id, 'Cache-Control':'no-store'});
      res.end();
    } else send(res, 200, {ok:true, id:saved.id});
    return;
  }

  if (pathname === '/api/join' && method === 'POST') {
    const body = await readBody(req);
    const result = store.addLead(body);
    if (result.error) { send(res, 400, {ok:false, error:result.error}); return; }
    await notify.send(pub.notifyUrl, pub.notifyFormat, notify.leadText({
      id:result.id,
      company:body.company,
      person:body.person,
      phone:body.phone,
      cat:body.cat,
      area:body.area
    }));
    send(res, 200, {ok:true, id:result.id});
    return;
  }

  if (pathname === '/api/events' && method === 'POST') {
    if (sessionOf(req, sessions) || url.searchParams.get('src') === 'ops') {
      await readBody(req).catch(() => {});
      send(res, 200, {ok:true, stored:0});
      return;
    }
    const body = await readBody(req);
    const list = eventList(body);
    if (!list) { send(res, 400, {ok:false, error:'事件格式不正确'}); return; }
    const accepted = [];
    for (let i = 0; i < list.length; i++) {
      const item = normalizeEvent(list[i]);
      if (item.error) { send(res, 400, {ok:false, error:item.error}); return; }
      if (item.skip) continue;
      if (item.event) accepted.push(item.event);
    }
    store.appendEvents(accepted);
    send(res, 200, {ok:true, stored:accepted.length});
    return;
  }

  if (pathname === '/api/bootstrap' && method === 'GET') {
    if (!requireUser(req, res, sessions)) return;
    send(res, 200, store.bootstrap());
    return;
  }

  if (pathname === '/api/suppliers' && method === 'POST') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    const result = store.saveSupplier(body);
    if (result.missing) { send(res, 404, {ok:false, error:'没有这个厂家'}); return; }
    if (result.error) { send(res, 400, {ok:false, error:result.error}); return; }
    send(res, 200, {ok:true, diffs:result.diffs, bootstrap:store.bootstrap()});
    return;
  }

  if (inquiryRoute && method === 'POST') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    const result = store.setInquiryStatus(inquiryRoute[1], body.status);
    if (result.missing) { send(res, 404, {ok:false, error:'没有这条询盘'}); return; }
    if (result.error) { send(res, 400, {ok:false, error:result.error}); return; }
    send(res, 200, {ok:true, bootstrap:store.bootstrap()});
    return;
  }

  if (leadRoute && method === 'POST') {
    if (!requireUser(req, res, sessions)) return;
    const id = leadRoute[1];
    const body = await readBody(req);
    const result = leadRoute[2] === 'draft' ? store.draftFromLead(id) : store.setLeadStatus(id, body.status);
    if (result.missing) { send(res, 404, {ok:false, error:'没有这条线索'}); return; }
    if (result.error) { send(res, 400, {ok:false, error:result.error}); return; }
    const payload = {ok:true, bootstrap:store.bootstrap()};
    if (result.id != null) payload.id = result.id;
    send(res, 200, payload);
    return;
  }

  if (pathname === '/api/en-catalog/maker' && method === 'POST') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    const result = store.saveEnMaker(body);
    if (result.missing) { send(res, 404, {ok:false, error:'没有这家英文厂家'}); return; }
    if (result.error) { send(res, 400, {ok:false, error:result.error}); return; }
    english.setCatalog(store.enCatalog);
    send(res, 200, {ok:true, bootstrap:store.bootstrap()});
    return;
  }

  if (pathname === '/api/en-catalog/maker/remove' && method === 'POST') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    const result = store.removeEnMaker(String(body.slug || '').trim());
    if (result.missing) { send(res, 404, {ok:false, error:'没有这家英文厂家'}); return; }
    english.setCatalog(store.enCatalog);
    send(res, 200, {ok:true, bootstrap:store.bootstrap()});
    return;
  }

  if (pathname === '/api/en-catalog/pages' && method === 'POST') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    const result = store.saveEnPages(body);
    if (result.error) { send(res, 400, {ok:false, error:result.error}); return; }
    english.setCatalog(store.enCatalog);
    send(res, 200, {ok:true, bootstrap:store.bootstrap()});
    return;
  }

  if (pathname === '/api/ads' && method === 'PUT') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    store.setAds(body);
    send(res, 200, {ok:true, bootstrap:store.bootstrap()});
    return;
  }

  if (pathname === '/api/settings' && method === 'PUT') {
    if (!requireUser(req, res, sessions)) return;
    const body = await readBody(req);
    store.setSettings(body);
    send(res, 200, {ok:true, bootstrap:store.bootstrap()});
    return;
  }

  if (pathname.startsWith('/api/')) {
    send(res, 404, {ok:false, error:'没有这个接口'});
    return;
  }
  if ((pathname === '/admin/a.html') && (method === 'GET' || method === 'HEAD')) {
    res.writeHead(302, {Location:'/admin', 'Cache-Control':'no-store'});
    res.end();
    return;
  }
  if (method !== 'GET' && method !== 'HEAD') {
    send(res, 405, {ok:false, error:'方法不正确'});
    return;
  }
  const origin = siteOrigin(req);
  const bare = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (bare !== pathname && (bare === '/zh' || bare === '/privacy' || bare === '/inquiry/sent' || bare.startsWith('/machines/') || bare.startsWith('/makers/'))) {
    res.writeHead(301, {Location:bare, 'Cache-Control':'no-store'});
    res.end();
    return;
  }
  if (pathname === '/index.html') {
    res.writeHead(302, {Location:'/zh', 'Cache-Control':'no-store'});
    res.end();
    return;
  }
  if (pathname === '/zh') {
    const raw = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    sendHtml(res, 200, fillChinese(raw, pub), method);
    return;
  }
  const pubs = store.publicSuppliers();
  if (pathname === '/sitemap.xml') {
    const xml = english.sitemap(origin, pubs, pub.index);
    const buf = Buffer.from(xml);
    res.writeHead(200, {'Content-Type':'application/xml; charset=utf-8', 'Cache-Control':'no-store', 'Content-Length':buf.length});
    res.end(method === 'HEAD' ? undefined : buf);
    return;
  }
  if (pathname === '/robots.txt') {
    const text = english.robots(origin, pub.index);
    const buf = Buffer.from(text);
    res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store', 'Content-Length':buf.length});
    res.end(method === 'HEAD' ? undefined : buf);
    return;
  }
  let html = null;
  let found = false;
  if (pathname === '/') { html = english.home(origin, pubs, pub.index); found = true; }
  else if (pathname === '/privacy') { html = english.privacy(origin, pub.index); found = true; }
  else if (pathname === '/inquiry/sent') { html = english.sent(origin, url.searchParams.get('id') || ''); found = true; }
  else {
    const cat = pathname.match(/^\/machines\/([a-z0-9-]+)$/);
    const mk = pathname.match(/^\/makers\/([a-z0-9-]+)$/);
    if (cat) { html = english.categoryPage(cat[1], origin, pubs, pub.index); found = true; }
    else if (mk) { html = english.makerPage(mk[1], origin, pubs, pub.index); found = true; }
  }
  if (found) {
    sendHtml(res, html ? 200 : 404, html || english.missing(origin), method);
    return;
  }
  serveStatic(req, res, pathname);
}

function createServer(opts) {
  opts = opts || {};
  const store = open(opts.dataDir, {password:opts.password});
  english.setCatalog(store.enCatalog);
  const sessions = new Map();
  const pub = publishContext(opts);
  const server = http.createServer((req, res) => {
    handle(req, res, store, sessions, pub).catch(err => {
      if (res.headersSent || res.writableEnded) return;
      const status = err.status || 500;
      if (status >= 500) console.error(err);
      const error = status === 400 ? '请求格式不正确' : status === 413 ? '请求太大' : '服务器错误';
      send(res, status, {ok:false, error});
    });
  });
  server.store = store;
  return server;
}

if (require.main === module) {
  const problem = launchError();
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 8787;
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    console.log('http://127.0.0.1:' + port + '/');
    console.log('http://127.0.0.1:' + port + '/zh');
    console.log('http://127.0.0.1:' + port + '/admin');
    if (!process.env.SITE_ORIGIN && !process.env.ADMIN_PASSWORD) console.log('未设置 ADMIN_PASSWORD，本机默认密码是 123456。只写在这条日志里。');
    console.log(process.env.EN_INDEX === '1' ? '英文站允许收录' : '英文站暂不收录，确认 6 家后再设 EN_INDEX=1');
    console.log(process.env.NOTIFY_URL ? '询盘和入驻会通知运营' : '未设置 NOTIFY_URL，询盘只进后台');
  });
}

module.exports = {createServer, fillChinese, launchError};
