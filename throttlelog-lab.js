/* The cost exhibit on mower.html. The functions in E are copied unchanged from ThrottleLog's own engine.js. */
(function(){
"use strict";
var E=(function(){
  function num(v) { if (v == null) return null; var t = String(v).replace(/[$,\s]/g, ""); if (t === "") return null; var n = parseFloat(t); return isFinite(n) ? n : null; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function forSale(m) { return m.status !== "keep"; }
  function expFor(L, id) { return L.expenses.filter(function (e) { return e.mowerId === id; }).sort(function (a, b) { return String(a.date || "").localeCompare(String(b.date || "")) || (a.createdAt || 0) - (b.createdAt || 0); }); }
  function expTotal(L, id) { return expFor(L, id).reduce(function (a, e) { return a + (+e.amount || 0); }, 0); }
  function costIn(L, m) { return (+m.purchasePrice || 0) + expTotal(L, m.id); }
  function soldKnown(m) { return num(m && m.soldPrice) != null; }
  function profitOf(L, m) { if (m.status === "sold" && !soldKnown(m)) return null; return (+m.soldPrice || 0) - costIn(L, m); }
  function unitCost(p) { return p.packQty > 0 ? (+p.packCost || 0) / p.packQty : 0; }
  function used(L, pid) { return L.expenses.reduce(function (a, e) { return e.partId === pid ? a + (+e.qty || 0) : a; }, 0); }
  function left(L, p) { return Math.max(0, (+p.packQty || 0) - used(L, p.id)); }
  function books(L, yr) {
    var b = { sales: 0, bought: 0, inv: 0, other: 0, holdM: 0, shelf: 0 };
    function inY(d) { return !yr || String(d || "").slice(0, 4) === yr; }
    L.mowers.forEach(function (m) { if (!forSale(m)) return; if (inY(m.purchaseDate)) b.bought += +m.purchasePrice || 0; if (m.status === "sold") { if (inY(m.soldDate)) b.sales += +m.soldPrice || 0; } else b.holdM += costIn(L, m); });
    L.parts.forEach(function (p) { if (inY(p.date)) b.inv += +p.packCost || 0; b.shelf += left(L, p) * unitCost(p); });
    var kept = {}; L.mowers.forEach(function (m) { if (!forSale(m)) kept[m.id] = 1; });
    L.expenses.forEach(function (e) { if (e.kind !== "part" && !kept[e.mowerId] && inY(e.date)) b.other += +e.amount || 0; });
    b.net = b.sales - b.bought - b.inv - b.other; return b;
  }
return {r2:r2,costIn:costIn,expTotal:expTotal,profitOf:profitOf,unitCost:unitCost,left:left,books:books};
})();
var root=document.querySelector("[data-pack]");if(!root)return;
var L={mowers:[{id:"m",status:"shop",purchasePrice:65}],parts:[{id:"p",packCost:85,packQty:20}],expenses:[]},M=L.mowers[0],P=L.parts[0];
var q=function(s){return root.querySelector(s);},grid=q(".pack-grid"),say=q(".pack-say"),last="";
function money(n){n=E.r2(n);var a=Math.abs(n);return (n<0?"\u2212":"")+"$"+(a%1?a.toFixed(2):a);}
function gain(n){return (n>0?"+":"")+money(n);}
function rows(col,list){q('[data-col="'+col+'"]').innerHTML=list.map(function(r){return "<div"+(r[2]?' class="tot"':"")+"><dt>"+r[0]+"</dt><dd>"+r[1]+"</dd></div>";}).join("");}
for(var i=0;i<P.packQty;i++)grid.appendChild(document.createElement("i"));
function draw(){
  var n=E.left(L,P),u=P.packQty-n,sold=M.status==="sold",b=E.books(L);
  [].forEach.call(grid.children,function(c,i){c.className=i<n?"":"gone";});
  rows("shelf",[["Filters left",n],["Each",money(E.unitCost(P))],["Worth",money(b.shelf),1]]);
  var m=[["Paid",money(M.purchasePrice)],["Filters",money(E.expTotal(L,M.id))],["Total in",money(E.costIn(L,M)),1]];
  if(sold)m.push(["Profit",gain(E.profitOf(L,M)),1]);rows("mower",m);
  rows("books",[["Sales",money(b.sales)],["Bought",money(-b.bought-b.inv)],["Net cash",gain(b.net),1],["Still holding",money(b.holdM+b.shelf),1]]);
  q('[data-do="use"]').disabled=sold||!n;q('[data-do="back"]').disabled=sold||!u;q('[data-do="sell"]').setAttribute("aria-pressed",String(sold));
  var used=money(E.expTotal(L,M.id));
  say.textContent=sold?"It made "+money(E.profitOf(L,M))+"."+(u<P.packQty?" Charge it for the whole pack and it would read "+money(M.soldPrice-M.purchasePrice-P.packCost)+".":" This one really did use the whole pack.")
    :!u?"The pack is paid for, but this mower hasn\u2019t been charged a cent of it."
    :last==="back"?"Back on the shelf, and off the mower\u2019s bill."
    :used+" has moved from the shelf to the mower. Net cash didn\u2019t change, because that money left when the pack was bought.";
}
root.addEventListener("click",function(e){var b=e.target.closest("[data-do]");if(!b)return;var d=b.getAttribute("data-do");
  if(d==="use")L.expenses.push({id:"e"+L.expenses.length,mowerId:"m",partId:"p",kind:"part",qty:1,amount:E.r2(E.unitCost(P))});
  else if(d==="back")L.expenses.pop();
  else if(M.status==="sold"){M.status="shop";delete M.soldPrice;}else{M.status="sold";M.soldPrice=240;}
  last=d;draw();});
root.hidden=false;draw();

})();
