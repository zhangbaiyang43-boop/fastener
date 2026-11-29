'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const rules = require('./rules');
const metrics = require('./metrics');
const enCatalog = require('./en-catalog');

const SCRYPT = {N:16384, r:8, p:1, maxmem:64 * 1024 * 1024};
const KEYLEN = 64;

function stamp(d) {
  d = d || new Date();
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

function isoLocal(d) {
  d = d || new Date();
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

function atomicWrite(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  try {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.writeFileSync(file, text);
    try { fs.unlinkSync(tmp); } catch (ignore) {}
  }
}

function writeJson(file, data) {
  atomicWrite(file, JSON.stringify(data, null, 2));
}

function readJson(file) {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error('无法读取 ' + file + '：' + e.message);
  }
}

function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, KEYLEN, SCRYPT);
  return {salt:salt.toString('hex'), hash:hash.toString('hex')};
}

function checkPassword(password, auth) {
  let hash;
  try {
    hash = crypto.scryptSync(String(password), Buffer.from(auth.salt, 'hex'), KEYLEN, SCRYPT);
  } catch (e) {
    return false;
  }
  const stored = Buffer.from(auth.hash, 'hex');
  if (stored.length !== hash.length) return false;
  return crypto.timingSafeEqual(hash, stored);
}

function readEvents(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  if (!text.trim()) return [];
  const out = [];
  const lines = text.split(/\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      out.push(JSON.parse(line));
    } catch (e) {
      throw new Error('无法读取 ' + file + ' 第 ' + (i + 1) + ' 行：' + e.message);
    }
  }
  return out;
}

function nextSupplierId(list) {
  return list.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1;
}

function nextLeadId(list) {
  let n = 0;
  list.forEach(l => {
    const m = /^L(\d+)$/.exec(l.id || '');
    if (m) n = Math.max(n, Number(m[1]));
  });
  return 'L' + (n + 1);
}

