'use strict';

const CATS = ['冷镦/成型设备','搓丝/滚丝设备','热处理线','表面处理线','检测分选设备','包装计数设备','送料/上下料自动化','二次加工设备'];
const AREAS = ['浙江(海盐/温州)','河北(永年)','广东(东莞)','江苏(昆山)','上海','其他'];
const BASE_YEAR = 2026;

function pad3(arr, blank) {
  const a = (arr || []).map(x => Object.assign({}, blank, x));
  while (a.length < 3) a.push(Object.assign({}, blank));
  return a.slice(0, 3);
}

function norm(s) {
  s = s || {};
  const prods = pad3(s.prods, {name:'', spec:''}).map(p => ({name:p.name || '', spec:p.spec || ''}));
  const cases = pad3(s.cases, {t:'', yrs:'', cb:false}).map(c => ({t:c.t || '', yrs:c.yrs === 0 ? '0' : (c.yrs || ''), cb:!!c.cb}));
  const expo = pad3(s.expo, {name:'', year:'', booth:''}).map(e => ({name:e.name || '', year:e.year || '', booth:e.booth || ''}));
  const ser = [0, 1, 2].map(i => (s.ser || [])[i] || '');
  return {
    id:s.id, status:s.status === 'published' ? 'published' : 'draft', name:s.name || '', area:String(s.area || '').trim(), cats:(s.cats || []).slice(),
    years:Number(s.years) || 0, staff:Number(s.staff) || 0, lv:Number(s.lv) || 0, vat:s.vat || '', intro:s.intro || '',
    dl:{lead:s.dl && s.dl.lead || '', warranty:s.dl && s.dl.warranty || '', resp:s.dl && s.dl.resp || '', trial:s.dl && s.dl.trial || '', pay:s.dl && s.dl.pay || '', install:s.dl && s.dl.install || ''},
    ser, prods, cases, expo,
    contact:{person:s.contact && s.contact.person || '', phone:s.contact && s.contact.phone || '', wechat:s.contact && s.contact.wechat || ''},
    video:{title:s.video && s.video.title || '', dur:s.video && s.video.dur || '', url:s.video && s.video.url || ''}
  };
}

function prepare(next) {
  const clean = norm(next);
  clean.prods = clean.prods.filter(p => p.name || p.spec);
  clean.cases = clean.cases.filter(c => c.t);
  clean.expo = clean.expo.filter(e => e.name);
  clean.ser = clean.ser.filter(Boolean);
  return clean;
}

function lvName(lv) {
  return {0:'未经平台核验', 1:'工商核验', 2:'实地认证'}[Number(lv)] || '未经平台核验';
}

function flat(s) {
  const n = norm(s);
  const o = {};
  const put = (field, label, val) => { o[field] = {label, val:val == null ? '' : String(val)}; };
  put('status', '上架状态', n.status === 'published' ? '已上架' : '草稿');
  put('name', '公司名称', n.name);
  put('area', '所在地', n.area);
  put('cats', '设备类型', n.cats.join('、'));
  put('years', '成立年数', n.years);
  put('staff', '人数', n.staff);
  put('lv', '认证等级', lvName(n.lv));
  put('vat', '最近核验月份', n.vat);
  put('intro', '简介', n.intro);
  put('dl.lead', '标准交期', n.dl.lead);
  put('dl.warranty', '质保期', n.dl.warranty);
  put('dl.resp', '售后响应', n.dl.resp);
  put('dl.trial', '试机 / 打样', n.dl.trial);
  put('dl.pay', '付款方式', n.dl.pay);
  put('dl.install', '安装调试', n.dl.install);
  n.ser.forEach((v, i) => put('ser.' + i, '服务标签 ' + (i + 1), v));
  n.prods.forEach((p, i) => {
    put('prods.' + i + '.name', '产品 ' + (i + 1) + ' 名称', p.name);
    put('prods.' + i + '.spec', '产品 ' + (i + 1) + ' 参数', p.spec);
  });
  n.cases.forEach((c, i) => {
    put('cases.' + i + '.t', '案例 ' + (i + 1), c.t);
    put('cases.' + i + '.yrs', '案例 ' + (i + 1) + ' 运行年数', c.yrs);
    put('cases.' + i + '.cb', '案例 ' + (i + 1) + ' 可回访', c.cb ? '是' : '否');
  });
  n.expo.forEach((e, i) => {
    put('expo.' + i + '.name', '参展 ' + (i + 1) + ' 名称', e.name);
    put('expo.' + i + '.year', '参展 ' + (i + 1) + ' 年份', e.year);
    put('expo.' + i + '.booth', '参展 ' + (i + 1) + ' 展位', e.booth);
  });
  put('contact.person', '联系人', n.contact.person);
  put('contact.phone', '电话', n.contact.phone);
  put('contact.wechat', '微信号', n.contact.wechat);
  put('video.title', '视频标题', n.video.title);
  put('video.dur', '视频时长', n.video.dur);
  put('video.url', '视频地址', n.video.url);
  return o;
}

