'use strict';

const STEP_NAMES = {
  home:'首页', filter:'筛选', search:'筛选', hall:'展厅', hall_delivery:'交付与售后', hall_video:'视频',
  hall_product:'产品', hall_case:'案例', hall_expo:'参展', hall_contact:'联系方式',
  share:'分享', join:'入驻表单', join_success:'提交成功'
};

const STAY_STEPS = [
  ['home', '首页'], ['filter', '筛选'], ['hall', '展厅'], ['hall_delivery', '交付与售后'],
  ['hall_video', '视频'], ['hall_product', '产品'], ['hall_case', '案例'], ['hall_expo', '参展'],
  ['hall_contact', '联系方式'], ['share', '分享'], ['join', '入驻表单'], ['join_success', '提交成功']
];

const HALL_STEPS = {hall:1, hall_delivery:1, hall_video:1, hall_product:1, hall_case:1, hall_expo:1};

const DROP_META = [
  ['home', '首页离开', '没有搜索、没有筛选、没有点进展厅'],
  ['intent', '筛选后离开', '搜过或筛过，但没有点进展厅'],
  ['hall', '展厅内未联系', '打开了展厅，没有拨打也没有复制微信'],
  ['hall_contact', '看到联系方式仍离开', '联系方式进入过屏幕，仍未点击'],
  ['join', '入驻表单放弃', '打开了入驻，没有提交成功']
];

const DROP_RESULT = {
  home:'首页流失', intent:'筛选后离开', hall:'展厅内未联系', hall_contact:'看到联系方式，未点击', join:'未提交'
};

function daysAgo(ts, now) {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return 9999;
  const n = now || new Date();
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  return Math.round((b - a) / 86400000);
}

function fmtTs(ts) {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '';
  const p = n => String(n).padStart(2, '0');
  return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function lastStep(list) {
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (e.type !== 'session_end') continue;
    if (e.props && e.props.last_step) return String(e.props.last_step);
    return e.step || '';
  }
  return '';
}

function dropBucket(last) {
  if (last === 'home') return 'home';
  if (last === 'filter' || last === 'search') return 'intent';
  if (HALL_STEPS[last]) return 'hall';
  if (last === 'hall_contact') return 'hall_contact';
  if (last === 'join') return 'join';
  return null;
}

function isDone(last) {
  return last === 'contact_call' || last === 'contact_wechat' || last === 'join_submit' || last === 'join_success';
}

function sessionPath(list) {
  const end = list.filter(e => e.type === 'session_end').pop();
  if (end && end.props && end.props.path) return String(end.props.path).slice(0, 500);
  const stays = list.filter(e => e.type === 'stay');
  if (stays.length) {
    return stays.map(e => {
      const name = STEP_NAMES[e.step] || e.step || '步骤';
      const sec = Math.round((Number(e.ms) || 0) / 1000);
      return sec ? name + ' ' + sec + ' 秒' : name;
    }).join(' → ');
  }
  const last = lastStep(list);
  return STEP_NAMES[last] || last || '—';
}

function reachedOf(list) {
  return {
    home:list.some(e => e.type === 'view'),
    intent:list.some(e => e.type === 'search' || e.type === 'tap_filter' || e.step === 'filter'),
    hall:list.some(e => e.type === 'open_card' || HALL_STEPS[e.step] || e.step === 'hall_contact' || e.type === 'contact_call' || e.type === 'contact_wechat'),
    hall_contact:list.some(e => e.step === 'hall_contact' || e.type === 'contact_call' || e.type === 'contact_wechat'),
    join:list.some(e => e.type === 'join_click' || e.type === 'join_submit' || e.step === 'join' || e.step === 'join_success')
  };
}