function open(dataDir, opts) {
  opts = opts || {};
  const dir = dataDir || process.env.DATA_DIR || path.join(__dirname, '..', 'data', 'runtime');
  fs.mkdirSync(dir, {recursive:true});
  const files = {
    suppliers:path.join(dir, 'suppliers.json'),
    publicSuppliers:path.join(dir, 'public-suppliers.json'),
    leads:path.join(dir, 'leads.json'),
    inquiries:path.join(dir, 'inquiries.json'),
    changes:path.join(dir, 'changes.json'),
    ads:path.join(dir, 'ads.json'),
    settings:path.join(dir, 'settings.json'),
    events:path.join(dir, 'events.jsonl'),
    auth:path.join(dir, 'auth.json'),
    enCatalog:path.join(dir, 'en-catalog.json')
  };

  let suppliers = readJson(files.suppliers);
  let leads = readJson(files.leads);
  let inquiries = readJson(files.inquiries);
  let changes = readJson(files.changes);
  let ads = readJson(files.ads);
  let settings = readJson(files.settings);
  let auth = readJson(files.auth);
  if (suppliers == null) { suppliers = []; writeJson(files.suppliers, suppliers); }
  if (leads == null) { leads = []; writeJson(files.leads, leads); }
  if (inquiries == null) { inquiries = []; writeJson(files.inquiries, inquiries); }
  if (changes == null) { changes = []; writeJson(files.changes, changes); }
  if (ads == null) { ads = rules.defaultAds(); writeJson(files.ads, ads); }
  if (settings == null) { settings = rules.defaultSettings(); writeJson(files.settings, settings); }
  if (!Array.isArray(suppliers) || !Array.isArray(leads) || !Array.isArray(inquiries) || !Array.isArray(changes)) {
    throw new Error('数据文件格式不正确：' + dir);
  }
  ads = rules.normAds(ads);
  settings = rules.normSettings(settings);
  const given = opts.password || process.env.ADMIN_PASSWORD || '';
  if (auth == null) {
    const hashed = hashPassword(given || '123456');
    auth = {account:'admin', salt:hashed.salt, hash:hashed.hash, fails:0, lockedUntil:0};
    writeJson(files.auth, auth);
  } else if (given && !checkPassword(given, auth)) {
    const hashed = hashPassword(given);
    auth.salt = hashed.salt;
    auth.hash = hashed.hash;
    auth.fails = 0;
    auth.lockedUntil = 0;
    writeJson(files.auth, auth);
  }
  if (!auth.salt || !auth.hash) throw new Error('无法读取 ' + files.auth + '：缺少密码哈希');
  const events = readEvents(files.events);
  if (!fs.existsSync(files.events)) fs.writeFileSync(files.events, '');
  let englishCatalog = readJson(files.enCatalog);
  if (englishCatalog == null) {
    englishCatalog = enCatalog.loadSeed();
    writeJson(files.enCatalog, englishCatalog);
  }
  englishCatalog = enCatalog.assertShape(englishCatalog);

  const store = {dir, files, suppliers, leads, inquiries, changes, ads, settings, auth, events, enCatalog:englishCatalog};

  store.rewritePublic = function () {
    const published = rules.sortPublic(store.suppliers.filter(s => s.status === 'published').map(rules.toPublic));
    writeJson(files.publicSuppliers, published);
    return published;
  };
  if (readJson(files.publicSuppliers) == null) store.rewritePublic();

  store.publicSuppliers = function () {
    const cached = readJson(files.publicSuppliers);
    if (Array.isArray(cached)) return cached;
    return store.rewritePublic();
  };

  function saveAuth() { writeJson(files.auth, store.auth); }
  function saveSuppliers() { writeJson(files.suppliers, store.suppliers); store.rewritePublic(); }
  function saveLeads() { writeJson(files.leads, store.leads); }
  function saveInquiries() { writeJson(files.inquiries, store.inquiries); }
  function saveEnCatalog() { writeJson(files.enCatalog, store.enCatalog); }
  function nextInquiryId() {
    let n = 0;
    store.inquiries.forEach(row => {
      const m = /^E(\d+)$/.exec(row.id || '');
      if (m) n = Math.max(n, Number(m[1]));
    });
    return 'E' + (n + 1);
  }
  function saveChanges() { writeJson(files.changes, store.changes); }
  function saveAds() { writeJson(files.ads, store.ads); }
  function saveSettings() { writeJson(files.settings, store.settings); }

  store.checkPassword = function (password) {
    return checkPassword(password, store.auth);
  };

  store.loginResult = function (account, password) {
    const now = Date.now();
    if (store.auth.lockedUntil && store.auth.lockedUntil > now) {
      return {ok:false, status:429, error:'已锁定 10 分钟'};
    }
    if (store.auth.lockedUntil && store.auth.lockedUntil <= now) {
      store.auth.lockedUntil = 0;
      store.auth.fails = 0;
    }
    const match = store.checkPassword(password) && account === 'admin';
    if (!match) {
      store.auth.fails = (Number(store.auth.fails) || 0) + 1;
      if (store.auth.fails >= 5) {
        store.auth.lockedUntil = now + 10 * 60 * 1000;
        saveAuth();
        return {ok:false, status:429, error:'已锁定 10 分钟'};
      }
      saveAuth();
      return {ok:false, status:401, error:'账号或密码不正确'};
    }
    store.auth.fails = 0;
    store.auth.lockedUntil = 0;
    saveAuth();
    return {ok:true};
  };

  store.saveSupplier = function (body) {
    const id = Number(body && body.id);
    const prev = store.suppliers.find(s => Number(s.id) === id);
    if (!prev) return {missing:true};
    const clean = rules.prepare(body);
    clean.id = prev.id;
    const err = rules.validate(clean);
    if (err) return {error:err};
    const diffs = rules.diffSuppliers(prev, clean);
    const i = store.suppliers.findIndex(s => Number(s.id) === id);
    store.suppliers[i] = clean;
    if (diffs.length) {
      const at = stamp();
      diffs.forEach(d => store.changes.unshift({
        at, supplierId:clean.id, name:clean.name, field:d.field, label:d.label, before:d.before, after:d.after
      }));
      saveChanges();
    }
    saveSuppliers();
    return {ok:true, diffs};
  };

  store.setLeadStatus = function (id, status) {
    const lead = store.leads.find(l => l.id === id);
    if (!lead) return {missing:true};
    if (status === 'drafted') return {ok:true};
    if (status !== 'pending' && status !== 'contacted' && status !== 'rejected') return {error:'状态不正确'};
    lead.status = status;
    saveLeads();
    return {ok:true};
  };

  store.draftFromLead = function (id) {
    const lead = store.leads.find(l => l.id === id);
    if (!lead) return {missing:true};
    if (lead.supplierId) return {ok:true, id:lead.supplierId};
    const idn = nextSupplierId(store.suppliers);
    const sup = rules.draftSupplier(lead, idn);
    store.suppliers.unshift(sup);
    lead.status = 'drafted';
    lead.supplierId = idn;
    store.changes.unshift({
      at:stamp(), supplierId:idn, name:sup.name, field:'status', label:'上架状态', before:'', after:'由线索 ' + lead.id + ' 生成草稿'
    });
    saveSuppliers();
    saveLeads();
    saveChanges();
    return {ok:true, id:idn};
  };

  store.setAds = function (body) {
    store.ads = rules.normAds(body);
    saveAds();
    return {ok:true};
  };

  store.setSettings = function (body) {
    store.settings = rules.normSettings(body);
    saveSettings();
    return {ok:true};
  };

  store.addInquiry = function (row) {
    const inquiry = Object.assign({id:nextInquiryId(), status:'new'}, row);
    store.inquiries.unshift(inquiry);
    saveInquiries();
    return inquiry;
  };

  store.setInquiryStatus = function (id, status) {
    const row = store.inquiries.find(q => q.id === id);
    if (!row) return {missing:true};
    if (status !== 'new' && status !== 'contacted' && status !== 'closed') return {error:'状态不正确'};
    row.status = status;
    saveInquiries();
    return {ok:true};
  };

  store.addLead = function (body) {
    const err = rules.joinError(body);
    if (err) return {error:err};
    const id = nextLeadId(store.leads);
    const lead = rules.leadFromJoin(body, id, stamp());
    store.leads.unshift(lead);
    saveLeads();
    return {ok:true, id};
  };

  store.appendEvents = function (list) {
    if (!list.length) return;
    const lines = list.map(e => JSON.stringify(e)).join('\n') + '\n';
    fs.appendFileSync(files.events, lines);
    list.forEach(e => store.events.push(e));
  };

  store.saveEnMaker = function (body) {
    const result = enCatalog.normMaker(body, store.enCatalog);
    if (result.error) return result;
    const value = result.value;
    const original = String(body.originalSlug == null ? '' : body.originalSlug).trim();
    const makers = store.enCatalog.makers;
    if (original) {
      const idx = makers.findIndex(m => m.slug === original);
      if (idx < 0) return {missing:true};
      if (value.slug !== original && makers.some(m => m.slug === value.slug)) return {error:'这个英文网址已经有厂家'};
      makers[idx] = value;
    } else if (makers.some(m => m.slug === value.slug)) {
      return {error:'这个英文网址已经有厂家'};
    } else makers.push(value);
    saveEnCatalog();
    return {ok:true};
  };

  store.removeEnMaker = function (slug) {
    const idx = store.enCatalog.makers.findIndex(m => m.slug === slug);
    if (idx < 0) return {missing:true};
    store.enCatalog.makers.splice(idx, 1);
    saveEnCatalog();
    return {ok:true};
  };

  store.saveEnPages = function (body) {
    const result = enCatalog.normPages(body, store.enCatalog);
    if (result.error) return result;
    store.enCatalog = result.value;
    saveEnCatalog();
    return {ok:true};
  };

  store.bootstrap = function (now) {
    now = now || new Date();
    const built = metrics.summarize(store.events, now);
    const summary = {};
    const sessions = {};
    ['today', 'd7', 'd14'].forEach(k => {
      const part = Object.assign({}, built[k]);
      sessions[k] = part.sessions;
      delete part.sessions;
      summary[k] = part;
    });
    return {
      suppliers:store.suppliers,
      leads:store.leads,
      inquiries:store.inquiries,
      enCatalog:store.enCatalog,
      changes:store.changes.slice(0, 500),
      ads:store.ads,
      spend:store.settings.spend,
      value:store.settings.value,
      summary,
      events:metrics.viewEvents(store.events, now),
      sessions
    };
  };

  return store;
}

module.exports = {open, stamp, isoLocal, hashPassword, checkPassword};