function areaOk(area) {
  return /^[\u4e00-\u9fff]{2,8}$/.test(String(area || '').trim());
}

function validate(s) {
  if (!s.name) return '请填写公司名称';
  if (s.status !== 'published') return '';
  if (!s.area) return '上架前请填写所在地';
  if (!areaOk(s.area)) return '所在地请写省和城市，如浙江宁波';
  if (!s.cats.length) return '上架前请选择设备类型';
  if (!s.intro) return '上架前请填写简介';
  if (!s.prods[0] || !s.prods[0].name) return '上架前请填写产品 1 名称';
  if (!s.contact.person) return '上架前请填写联系人';
  if ((s.contact.phone || '').replace(/\D/g, '').length < 8) return '上架前请填写电话，至少 8 位数字';
  if (Number(s.lv) > 0 && !/^\d{4}-\d{2}$/.test(s.vat || '')) return '认证等级大于 0 时请填写最近核验月份';
  return '';
}

function diffSuppliers(prev, next) {
  const A = flat(prev || {id:next.id, name:'', status:'draft'});
  const B = flat(next);
  const diffs = [];
  Object.keys(B).forEach(k => {
    if (!A[k] || A[k].val !== B[k].val) diffs.push({field:k, label:B[k].label, before:A[k] ? A[k].val : '', after:B[k].val});
  });
  return diffs;
}

function splitProd(p) {
  const parts = String(p || '').split(/\||｜/);
  return {name:(parts[0] || '').trim(), spec:(parts.slice(1).join('|') || '').trim()};
}

function draftSupplier(lead, id) {
  let years = 0;
  let staff = 0;
  const ym = String(lead.scale || '').match(/(\d{4})\s*年/);
  const sm = String(lead.scale || '').match(/(\d+)\s*人/);
  if (ym) years = Math.max(0, BASE_YEAR - Number(ym[1]));
  if (sm) staff = Number(sm[1]);
  return prepare({
    id, status:'draft', name:lead.company, area:lead.area, cats:lead.cat ? [lead.cat] : [],
    years, staff, lv:0, vat:'', intro:lead.intro,
    dl:{lead:lead.leadTime || '', warranty:lead.warranty || '', resp:lead.resp || '', trial:'', pay:'', install:''},
    prods:[splitProd(lead.prod1), splitProd(lead.prod2), splitProd(lead.prod3)].filter(p => p.name),
    cases:lead.cases ? [{t:String(lead.cases).split('\n')[0], yrs:'', cb:false}] : [],
    contact:{person:lead.person, phone:lead.phone, wechat:lead.wechat || ''}
  });
}

function toPublic(s) {
  return {
    id:s.id, name:s.name, area:s.area, cats:s.cats, years:s.years, staff:s.staff,
    lv:s.lv, vat:s.vat, intro:s.intro, dl:s.dl, ser:s.ser, prods:s.prods,
    cases:s.cases, expo:s.expo, contact:s.contact, video:s.video
  };
}

function expo2026(s) {
  return (s.expo || []).filter(e => Number(e.year) === BASE_YEAR).length;
}

