/* The schedule exhibit on homebase.html. The functions in E are copied unchanged from EveryOften's own engine.js. */
(function(){
"use strict";
var E=(function(){
  var REC_TYPES = { daily: 1, weekdays: 1, every: 1, perWeek: 1, monthly: 1, flexible: 1 };
  var PAUSE_SEARCH = 3700;
  function pad(n) { return String(n).padStart(2, "0"); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / 864e5); }
  function weekStart(s) { var d = parse(s); var w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); }
  function isISODate(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parse(s)) === s; }
  function validRec(r) {
    if (!r || typeof r !== "object" || !REC_TYPES[r.type]) return false;
    if (r.since !== undefined && !isISODate(r.since)) return false;
    if (r.begin !== undefined && !(r.begin === "log" && beginsOnLog(r))) return false;
    var intIn = function (v, a, b) { return typeof v === "number" && v % 1 === 0 && v >= a && v <= b; };
    if (r.type === "weekdays") return Array.isArray(r.days) && r.days.length > 0 && r.days.every(function (x) { return intIn(x, 0, 6); });
    if (r.type === "every") return intIn(r.n, 1, 90) && (r.anchor === "rolling" || (r.anchor === "fixed" && isISODate(r.start)));
    if (r.type === "perWeek") return intIn(r.n, 1, 7);
    if (r.type === "monthly") return r.any === true || intIn(r.day, 1, 31);
    return true;
  }
  function beginsOnLog(r) { return !!r && ((r.type === "every" && r.anchor === "rolling") || r.type === "perWeek"); }
  function dow(d) { return parse(d).getDay(); }
  function lastDayOf(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function occOnOrBefore(r, d) {
    if (r.type === "daily") return d;
    if (r.type === "weekdays") { for (var i = 0; i < 7; i++) { var x = addDays(d, -i); if (r.days.indexOf(dow(x)) >= 0) return x; } return null; }
    if (r.type === "every" && r.anchor === "fixed") { if (d < r.start) return null; return addDays(r.start, Math.floor(diffDays(r.start, d) / r.n) * r.n); }
    if (r.type === "monthly") {
      var p = parse(d), y = p.getFullYear(), m = p.getMonth();
      if (r.any) return iso(new Date(y, m, 1));
      var day = Math.min(r.day, lastDayOf(y, m));
      if (p.getDate() >= day) return iso(new Date(y, m, day));
      var pm = new Date(y, m - 1, 1); return iso(new Date(pm.getFullYear(), pm.getMonth(), Math.min(r.day, lastDayOf(pm.getFullYear(), pm.getMonth()))));
    }
    return null;
  }
  function occAfter(r, d) {
    if (r.type === "daily") return addDays(d, 1);
    if (r.type === "weekdays") { for (var i = 1; i <= 7; i++) { var x = addDays(d, i); if (r.days.indexOf(dow(x)) >= 0) return x; } return null; }
    if (r.type === "every" && r.anchor === "fixed") { if (d < r.start) return r.start; return addDays(r.start, (Math.floor(diffDays(r.start, d) / r.n) + 1) * r.n); }
    if (r.type === "monthly") {
      var p = parse(d), nm = new Date(p.getFullYear(), p.getMonth() + 1, 1);
      if (r.any) return iso(nm);
      var day = Math.min(r.day, lastDayOf(p.getFullYear(), p.getMonth()));
      if (p.getDate() < day) return iso(new Date(p.getFullYear(), p.getMonth(), day));
      return iso(new Date(nm.getFullYear(), nm.getMonth(), Math.min(r.day, lastDayOf(nm.getFullYear(), nm.getMonth()))));
    }
    return null;
  }
  function recOccurs(r, d) { if (!validRec(r) || r.type === "perWeek" || r.type === "flexible" || (r.type === "every" && r.anchor === "rolling") || (r.type === "monthly" && r.any)) return false; return occOnOrBefore(r, d) === d; }
  function recStatus(r, logs, d, opts) {
    opts = opts || {};
    var paused = opts.pausedOn || function () { return false; };
    var L = (logs || []).filter(function (l) { return l && isISODate(l.date) && l.date <= d; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var conf = L.filter(function (l) { return !l.est; });
    var doneToday = conf.some(function (l) { return l.date === d; }), anyToday = L.some(function (l) { return l.date === d; });
    var o = { due: false, next: null, done: doneToday, basis: "fixed", last: L[0] || null };
    /* The first day on or after x that isn't paused. An open-ended pause has none: null, never a far-off date, even
       when the bounded search (PAUSE_SEARCH days) runs out. */
    var skipPause = function (x) { var g = 0; while (x && paused(x) && g++ < PAUSE_SEARCH) x = addDays(x, 1); return x && !paused(x) ? x : null; };
    if (r.type === "flexible") { o.basis = "none"; return o; }
    if (r.type === "every" && r.anchor === "rolling") {
      var last = L[0];
      if (!conf.length && r.begin === "log") { o.basis = "waiting"; return o; }
      if (!last) { o.basis = "first"; o.due = !paused(d); o.next = skipPause(d); return o; }
      o.basis = last.est ? "est" : "log";
      var nx = addDays(last.date, r.n);
      if (nx <= d) { o.due = !anyToday && !paused(d); o.next = anyToday ? skipPause(addDays(d, r.n)) : skipPause(d); }
      else o.next = skipPause(nx);
      return o;
    }
    if (r.type === "perWeek") {
      if (r.begin === "log" && !conf.length) { o.basis = "waiting"; o.count = 0; return o; }
      o.basis = "window";
      var a = addDays(d, -6), inWin = conf.filter(function (l) { return l.date >= a; }).map(function (l) { return l.date; });
      var uniq = inWin.filter(function (x, i) { return inWin.indexOf(x) === i; });
      o.count = uniq.length;
      if (!doneToday && uniq.length < r.n) { o.due = !paused(d); o.next = skipPause(d); return o; }
      if (uniq.length < r.n) { o.next = skipPause(addDays(d, 1)); return o; }
      var oldest = uniq.slice().sort()[uniq.length - r.n];
      o.next = skipPause(addDays(oldest, 7) > d ? addDays(oldest, 7) : addDays(d, 1));
      return o;
    }
    // fixed calendar rules: daily, weekdays, every (fixed), monthly
    var occ = occOnOrBefore(r, d);
    var since = opts.since || r.since;
    if (occ && since && occ < since) occ = null; // an occurrence from before the rule took effect is not owed
    /* A fixed occurrence is met only by a confirmed log. An estimate never satisfies it; it is reported (estOnly) so
       the line can say so. Estimates may time a rolling rule, which then says it is counted from an estimate. */
    var inOcc = function (l) { return l.date >= occ && l.date <= d; };
    var met = occ && conf.some(inOcc);
    o.estOnly = !!(occ && !met && L.some(inOcc));
    o.occ = occ;
    if (occ && !met && !paused(d) && !(paused(occ) && occ !== d && pausedSince(paused, occ, d))) { o.due = true; o.next = d; return o; }
    var n = occAfter(r, d), g = 0;
    while (n && paused(n) && g++ < PAUSE_SEARCH) n = occAfter(r, n);
    o.next = n && !paused(n) ? n : null;
    o.met = !!met;
    return o;
  }
  function pausedSince(paused, occ, d) { for (var x = occ; x < d; x = addDays(x, 1)) if (!paused(x)) return false; return true; }
  function projectRolling(r, logs, today, to, opts) {
    opts = opts || {};
    if (!validRec(r) || r.type !== "every" || r.anchor !== "rolling" || !isISODate(today) || !isISODate(to) || to <= today) return [];
    var paused = opts.pausedOn || function () { return false; };
    var skipPause = function (x) { var g = 0; while (x && paused(x) && g++ < PAUSE_SEARCH) x = addDays(x, 1); return x && !paused(x) ? x : null; };
    var s = recStatus(r, logs, today, { pausedOn: paused });
    if (s.basis === "first" || !s.next) return [];
    var x = s.next, wasDue = x <= today;
    if (wasDue) x = addDays(today, r.n);
    var after = isISODate(opts.after) && opts.after > today ? opts.after : null;
    if (after && (wasDue || x < after)) x = after;
    x = skipPause(x);
    var plans = (opts.plans || []).filter(function (p) { return isISODate(p) && p > today; }).sort();
    var out = [], prev = today, cur = x, g = 0;
    while (cur && cur <= to && g++ < 400) {
      var p = null;
      for (var i = 0; i < plans.length; i++) if (plans[i] > prev && plans[i] <= cur) { p = plans[i]; break; }
      if (p) { prev = p; cur = skipPause(addDays(p, r.n)); continue; }
      out.push(out.length ? { date: cur } : { date: cur, basis: s.basis });
      prev = cur; cur = skipPause(addDays(cur, r.n));
    }
    return out;
  }
return {iso:iso,parse:parse,addDays:addDays,diffDays:diffDays,weekStart:weekStart,recOccurs:recOccurs,recStatus:recStatus,projectRolling:projectRolling};
})();
var root=document.querySelector("[data-lab]");if(!root)return;
var today=E.iso(new Date()),start=E.addDays(E.weekStart(today),-7),end=E.addDays(start,27);
var logs=[-11,-9,-6,-2].map(function(n){return {date:E.addDays(today,n)};});
var RULES={
  weekdays:{r:{type:"weekdays",days:[1,3,5]},note:"Fixed to the calendar. Nothing I log moves the dates. If a day goes by, it stays ready until the next one, and nothing piles up."},
  rolling:{r:{type:"every",n:3,anchor:"rolling"},note:"Counted from the last time. Do it a day early or late and every date after it moves. Those later dates are projections, so they are drawn lighter than a schedule."},
  window:{r:{type:"perWeek",n:3},note:"No dates at all. It looks back seven days, shaded here, and is ready while the count is under three. There is no Monday reset to fall behind on."}
};
var rule="rolling",grid=root.querySelector(".lab-grid"),say=root.querySelector(".lab-say"),note=root.querySelector(".lab-note");
function nice(d){return E.parse(d).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});}
function has(d){return logs.some(function(l){return l.date===d;});}
function draw(){
  var r=RULES[rule].r,s=E.recStatus(r,logs,today),proj={},from=E.addDays(today,-6),h="",d,i;
  if(rule==="rolling")E.projectRolling(r,logs,today,end).forEach(function(p){proj[p.date]=1;});
  for(i=0;i<28;i++){d=E.addDays(start,i);
    var st=has(d)?"done":d===today&&s.due?"ready":d>today&&E.recOccurs(r,d)?"sched":proj[d]?"proj":"",
      cls="lab-day"+(st?" is-"+st:"")+(d===today?" is-today":"")+(rule==="window"&&d>=from&&d<=today?" in-window":""),
      word={done:"done",ready:"ready",sched:"on the schedule",proj:"projected"}[st]||(d>today?"nothing scheduled":"nothing logged"),
      inner='<span class="lab-num" aria-hidden="true">'+E.parse(d).getDate()+'</span><i class="mk" aria-hidden="true"></i>';
    h+=d>today?'<span class="'+cls+'" role="img" aria-label="'+nice(d)+", "+word+'">'+inner+"</span>"
      :'<button type="button" class="'+cls+'" data-d="'+d+'" aria-pressed="'+(st==="done")+'" aria-label="'+nice(d)+(d===today?", today":"")+", "+word+'">'+inner+"</button>";
  }
  grid.innerHTML=h;
  var last=s.last?E.diffDays(s.last.date,today):null,t;
  if(rule==="window")t=s.count+" of 3 in the last seven days. "+(s.due?"Ready today.":s.next?"Ready again "+nice(s.next)+(s.count>=3?", when the oldest one drops out of the window.":"."):"");
  else if(s.due)t="Ready today."+(s.basis==="first"?" Nothing logged yet, so it starts the first time I do it.":"");
  else t="Next "+nice(s.next)+(rule==="rolling"&&last!=null?", counted from "+(last===0?"today":last===1?"yesterday":last+" days ago")+".":".");
  say.textContent=t;note.textContent=RULES[rule].note;
}
root.addEventListener("click",function(e){
  var b=e.target.closest("[data-rule]"),c=e.target.closest("[data-d]");
  if(b){rule=b.getAttribute("data-rule");root.querySelectorAll("[data-rule]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b));});draw();}
  if(c){var d=c.getAttribute("data-d");logs=has(d)?logs.filter(function(l){return l.date!==d;}):logs.concat([{date:d}]);draw();
    var f=grid.querySelector('[data-d="'+d+'"]');if(f)f.focus({preventScroll:true});}
});
root.hidden=false;draw();

})();