function summarizeWindow(all, now, maxDays) {
  const ev = all.filter(e => {
    const d = daysAgo(e.ts, now);
    return d >= 0 && d <= maxDays;
  });
  const uniq = pred => {
    const s = new Set();
    ev.forEach(e => { if (pred(e) && e.visitor) s.add(e.visitor); });
    return s;
  };
  const viewSet = uniq(e => e.type === 'view');
  const hallSet = uniq(e => e.type === 'open_card');
  const intentSet = uniq(e => e.type === 'search' || e.type === 'tap_filter');
  const contactSet = uniq(e => e.type === 'contact_call' || e.type === 'contact_wechat');
  const joinClickSet = uniq(e => e.type === 'join_click');
  const count = pred => ev.reduce((n, e) => n + (pred(e) ? 1 : 0), 0);

  const bySets = {};
  ev.forEach(e => {
    if (e.supplierId == null || e.supplierId === '') return;
    const k = String(e.supplierId);
    if (!bySets[k]) bySets[k] = {hall:new Set(), contact:new Set()};
    if (e.type === 'open_card') bySets[k].hall.add(e.visitor);
    if (e.type === 'contact_call' || e.type === 'contact_wechat') bySets[k].contact.add(e.visitor);
  });
  const bySupplier = {};
  Object.keys(bySets).forEach(k => {
    bySupplier[k] = {hall:bySets[k].hall.size, contact:bySets[k].contact.size};
  });

  const groups = new Map();
  ev.forEach(e => {
    if (!e.session) return;
    if (!groups.has(e.session)) groups.set(e.session, []);
    groups.get(e.session).push(e);
  });
  const arrive = {home:0, intent:0, hall:0, hall_contact:0, join:0};
  const lost = {home:0, intent:0, hall:0, hall_contact:0, join:0};
  const rows = {home:[], intent:[], hall:[], hall_contact:[], join:[]};
  groups.forEach(list => {
    list.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
    const reached = reachedOf(list);
    const end = list.some(e => e.type === 'session_end');
    const last = lastStep(list);
    if (end && !isDone(last)) {
      const bucket = dropBucket(last);
      if (bucket) {
        reached[bucket] = true;
        lost[bucket] += 1;
        if (rows[bucket].length < 100) {
          const head = list[0];
          rows[bucket].push({
            visitor:head.visitor || '',
            session:head.session || '',
            path:sessionPath(list),
            last:last,
            result:DROP_RESULT[bucket] || ''
          });
        }
      }
    }
    Object.keys(arrive).forEach(k => { if (reached[k]) arrive[k] += 1; });
  });

  const stay = [];
  STAY_STEPS.forEach(pair => {
    const rowsStay = ev.filter(e => e.type === 'stay' && e.step === pair[0]);
    if (!rowsStay.length) return;
    const people = new Set(rowsStay.map(e => e.visitor).filter(Boolean));
    const sum = rowsStay.reduce((n, e) => n + (Number(e.ms) || 0), 0);
    stay.push({id:pair[0], name:pair[1], sec:round1(sum / rowsStay.length / 1000), uv:people.size});
  });
  if (!stay.length) stay.push({id:'home', name:'首页', sec:0, uv:0});

  return {
    uv:viewSet.size,
    pv:count(e => e.type === 'view'),
    hallUv:hallSet.size,
    hallPv:count(e => e.type === 'open_card'),
    intentUv:intentSet.size,
    contactUv:contactSet.size,
    contactPv:count(e => e.type === 'contact_call' || e.type === 'contact_wechat'),
    joinClickUv:joinClickSet.size,
    joinSubmit:count(e => e.type === 'join_submit'),
    funnel:[
      {id:'view', name:'打开首页', uv:viewSet.size},
      {id:'intent', name:'搜索或筛选', uv:intentSet.size},
      {id:'hall', name:'打开展厅', uv:hallSet.size},
      {id:'contact', name:'拨打或复制微信', uv:contactSet.size}
    ],
    stay,
    drops:DROP_META.map(m => ({id:m[0], name:m[1], arrive:arrive[m[0]], lost:lost[m[0]], note:m[2]})),
    bySupplier,
    sessions:rows
  };
}

function summarize(all, now) {
  now = now || new Date();
  const today = summarizeWindow(all, now, 0);
  const d7 = summarizeWindow(all, now, 6);
  const d14 = summarizeWindow(all, now, 13);
  return {today, d7, d14};
}

function viewEvents(all, now) {
  now = now || new Date();
  return all.filter(e => {
    const d = daysAgo(e.ts, now);
    return d >= 0 && d <= 13;
  }).sort((a, b) => String(b.ts).localeCompare(String(a.ts))).slice(0, 500).map(e => ({
    id:e.id,
    ts:fmtTs(e.ts),
    daysAgo:daysAgo(e.ts, now),
    visitor:e.visitor,
    session:e.session,
    type:e.type,
    step:e.step,
    ms:e.ms,
    supplierId:e.supplierId || '',
    props:e.props || {}
  }));
}

module.exports = {daysAgo, fmtTs, summarize, viewEvents};