function sortPublic(list) {
  return list.slice().sort((a, b) => (Number(b.lv) - Number(a.lv)) || (expo2026(b) - expo2026(a)) || (Number(a.id) - Number(b.id)));
}

function str(v, max) {
  const s = v == null ? '' : String(v);
  return max ? s.slice(0, max) : s;
}

function defaultAds() {
  return {
    master:false,
    feed:{on:false, every:'5', advertiser:'', title:'', body:'', link:'', start:'', end:'', spend:'0'},
    pin:{on:false, supplierId:'', start:'', end:'', spend:'0'},
    sponsor:{on:false, brand:'', link:'', start:'', end:'', spend:'0'}
  };
}

function normAds(input) {
  const d = defaultAds();
  const src = input || {};
  d.master = !!src.master;
  ['feed', 'pin', 'sponsor'].forEach(k => {
    const s = src[k] || {};
    d[k].on = !!s.on;
    d[k].start = str(s.start, 10);
    d[k].end = str(s.end, 10);
    d[k].spend = String(Math.max(0, Number(s.spend) || 0));
  });
  const every = String(src.feed && src.feed.every);
  d.feed.every = (every === '3' || every === '5' || every === '8') ? every : '5';
  d.feed.advertiser = str(src.feed && src.feed.advertiser, 80);
  d.feed.title = str(src.feed && src.feed.title, 80);
  d.feed.body = str(src.feed && src.feed.body, 200);
  d.feed.link = str(src.feed && src.feed.link, 400);
  const pin = src.pin || {};
  const pinId = pin.supplierId != null && pin.supplierId !== '' ? pin.supplierId : pin.supplier_id;
  d.pin.supplierId = pinId == null ? '' : str(pinId, 20);
  d.sponsor.brand = Array.from(str(src.sponsor && src.sponsor.brand)).slice(0, 12).join('');
  d.sponsor.link = str(src.sponsor && src.sponsor.link, 400);
  return d;
}

function defaultSettings() {
  return {spend:{today:0, d7:0, d14:0}, value:200};
}

function normSettings(input) {
  const base = defaultSettings();
  const src = input || {};
  const spend = src.spend || {};
  ['today', 'd7', 'd14'].forEach(k => {
    if (Object.prototype.hasOwnProperty.call(spend, k)) base.spend[k] = Math.max(0, Number(spend[k]) || 0);
  });
  if (src.value != null) base.value = Math.max(0, Number(src.value) || 0);
  return base;
}

function digits(s) {
  return String(s || '').replace(/\D/g, '');
}

function joinError(body) {
  body = body || {};
  if (!String(body.company || '').trim()) return '请填写公司名称';
  if (CATS.indexOf(body.cat) < 0) return '请选择设备类型';
  if (!areaOk(body.area)) return '请填写所在地，如浙江宁波';
  if (!String(body.intro || '').trim()) return '请填写简介';
  if (!String(body.prod1 || '').trim()) return '请填写产品 1';
  if (!String(body.person || '').trim()) return '请填写联系人';
  if (digits(body.phone).length < 8) return '请填写电话，至少 8 位数字';
  const consent = body.consent;
  const ok = consent === true || consent === 'true' || consent === '1' || consent === 'on' || consent === 'yes' || consent === '是';
  if (!ok) return '需要同意公开';
  return '';
}

function leadFromJoin(body, id, time) {
  const text = k => String(body[k] == null ? '' : body[k]).trim();
  return {
    id, status:'pending', time, company:text('company'), cat:body.cat, area:text('area'), intro:text('intro'),
    prod1:text('prod1'), prod2:text('prod2'), prod3:text('prod3'),
    person:text('person'), phone:text('phone'), wechat:text('wechat'),
    scale:text('scale'), cases:text('cases'), expo:text('expo'),
    leadTime:text('leadTime') || text('lead'), warranty:text('warranty'), resp:text('resp'),
    consent:true
  };
}

module.exports = {
  CATS, AREAS, BASE_YEAR, norm, prepare, flat, validate, diffSuppliers, draftSupplier,
  toPublic, sortPublic, defaultAds, normAds, defaultSettings, normSettings, joinError, leadFromJoin
};
