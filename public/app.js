"use strict";
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const main = $("#main"), dialog = $("#dialog"), dc = $("#dialogContent");
  const state = { user:null, games:[], route:"home", catalogFilters:{q:"",game:"",sort:"name"}, cache:new Map(), items:[], listings:[], wishes:[], offers:[], history:[], portfolio:null, profile:null, scannerUrl:null, peopleQuery:"",feedFollowing:false,connections:null,paymentStatus:null,connect:null,orders:[],setPageKey:"",setPageNum:1,alerts:[],alertEvents:[],scanAbort:null,reviewedOffers:new Set() };
  let renderSerial = 0, toastTimer, dialogHandler;
  const labels = {home:"Übersicht",catalog:"Karten entdecken",games:"Kartensysteme",collection:"Sammelalbum",portfolio:"Portfolio",wishlist:"Wunschliste",market:"Marktplatz",offers:"Handelsanfragen",profile:"Profil & Zugang",scanner:"Kamera & Scan",about:"Transparenz",card:"Kartendetails",public:"Sammlerprofil",community:"Community",messages:"Nachrichten",notifications:"Mitteilungen",orders:"Käufe & Verkäufe",set:"Set vervollständigen"};
  const iconPaths = {
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    catalog:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
    games:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    collection:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 3v18m3-13h5m-5 4h5"/>',
    portfolio:'<path d="M3 3v18h18M6 16l5-6 4 3 6-7"/>',
    wishlist:'<path d="M20.8 9.5c0 4.2-8.8 9.6-8.8 9.6S3.2 13.7 3.2 9.5a4.6 4.6 0 0 1 8.8-1.6 4.6 4.6 0 0 1 8.8 1.6Z"/>',
    market:'<path d="M3 4h18l-2 6H5L3 4zM5 10v10h14V10M9 20v-6h6v6"/>',
    offers:'<path d="M4 8h16l-4-4M20 16H4l4 4"/>',
    profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.6-8 8-8s8 3 8 8"/>',
    scanner:'<path d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    chevron:'<path d="m9 6 6 6-6 6"/>',
    shield:'<path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7l8-4z"/><path d="m8 12 3 3 5-5"/>',
    key:'<circle cx="8" cy="8" r="4"/><path d="m11 11 9 9m-3-3 3-3"/>',
    community:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="8" r="2.5"/><path d="M2 20c0-5 2-8 6-8s6 3 6 8m1-7c4 0 7 3 7 7"/>',
    messages:'<path d="M3 4h18v13H9l-6 4V4zM7 9h10M7 13h7"/>',
    notifications:'<path d="M5 16h14l-2-3V8a5 5 0 0 0-10 0v5l-2 3zM10 19a2 2 0 0 0 4 0"/>',
    orders:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8m-8 4h8m-8 4h4"/>',
    settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-3-7-2 2M7 17l-2 2M5 5l2 2m10 10 2 2"/>'
  };
  const icon = name => '<svg class="svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[name]||iconPaths.catalog)+'</svg>';
  const escape = val => String(val??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const enc = x => encodeURIComponent(String(x??""));
  const text = (value,fallback="—") => escape(value===null||value===undefined||value==="" ? fallback : value);
  const got = (x,k,d=[]) => Array.isArray(x?.[k])?x[k]:d;
  const date = x => {if(!x)return "–";const t=new Date(x);return Number.isNaN(t.getTime()) ? escape(x) : t.toLocaleDateString("de-DE");};
  const num = n => Number.isFinite(Number(n))&&n!==null&&n!=="" ? Number(n) : null;
  const money = (n,c="EUR")=>{if(num(n)===null)return "—"; try{return new Intl.NumberFormat("de-DE",{style:"currency",currency:String(c||"EUR").toUpperCase()}).format(Number(n));}catch{return Number(n).toLocaleString("de-DE")+" "+escape(c);}};
  const amount = (n,c)=>num(n)===null?"—":money(n,c);
  const safeImg = url=>{try{const u=new URL(String(url),location.origin);return ((u.protocol==="https:"||u.origin===location.origin)&& url&&String(url).length<2500)?escape(u.href):"";}catch{return "";}};
  const selected=(a,b)=>String(a??"")===String(b??"")?" selected":"";
  const gameName=id=>state.games.find(g=>g.id===id)?.name||({"pokemon":"Pokémon TCG","magic":"Magic: The Gathering","yugioh":"Yu-Gi-Oh!"}[id])||id||"Kartensystem";
  const gameOpts=(cur="",all=true)=> (all?'<option value="">Alle Systeme</option>':"")+state.games.map(g=>'<option value="'+escape(g.id)+'"'+selected(g.id,cur)+'>'+escape(g.name)+(g.live?' · Live':' · Manuell')+'</option>').join("");
  const cardId = c=>String(c?.id??"");
  const price = c => {const ps=got(c,"prices").filter(p=>num(p.amount)!==null);return ps.find(p=>p.currency==="EUR") || ps[0];};
  const cardTitle=c=>c?.name||"Unbenannte Karte";
  const cardSubtitle=c=>[gameName(c?.game),c?.set,c?.number? "#"+c.number:null].filter(Boolean).join(" · ");
  const cardUrl=c=>"#card/"+enc(cardId(c));
  function rememberCard(c){if(c?.id)state.cache.set(String(c.id),c);}
  function toast(message,type=""){clearTimeout(toastTimer);$("#toast").innerHTML='<div class="'+escape(type)+'">'+escape(message)+'</div>';toastTimer=setTimeout(()=>$("#toast").replaceChildren(),5000);}
  async function api(path, method="GET", body) {
    const opts={method,credentials:"same-origin",headers:{"Accept":"application/json"}};
    if(body!==undefined){opts.headers["Content-Type"]="application/json";opts.body=JSON.stringify(body);}
    let res;
    try{res=await fetch(path,opts);}catch{throw new Error("Keine Verbindung zum BinderGlow-Server.");}
    let data;try{data=await res.json();}catch{throw new Error("Der Server hat keine gültige Antwort gesendet ("+res.status+").");}
    if(!res.ok)throw new Error(typeof data.error==="string"?data.error:data.error?.message||data.message||("Anfrage fehlgeschlagen ("+res.status+")."));
    return data;
  }
  function pageHead(title,subtitle,actions=""){return '<div class="page-head"><div><div class="eyebrow">BINDERGLOW / '+escape(labels[state.route]||title)+'</div><h1>'+escape(title)+'</h1><p>'+escape(subtitle)+'</p></div><div class="chip-row">'+actions+'</div></div>';}
  function empty(title,msg,action="",ic="◇"){return '<div class="empty"><div class="empty-icon" aria-hidden="true">'+escape(ic)+'</div><h3>'+escape(title)+'</h3><p>'+escape(msg)+'</p>'+action+'</div>';}
  const btn = (label,act,attr="",variant="") => '<button type="button" class="btn '+escape(variant)+'" data-action="'+escape(act)+'" '+attr+'>'+escape(label)+'</button>';
  const link=(label,href,variant="")=>'<a class="btn '+escape(variant)+'" href="'+escape(href)+'">'+escape(label)+'</a>';
  const notice=(msg,cls="")=>'<div class="notice '+cls+'">'+escape(msg)+'</div>';
  const field=(label,name,input,help="")=>'<div class="field"><label for="'+escape(name)+'">'+escape(label)+'</label>'+input+(help?'<small class="help">'+escape(help)+'</small>':"")+'</div>';
  const input=(name,value="",type="text",extra="")=>'<input id="'+escape(name)+'" name="'+escape(name)+'" type="'+type+'" value="'+escape(value??"")+'" '+extra+'>';
  const select=(name,options)=>'<select id="'+escape(name)+'" name="'+escape(name)+'">'+options+'</select>';
  const option=(value,label,cur)=>'<option value="'+escape(value)+'"'+selected(value,cur)+'>'+escape(label)+'</option>';
  const textarea=(name,value="",extra="")=>'<textarea id="'+escape(name)+'" name="'+escape(name)+'" '+extra+'>'+escape(value??"")+'</textarea>';
  function guard(){if(!state.user){openAuth("register");return false;}return true;}
  function signedOut(title,message){return pageHead(title,message)+empty("Dein persönlicher Sammlerbereich","Erstelle eine schlüsselbasierte Identität oder melde dich mit deinem vorhandenen Geräteschlüssel an.",btn("Loslegen","auth","","primary"),"⟡");}
  function imageHtml(c,cls="",override=""){const src=safeImg(override||c?.image);return src?'<img class="'+escape(cls)+'" src="'+src+'" alt="'+escape(cardTitle(c))+'" loading="lazy" decoding="async">':'<div class="no-image">Kein Kartenbild verfügbar</div>';}
  function cardTile(c,actions="",meta="",valueOverride=null,imageOverride=""){
    if(!c)return "";rememberCard(c);const p=price(c);const v=valueOverride!==null?valueOverride:(p?money(p.amount,p.currency):"Kein Preis");
    return '<article class="card"><a class="card-media" href="'+cardUrl(c)+'" aria-label="'+escape(cardTitle(c))+' ansehen">'+imageHtml(c,"",imageOverride)+'</a><div class="card-info"><div class="card-meta">'+escape(cardSubtitle(c))+'</div><a class="card-title" href="'+cardUrl(c)+'">'+escape(cardTitle(c))+'</a>'+(meta?'<div class="card-meta">'+meta+'</div>':"")+'<div class="card-price">'+v+'</div>'+(p&&valueOverride===null?'<div class="card-meta">'+text(p.source)+' · '+date(p.observedAt)+'</div>':"")+(actions?'<div class="card-actions">'+actions+'</div>':"")+'</div></article>';
  }
  function updateChrome(){
    const groups=[["Mein Album",["home","collection","scanner","wishlist","portfolio"]],["Entdecken",["catalog","games"]],["Handel",["market","offers","orders"]],["Community",["community","messages","notifications","profile"]]];
    $("#nav").innerHTML=groups.map(([group,rs])=>'<div class="nav-group"><div class="nav-label">'+group+'</div>'+rs.map(r=>'<a class="nav-link '+((r===state.route||(r==="catalog"&&["card","set"].includes(state.route)))?"active":"")+'" href="#'+r+'"'+(r===state.route?' aria-current="page"':'')+'>'+icon(r)+'<span>'+escape(labels[r])+'</span></a>').join("")+'</div>').join("");
    $("#topActions").innerHTML=state.user?'<a class="btn ghost" href="#profile">'+icon("profile")+' <span>'+escape(state.user.handle||"Profil")+'</span></a>':btn("Loslegen","auth","","primary");
    $("#crumb").textContent=labels[state.route]||"Übersicht";document.title=(labels[state.route]||"Übersicht")+" | BinderGlow";
  }
  function parseRoute(){
    const hash=decodeURI(location.hash.slice(1)||"home");
    const i=hash.indexOf("/"); return i<0?[hash,""]:[hash.slice(0,i),decodeURIComponent(hash.slice(i+1))];
  }
  const route=()=>{try{return parseRoute();}catch{return ["home",""];}};
  function render(html,serial){if(serial===renderSerial){main.innerHTML=html;$$("img",main).forEach(img=>img.addEventListener("error",()=>{const p=img.parentElement;if(!p)return;const fallback=document.createElement("div");fallback.className="no-image";fallback.textContent="Bild nicht verfügbar";img.replaceWith(fallback);},{once:true}));}}
  function metric(label,value,detail,ic){return '<div class="metric"><div class="metric-header"><span>'+escape(label)+'</span><span class="metric-icon">'+escape(ic)+'</span></div><strong>'+value+'</strong><small>'+detail+'</small></div>';}
  const binderArt='<div class="binder-book"><div class="binder-page"><i></i><i></i><i></i><i></i></div><div class="binder-spine"><b></b><b></b><b></b></div><div class="binder-page"><i></i><i></i><i></i><i></i></div></div>';
  function homePage(){
    const active=state.games.filter(g=>g.live).length;
    const features=[["collection","Mein Sammelalbum","Deine Exemplare, persönliche Fotos, Set-Fortschritt und Varianten an einem Ort.","Album öffnen"],["scanner","Karte fotografieren","Kostenlose lokale Texterkennung für echte Suchvorschläge.","Karte scannen"],["catalog","Karten entdecken","Suche echte Karten aus den angebundenen Katalogen.","Katalog durchsuchen"]];
    const shortcuts=[["portfolio","Portfolio","Marktwerte und eigene Anschaffungskosten"],["wishlist","Wunschliste & Preisalarme","Fehlende Karten und beobachtete Preisgrenzen"],["market","Marktplatz","Kaufanfragen, Tausche und Bestellungen"],["community","Community","Sammler, Freigaben, Nachrichten und Bewertungen"]];
    return '<section class="hero"><div class="hero-content"><div class="home-kicker">DEIN DIGITALES SAMMELALBUM</div><h1>Deine Karten.<br><em>Dein Album.</em></h1><p>Sammle, organisiere und entdecke. BinderGlow macht Platz für die Karten, die dir etwas bedeuten.</p><div class="hero-actions">'+(state.user?link("Mein Sammelalbum","#collection","primary"):btn("Kostenlos loslegen","auth","","primary"))+link("Karten entdecken","#catalog","ghost")+'</div></div><div class="hero-art" aria-hidden="true">'+binderArt+'</div></section><section class="section"><div class="section-title"><div><h2>Dein Sammelplatz</h2><p>Beginne mit deiner Sammlung.</p></div></div><div class="feature-grid home-feature-grid">'+features.map(([r,title,desc,action])=>'<a class="feature" href="#'+r+'">'+icon(r)+'<h3>'+title+'</h3><p>'+desc+'</p><span class="text-link">'+action+'</span></a>').join("")+'</div></section><section class="section"><div class="section-title"><h2>Weitere Bereiche</h2></div><div class="home-shortcuts">'+shortcuts.map(([r,title,desc])=>'<a class="home-shortcut" href="#'+r+'">'+icon(r)+'<div><strong>'+title+'</strong><small>'+desc+'</small></div></a>').join("")+'</div></section><div class="metric-grid home-metrics">'+metric("Kartensysteme",state.games.length?String(state.games.length):"—","Ausgewählte Sammelkartenspiele","▤")+metric("Live-Katalogquellen",active?String(active):"—","Direkte Suche nach echten Karten","⌕")+metric("Deine Identität",state.user?"Aktiv":"Schlüssel","Ohne Passwort beim Server","⟡")+'</div><section class="panel about-copy section"><h2>Nachvollziehbare Daten</h2><p>Preise stammen aus den jeweiligen Datenquellen. Ein fehlender Preis bleibt unbekannt; eine fehlende Historie wird nicht künstlich aufgefüllt.</p><a class="text-link" href="#about">Datenquellen &amp; Hinweise</a></section>';
  }
  function catalogForm(){
    const f=state.catalogFilters;
    return notice("Wähle ein Kartensystem für gezielte Live-Treffer. Filter gelten für die geladenen, begrenzten Ergebnisse; fehlende Angaben werden nicht ergänzt.")+'<form id="catalogForm" class="controls"><div class="field grow"><label for="cq">Kartenname / Nummer</label>'+input("cq",f.q,"search","placeholder=\"z. B. Pikachu, Black Lotus\" autocomplete=\"off\"")+'</div><div class="field sm"><label for="cg">Kartensystem</label>'+select("cg",gameOpts(f.game))+'</div><button class="btn primary" type="submit">Suchen</button></form>';
  }
  function catalogRefine(){const f=state.catalogFilters;return '<form id="catalogRefine" class="panel controls"><div class="field"><label for="cset">Set / Set-ID</label>'+input("cset",f.set||"","search")+'</div><div class="field"><label for="cnumber">Kartennummer</label>'+input("cnumber",f.number||"","search")+'</div><div class="field"><label for="clang">Sprache (Code)</label>'+input("clang",f.language||"","search","placeholder=\"en, de …\"")+'</div><div class="field"><label for="crarity">Seltenheit</label>'+input("crarity",f.rarity||"","search")+'</div><div class="field"><label for="cmin">EUR ab</label>'+input("cmin",f.min||"","number","min=\"0\" max=\"1000000000\" step=\"0.01\"")+'</div><div class="field"><label for="cmax">EUR bis</label>'+input("cmax",f.max||"","number","min=\"0\" max=\"1000000000\" step=\"0.01\"")+'</div><div class="field"><label for="cs">Sortieren nach</label>'+select("cs",[["name","Name ↑"],["name_desc","Name ↓"],["price","EUR-Preis ↑"],["price_desc","EUR-Preis ↓"],["set","Set ↑"],["set_desc","Set ↓"]].map(([v,n])=>option(v,n,f.sort)).join(""))+'</div><button class="btn primary" type="submit">Filtern</button>'+btn("Filter zurücksetzen","catalogReset","","ghost")+'</form>';}
  async function catalogPage(serial){
    const f=state.catalogFilters;const heading=pageHead("Karten entdecken","Suche in angebundenen Katalogen. Fehlende Karten lassen sich mit echten Kartendaten manuell erfassen.",btn("Manuell erfassen","manual","","ghost"));
    if(!f.q.trim())return heading+catalogForm()+empty("Wonach suchst du?","Gib einen Kartennamen oder die exakte Kartennummer ein.",link("Kartensysteme durchsuchen","#games","ghost"),"⌕");
    const key=JSON.stringify([f.q,f.game]);let result=state.catalogResult?.key===key?state.catalogResult.data:null;
    if(!result){render(heading+catalogForm()+'<div class="loading">Katalogquellen werden durchsucht…</div>',serial);result=await api("/api/catalog?"+new URLSearchParams({q:f.q,game:f.game,sort:"name"}));if(state.catalogFilters===f)state.catalogResult={key,data:result};}
    const cards=got(result,"cards"),errs=got(result,"errors");cards.forEach(rememberCard);
    const norm=v=>String(v??"").normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLowerCase().trim();const eur=c=>got(c,"prices").find(p=>p.currency==="EUR")?.amount;const contains=(v,q)=>!q||norm(v).includes(norm(q));
    let list=cards.filter(c=>contains([c.set,c.setId].filter(Boolean).join(" "),f.set)&&contains(c.number,f.number)&&(!f.language||norm(c.language)===norm(f.language))&&contains(c.rarity,f.rarity)&&(!f.min||(eur(c)!=null&&eur(c)>=Number(f.min)))&&(!f.max||(eur(c)!=null&&eur(c)<=Number(f.max))));
    const desc=f.sort.endsWith("_desc")?-1:1;list.sort((a,b)=>{let diff;if(f.sort.startsWith("price")){const x=eur(a),y=eur(b);if(x==null||y==null)diff=x==null?(y==null?0:1):-1;else diff=(x-y)*desc;}else if(f.sort.startsWith("set"))diff=String(a.set||"").localeCompare(b.set||"")*desc;else diff=cardTitle(a).localeCompare(cardTitle(b),"de")*desc;return diff||String(a.id).localeCompare(String(b.id));});
    const pages=Math.max(1,Math.ceil(list.length/24)),page=Math.min(pages,f.page||1);const paging='<div class="section-title"><div><h2>'+list.length+' von '+cards.length+' geladenen Treffern</h2><p>Seite '+page+' / '+pages+' · Kein vollständiger Weltkatalog. Preise sind Marktindikationen.</p></div><div class="chip-row">'+(page>1?btn("Zurück","catalogPage",'data-page="'+(page-1)+'"',"small ghost"):"")+(page<pages?btn("Weitere Karten","catalogPage",'data-page="'+(page+1)+'"',"small primary"):"")+'</div></div>';
    return heading+catalogForm()+catalogRefine()+errs.map(x=>notice(typeof x==="string"?x:(x.message||"Eine Katalogquelle ist nicht erreichbar."),"warning")).join("")+paging+(list.length?'<div class="card-grid">'+list.slice((page-1)*24,page*24).map(c=>cardTile(c,btn("+ Album","add",'data-id="'+escape(cardId(c))+'"',"small")+btn("Merken","wish",'data-id="'+escape(cardId(c))+'"',"small ghost"))).join("")+'</div>':empty("Keine passenden Karten","Ändere die Filter oder suche gezielter. Unbekannte Preise, Sprachen und Seltenheiten bleiben unbekannt.",btn("Karte erfassen","manual","","primary"),"⌕"))+(pages>1?'<div class="section">'+paging+'</div>':"");
  }
  function gamesPage(){
    const systems=state.games;const groups={}; for(const g of systems){const cat=g.category||"Weitere Systeme";(groups[cat] ||= []).push(g);}
    return pageHead("Kartensysteme","Der Katalog konzentriert sich auf "+(systems.length||"ausgewählte")+" relevante Trading-Card-Systeme, davon "+systems.filter(g=>g.live).length+" mit Live-Anbindung.",btn("Karte manuell erfassen","manual","","primary"))+notice("Live = Suche über angebundene Datenquelle. Manuell = du kannst reale Karten dieses Systems selbst erfassen; es ist keine vollständige externe Datenbank hinterlegt.")+(systems.length?Object.entries(groups).map(([category,gs])=>'<section class="section"><div class="section-title"><h2>'+escape(category)+'</h2><span class="badge">'+gs.length+'</span></div><div class="game-list">'+gs.map(g=>'<button type="button" class="game-row '+(g.live?"live":"")+'" data-action="game" data-id="'+escape(g.id)+'"><strong>'+escape(g.name)+'</strong><span class="badge '+(g.live?"live":"")+'">'+(g.live?"Live":"Manuell")+'</span></button>').join("")+'</div></section>').join(""):empty("Systemliste nicht verfügbar","Keine Daten wurden erfunden. Bitte versuche es später erneut."));
  }
  function pricesTable(prices){
    if(!prices.length)return empty("Noch kein Marktpreis","Für diese Karte liegt kein verifizierter Preis aus einer angebundenen Quelle vor. Es wird kein Schätzwert erfunden.","","€");
    return '<div class="table-scroll"><table class="table"><thead><tr><th>Quelle</th><th>Preis</th><th>Art</th><th>Erfasst</th></tr></thead><tbody>'+prices.map(p=>'<tr><td>'+text(p.source)+'</td><td class="positive">'+money(p.amount,p.currency)+'</td><td>'+text(p.kind)+'</td><td>'+date(p.observedAt)+'</td></tr>').join("")+'</tbody></table></div>';
  }
  function historyChart(rows,days=Infinity){
    const usable=rows.filter(r=>num(r.amount??r.marketValue??r.value)!==null&&r.observedAt)
      .map(r=>({value:Number(r.amount??r.marketValue??r.value),at:new Date(r.observedAt),currency:r.currency||"EUR",source:r.source||"",kind:r.kind||""}))
      .filter(x=>!Number.isNaN(x.at.getTime())&&(days===Infinity||Date.now()-x.at.getTime()<=days*86400000)).sort((a,b)=>a.at-b.at);
    const currencies=[...new Set(usable.map(x=>JSON.stringify([x.currency,x.source,x.kind])))];
    if(!usable.length)return empty("Noch keine Preishistorie","Eine Kurve entsteht erst aus tatsächlich gespeicherten Beobachtungen.","","↗");
    return currencies.map((group,index)=>{
      const [c,source,kind]=JSON.parse(group);const series=usable.filter(x=>JSON.stringify([x.currency,x.source,x.kind])===group),min=Math.min(...series.map(x=>x.value)),max=Math.max(...series.map(x=>x.value)),range=max-min||Math.max(Math.abs(min)*.05,1);
      const positions=series.map((r,i)=>[series.length===1?396:25+i*(742/(series.length-1)),155-(r.value-min)/range*115]);
      const chart='<svg class="chart" viewBox="0 0 800 200" role="img" aria-label="Preisverlauf '+escape(c)+'"><defs><linearGradient id="area-'+index+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b9b3ff" stop-opacity=".2"/><stop offset="100%" stop-color="#b9b3ff" stop-opacity="0"/></linearGradient></defs>'+[40,100,155].map(y=>'<line x1="25" y1="'+y+'" x2="767" y2="'+y+'" class="chart-grid"/>').join("")+(series.length>1?'<path d="M '+positions[0][0]+' 155 L '+positions.map(p=>p.join(" ")).join(" L ")+' L 767 155 Z" fill="url(#area-'+index+')"/><polyline class="chart-line" points="'+positions.map(p=>p.join(",")).join(" ")+'"/>':"")+positions.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4" fill="#b9b3ff"/>').join("")+'<text x="25" y="190">'+date(series[0].at)+'</text><text x="767" y="190" text-anchor="end">'+date(series.at(-1).at)+'</text><text x="25" y="24">'+money(max,c)+'</text></svg>';
      return '<div class="section-title"><h3>'+escape([c,source,kind].filter(Boolean).join(' · '))+' · '+series.length+' Beobachtung'+(series.length!==1?'en':'')+'</h3><span class="badge">'+money(series.at(-1).value,c)+'</span></div>'+chart+(series.length===1?notice("Erste echte Preisbeobachtung; noch kein Verlauf ableitbar."):"");
    }).join("");
  }
  function periodButtons(){return '<div class="periods" aria-label="Zeitraum">'+[["1","24 h"],["7","7 T"],["30","30 T"],["90","90 T"],["365","1 J"],["1826","5 J"],["all","Gesamt"]].map(([n,label])=>'<button class="'+(n==="all"?"active":"")+'" type="button" data-action="period" data-days="'+n+'">'+label+'</button>').join("")+'</div>';}
  async function detailPage(id,serial){
    let result=await api("/api/cards/"+enc(id));let c=result.card;if(!c)throw new Error("Karte nicht gefunden.");
    rememberCard(c);state.history=got(result,"history");let p=price(c);const info=[["Kartensystem",gameName(c.game)],["Set",c.set],["Kartennummer",c.number],["Seltenheit",c.rarity],["Sprache",c.language],["Variante",c.variant],["Künstler",c.artist],["Veröffentlicht",(c.releasedAt||c.releaseDate)?date(c.releasedAt||c.releaseDate):null]].filter(([,v])=>v);
    const front=safeImg(c.image),back=safeImg(c.back);
    return '<div class="section-title"><a class="text-link" href="#catalog">‹ Zur Suche</a></div><div class="panel detail-wrap"><div class="detail-card"><div class="detail-face" id="detailFace">'+(front?'<img src="'+front+'" alt="'+escape(cardTitle(c))+' Vorderseite">':'<div class="no-image">Kein Kartenbild verfügbar</div>')+(back?'<img class="back" src="'+back+'" alt="'+escape(cardTitle(c))+' Rückseite">':"")+'</div>'+(back?btn("Karte drehen","flip","","ghost"):'<span class="badge">Keine Rückseitenaufnahme verfügbar</span>')+'</div><div class="detail-copy"><div class="chip-row"><span class="badge live">'+escape(gameName(c.game))+'</span>'+(c.rarity?'<span class="badge violet">'+escape(c.rarity)+'</span>':"")+'</div><h1>'+escape(cardTitle(c))+'</h1><p class="description">'+escape(cardSubtitle(c))+'</p><div class="details-section"><span class="card-meta">Aktueller verfügbarer Preis</span><div class="card-price" style="font-size:34px;margin:6px 0">'+(p?money(p.amount,p.currency):"Nicht verfügbar")+'</div>'+(p?'<span class="card-meta">'+text(p.source)+' · '+date(p.observedAt)+'</span>':"")+'</div><div class="detail-actions">'+btn("Zum Album hinzufügen","add",'data-id="'+escape(id)+'"',"primary")+btn("Auf Wunschliste","wish",'data-id="'+escape(id)+'"',"ghost")+(state.user?btn("Preisalarm","newAlert",'data-id="'+escape(id)+'"',"ghost"):"")+(c.setId!==null&&c.setId!==undefined&&c.setId!==""?link("Set vervollständigen","#set/"+enc(c.game)+"/"+enc(c.setId),"ghost"):"")+'</div><div class="data-list">'+info.map(([k,v])=>'<div class="data-row"><span>'+escape(k)+'</span><strong>'+text(v)+'</strong></div>').join("")+'</div></div></div><section class="section panel"><div class="section-title"><h2>Historische Preisentwicklung</h2></div>'+periodButtons()+'<div id="chartArea">'+historyChart(state.history)+'</div></section><section class="section panel"><h2>Marktpreise nach Quelle</h2>'+pricesTable(got(c,"prices"))+'<p class="card-meta" style="margin-top:12px">Preise unterschiedlicher Anbieter, Währungen und Varianten können voneinander abweichen. Angebots- und Marktpreise sind nicht automatisch erzielte Verkaufspreise.</p></section>';
  }
  async function collectionPage(){
    if(!state.user)return signedOut("Sammelalbum","Deine realen Karten in einem privaten, digitalen Inventar.");
    state.items=got(await api("/api/collection"),"items");state.items.forEach(x=>rememberCard(x.card));
    const total=state.items.filter(x=>!x.archived).reduce((n,x)=>n+(Number(x.quantity)||1),0);
    const albums=[...new Set(state.items.map(x=>x.album||"Hauptalbum"))];
    const head=pageHead("Dein Sammelalbum","Verwalte Exemplare, Kaufpreise, Zustand und persönliche Albumordner.",link("+ Karte suchen","#catalog","primary")+btn("Import","import","","ghost")+btn("Export","export","","ghost"));
    if(!state.items.length)return head+empty("Dein Album wartet auf die erste Karte","Suche eine Karte im Katalog oder erfasse eine Karte mit eigenen Daten. Danach kannst du Zustand, Sprache, Variante und Kaufpreis speichern.",link("Erste Karte suchen","#catalog","primary"),"▤");
    return head+'<div class="metric-grid">'+metric("Aktive Exemplare",total.toLocaleString("de-DE"),"Stück in deiner Sammlung","▤")+metric("Kartenpositionen",String(state.items.length),"Inklusive archivierter Einträge","◇")+metric("Alben",String(albums.length),"Persönliche Ordner","▣")+'</div><section class="section"><form class="controls" id="collectionFilters"><div class="field grow"><label for="filterItems">Album durchsuchen</label>'+input("filterItems","","search","placeholder=\"Name, Set, Notizen\"")+'</div><div class="field sm"><label for="filterAlbum">Album</label>'+select("filterAlbum",option("","Alle Alben","")+albums.map(a=>option(a,a,"")).join(""))+'</div><div class="field sm"><label for="filterArchive">Status</label>'+select("filterArchive",option("active","Aktiv","active")+option("all","Alle","")+option("archived","Archiviert",""))+'</div></form><div class="card-grid" id="collectionGrid">'+collectionTiles(state.items.filter(x=>!x.archived))+'</div></section>';
  }
  function collectionTiles(xs){return xs.length?xs.map(item=>cardTile(item.card,btn("Bearbeiten","edit",'data-id="'+escape(item.id)+'"',"small")+btn("Anbieten","list",'data-id="'+escape(item.id)+'"',"small ghost"),'<span class="badge '+(item.archived?"warning":"live")+'">'+(item.archived?"Archiviert":text(item.quantity)+"×")+'</span> '+text(item.condition)+" · "+text(item.language,item.card?.language||"–")+" · "+text(item.album,"Hauptalbum"),null,item.images?.front?photoPath(item.id,"front")+"?v="+enc(item.photoVersion||""):"")).join(""):empty("Keine passenden Karten","Passe den Filter an oder ergänze dein Sammelalbum.");}
  function filterCollection(){
    const q=$("#filterItems")?.value.toLowerCase()||"",a=$("#filterAlbum")?.value||"",status=$("#filterArchive")?.value||"active";
    const items=state.items.filter(x=>(!q||[x.card?.name,x.card?.set,x.card?.number,x.notes,x.album].some(v=>String(v||"").toLowerCase().includes(q)))&&(!a||(x.album||"Hauptalbum")===a)&&(status==="all"||(status==="archived" ? !!x.archived:!x.archived)));
    $("#collectionGrid").innerHTML=collectionTiles(items);
  }
  async function portfolioPage(){
    if(!state.user)return signedOut("Portfolio","Behalte deine Anschaffungskosten und Marktwerte im Überblick.");
    const p=await api("/api/portfolio");state.portfolio=p;state.history=got(p,"history");
    const totals=got(p,"totals"),cards=got(p,"cards");
    const head=pageHead("Dein Portfolio","Marktwerte, Anschaffungskosten und Wertveränderungen je Währung, ohne erfundene Preise.",btn("Marktpreise aktualisieren","refreshPortfolio","","primary")+link("Zum Sammelalbum","#collection","ghost"));
    if(!cards.length&&!totals.length)return head+empty("Noch kein Portfolio","Füge deine echten Sammlungsexemplare und Anschaffungskosten hinzu. Marktwerte werden nur bei verfügbarer Quelle berechnet.",link("Karten hinzufügen","#catalog","primary"),"↗");
    const metrics=totals.map(t=>'<section class="section"><div class="section-title"><h2>'+escape(t.currency)+'</h2><span class="badge">'+text(t.valuedCount,0)+' bewertete Exemplare</span></div><div class="metric-grid realized-grid">'+metric("Marktwert",money(t.marketValue,t.currency),"Nur Positionen mit Preisquelle","€")+metric("Anschaffungskosten",money(t.cost,t.currency),"In dieser Währung erfasst","▤")+metric("Unrealisierter G/V",'<span class="'+(Number(t.unrealized)>=0?"positive":"negative")+'">'+money(t.unrealized,t.currency)+'</span>',"Differenz bei bewerteten Positionen","↗")+metric("Realisierter G/V",'<span class="'+(num(t.realized)===null?"":Number(t.realized)>=0?"positive":"negative")+'">'+money(t.realized,t.currency)+'</span>',"Verkäufe mit bekannter Kostenbasis, abzüglich Plattformgebühr","✓")+'</div><p class="card-meta" style="margin-top:10px">Realisierte Gewinne/Verluste berücksichtigen weder Steuern noch Versandkosten. Unbekannte oder nicht vergleichbare Anschaffungskosten bleiben unberücksichtigt.</p></section>').join("");
    return head+(p.missingPriceCount?notice(p.missingPriceCount+" Position(en) ohne Marktwert. Sie fließen nicht in bekannte Marktwerte ein.","warning"):"")+metrics+'<section class="panel section"><div class="section-title"><h2>Wertentwicklung</h2></div>'+periodButtons()+'<div id="chartArea">'+historyChart(state.history)+'</div></section><section class="section panel"><h2>Deine Kartenwerte</h2>'+(cards.length?'<div class="table-scroll"><table class="table"><thead><tr><th>Karte</th><th>Menge</th><th>Kosten</th><th>Marktwert</th></tr></thead><tbody>'+cards.map(x=>'<tr><td><a class="text-link" href="'+cardUrl(x.card)+'">'+escape(cardTitle(x.card))+'</a></td><td>'+text(x.quantity)+'</td><td>'+money(x.cost,x.currency)+'</td><td>'+money(x.marketValue,x.currency)+'</td></tr>').join("")+'</tbody></table></div>':empty("Keine bewerteten Positionen","Noch keine passenden Marktpreise."))+'</section>';
  }
  async function wishlistPage(){
    if(!state.user)return signedOut("Wunschliste","Merke Karten, die du noch suchst.");
    const results=await Promise.all([api("/api/wishlist"),api("/api/alerts").catch(error=>({error:error.message}))]);
    state.wishes=got(results[0],"items");state.wishes.forEach(x=>rememberCard(x.card));const alerts=results[1];state.alerts=got(alerts,"alerts");state.alertEvents=got(alerts,"events");state.alerts.forEach(x=>rememberCard(x.card));state.alertEvents.forEach(x=>rememberCard(x.card));
    const wishCards=state.wishes.length?'<div class="card-grid">'+state.wishes.map(x=>cardTile(x.card,btn("Entfernen","unwish",'data-id="'+escape(x.id)+'"',"small ghost")+btn("Preisalarm","newAlert",'data-id="'+escape(cardId(x.card))+'"',"small ghost"))).join("")+'</div>':empty("Noch keine Wünsche","Merke echte Karten direkt aus dem Katalog oder einer Kartendetailseite.",link("Zum Katalog","#catalog","primary"),"♡");
    const alertRows=state.alerts.length?'<div class="data-list">'+state.alerts.map(x=>'<article class="list-item">'+(safeImg(x.card?.image)?'<img class="mini-img" src="'+safeImg(x.card.image)+'" alt="">':"")+'<div class="list-body"><h3><a class="text-link" href="'+cardUrl(x.card)+'">'+escape(cardTitle(x.card))+'</a></h3><p>Ziel: '+money(x.threshold,x.currency)+' oder weniger · '+date(x.createdAt)+'</p></div><div class="list-actions">'+btn("Alarm entfernen","removeAlert",'data-id="'+escape(x.id)+'"',"small ghost")+'</div></article>').join("")+'</div>':empty("Noch keine Preisalarme","Setze auf der Detailseite deiner gewünschten Karte eine eigene Preisgrenze. Ein Alarm entsteht nur aus einem tatsächlich beobachteten Anbieterpreis.");
    const events=state.alertEvents.length?'<div class="data-list">'+state.alertEvents.map(x=>'<article class="list-item '+(!x.readAt?"unread-notice":"")+'"><span class="notification-symbol" aria-hidden="true">'+icon("notifications")+'</span><div class="list-body"><h3><a class="text-link" href="'+cardUrl(x.card)+'">'+escape(cardTitle(x.card))+'</a></h3><p>Beobachtet: '+money(x.amount,x.currency)+' · Ziel: '+money(x.threshold,x.currency)+'</p><p>'+date(x.observedAt)+'</p></div><span class="badge '+(!x.readAt?"live":"")+'">'+(x.readAt?"Gelesen":"Neu")+'</span></article>').join("")+'</div>':empty("Noch keine beobachteten Alarme","Hier erscheinen nur tatsächlich festgestellte Preisgrenzen-Treffer. Es werden weder zukünftige Preisbeobachtungen noch Benachrichtigungszeiten garantiert.");
    return pageHead("Deine Wunschliste","Sammle Karten, die dir noch fehlen, und setze eigene Preisgrenzen.",link("Karten entdecken","#catalog","primary"))+wishCards+'<section class="section"><div class="section-title"><h2>Preisalarme</h2><span class="badge">'+state.alerts.length+' aktiv</span></div>'+notice("Alarme beziehen sich auf beobachtete Anbieterpreise in der gewählten Währung. Es gibt keine Garantie für einen Kauf zu diesem Preis oder für eine sofortige Aktualisierung.")+(alerts.error?notice(alerts.error,"warning"):"")+alertRows+'</section><section class="section"><div class="section-title"><h2>Beobachtete Preisalarme</h2>'+(state.alertEvents.some(x=>!x.readAt)?btn("Alle als gelesen markieren","readAlerts","","small ghost"):"")+'</div>'+events+'</section>';
  }
  async function setPage(arg,serial){
    const split=arg.indexOf("/");if(split<1)throw new Error("Ungültige Set-Auswahl.");
    const game=arg.slice(0,split),setId=arg.slice(split+1);if(!setId)throw new Error("Ungültige Set-Auswahl.");
    if(state.setPageKey!==arg){state.setPageKey=arg;state.setPageNum=1;}
    const currentPage=state.setPageNum;
    const r=await api("/api/sets/"+enc(game)+"/"+enc(setId)+"?page="+enc(currentPage));
    const rows=got(r,"cards");rows.forEach(x=>rememberCard(x.card));
    const total=num(r.total),owned=num(r.ownedDistinct),missing=num(r.missingCount),percent=total>0&&owned!==null&&missing!==null?Math.min(100,Math.max(0,Math.round(1000*owned/total)/10)):null;
    const progress=state.user?'<div class="metric-grid">'+metric("Karten im Set",text(total),"In der angebundenen Quelle","▤")+metric("Bereits gesammelt",text(owned),"Verschiedene Karten aus deiner Sammlung","◇")+metric("Fehlende Karten",text(missing),missing===null?"Set-Daten unvollständig":"Noch nicht im eigenen Album","♧")+'</div>'+(missing===null?notice("Die Set-Quelle ist unvollständig. Eine exakte Liste fehlender Karten oder ein Prozentfortschritt ist nicht verlässlich berechenbar.","warning"):"")+(percent!==null?'<section class="section panel"><div class="section-title"><h2>Dein Set-Fortschritt</h2><strong class="positive">'+percent.toLocaleString("de-DE")+' %</strong></div><div class="set-progress" role="progressbar" aria-label="Set-Fortschritt" aria-valuenow="'+percent+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+percent+'%"></span></div></section>':""):notice("Melde dich an, um den persönlichen Set-Fortschritt zu sehen. Der Set-Katalog enthält tatsächlich verfügbare Daten.");
    const paging='<div class="section-title"><div><h2>Set-Karten</h2><p>Seite '+text(r.page||currentPage)+' · '+rows.length+' Karten</p></div><div class="chip-row">'+(currentPage>1?btn("Zurück","setPage",'data-page="'+(currentPage-1)+'"',"small ghost"):"")+(r.hasMore?btn("Weitere Karten","setPage",'data-page="'+(currentPage+1)+'"',"small primary"):"")+'</div></div>';
    return pageHead(r.name||"Set vervollständigen",gameName(game)+" · "+(state.user?"Deine Sammlung im Vergleich mit dem verfügbaren Set-Katalog.":"Entdecke die tatsächlich erfassten Set-Karten."),link("Zum Katalog","#catalog","ghost"))+progress+'<section class="section">'+paging+(rows.length?'<div class="card-grid">'+rows.map(x=>cardTile(x.card,btn("+ Album","add",'data-id="'+escape(cardId(x.card))+'"',"small")+btn("Merken","wish",'data-id="'+escape(cardId(x.card))+'"',"small ghost"),state.user?'<span class="badge '+(Number(x.ownedQty)>0?"live":"warning")+'">'+(Number(x.ownedQty)>0?text(x.ownedQty)+"× im Album":"Fehlt noch")+'</span>':"")).join("")+'</div>':empty("Keine Set-Karten verfügbar","Die angebundene Quelle hat auf dieser Seite keine weiteren Karten geliefert."))+'<div class="section">'+paging+'</div></section>';
  }
  async function openPriceAlert(id){
    if(!guard())return;const c=await getCard(id),p=price(c);
    const choices=["EUR","USD"],cur=choices.includes(p?.currency)?p.currency:choices[0];
    modal("Preisalarm setzen","Erstelle eine eigene Preisgrenze für tatsächlich beobachtete Anbieterpreise.",snapshot(c)+notice("Der Alarm garantiert keine sofortige Abfrage und keinen Kauf. Ein Treffer wird nur anhand eines beobachteten Preises in der ausgewählten Währung gespeichert.")+field("Preisgrenze","threshold",input("threshold",p&&p.currency===cur&&Number(p.amount)>0?Number(p.amount).toFixed(2):"","number","required min=0.01 step=0.01 max=100000000"),"Alarm bei diesem Betrag oder darunter.")+field("Währung","alertCurrency",select("alertCurrency",choices.map(k=>option(k,k,cur)).join("")))+submitBtn("Preisalarm speichern"),async f=>{const v=formObj(f);await api("/api/alerts","POST",{cardId:c.id,threshold:Number(v.threshold),currency:v.alertCurrency});closeModal();toast("Preisalarm gespeichert. Treffer erscheinen in deiner Wunschliste.");if(state.route==="wishlist")await renderRoute({scroll:false});});
  }
  const offerKind=k=>({sale:"Verkauf",sell:"Verkauf",trade:"Tausch",buy:"Kauf"}[k]||String(k||"Angebot"));
  const offerStatus=k=>({open:"Offen",pending:"Angefragt",accepted:"Zugestimmt",declined:"Abgelehnt",cancelled:"Zurückgezogen",closed:"Geschlossen",completed:"Abgeschlossen",active:"Aktiv"}[k]||String(k||""));
  async function marketPage(){
    const payments=await paymentInfo(false);state.listings=got(await api("/api/market"),"listings");state.listings.forEach(x=>rememberCard(x.card));
    return pageHead("Marktplatz","Entdecke Angebote echter Sammler. Käufe, Tausche und Zahlungsstatus bleiben klar getrennt.",link("Mein Album","#collection","primary")+link("Handelsanfragen","#offers","ghost")+link("Bestellungen","#orders","ghost"))+paymentNotice(payments)+notice("Tauschangebote erfordern die Zustimmung beider Parteien. Eine Kaufanfrage allein löst keine Zahlung aus.")+(state.listings.length?'<div class="card-grid">'+state.listings.map(x=>{
      const own=state.user&&(x.owner?.id===state.user.id||x.owner===state.user.id),meta='<span class="badge violet">'+escape(offerKind(x.kind))+'</span> '+text(x.quantity,1)+"× · "+text(x.owner?.handle??(typeof x.owner==="string"?x.owner:null),"Sammler")+" · "+escape([x.condition,x.language,x.variant,x.grading].filter(Boolean).join(" · "));
      return cardTile(x.card,own?btn("Zurückziehen","unlist",'data-id="'+escape(x.id)+'"',"small ghost"):btn(x.kind==="trade"?"Tausch anbieten":"Kauf anfragen","offer",'data-id="'+escape(x.id)+'"',"small primary"),meta,x.kind==="trade"?"Tausch":money(x.price,x.currency));
    }).join("")+'</div>':empty("Noch keine Angebote","Es wurden keine Beispielangebote erfunden. Biete aus deinem Sammelalbum ein echtes Exemplar zum Verkauf oder zum Tausch an.",link("Zum Sammelalbum","#collection","primary"),"⇆"));
  }
  async function offersPage(){
    if(!state.user)return signedOut("Handelsanfragen","Verwalte Kauf- und Tauschanfragen.");
    const payments=await paymentInfo(true);state.offers=got(await api("/api/offers"),"offers");
    let rows=state.offers.map(x=>{
      rememberCard(x.card);
      const other=x.requester?.id===state.user.id?x.seller:x.requester;
      const c=x.card||{},saleApproval=x.kind==="sale"&&x.status==="pending"&&x.seller?.id===state.user.id,acts=(saleApproval&&payments.enabled&&state.connect?.ready?btn("Kauf genehmigen","approveSale",'data-id="'+escape(x.id)+'"',"small primary"):saleApproval&&payments.enabled?link("Auszahlungskonto prüfen","#orders","small ghost"):"")+(x.canAccept&&x.kind==="trade"?btn("Zustimmen","respond",'data-id="'+escape(x.id)+'" data-decision="accept"',"small primary"):"")+(x.seller?.id===state.user.id&&x.status==="pending"?btn("Ablehnen","respond",'data-id="'+escape(x.id)+'" data-decision="decline"',"small ghost"):"")+(x.canCancel?btn("Zurückziehen","respond",'data-id="'+escape(x.id)+'" data-decision="cancel"',"small ghost"):"")+(x.kind==="trade"&&x.status==="accepted"?reviewButton(x.id):"");
      return '<div class="list-item">'+(safeImg(c.image)?'<img class="mini-img" src="'+safeImg(c.image)+'" alt="">':"")+'<div class="list-body"><h3>'+escape(cardTitle(c))+' <span class="badge">'+escape(offerStatus(x.status))+'</span></h3><p>'+escape(offerKind(x.kind))+' · '+text(other?.handle,"Sammler")+' · '+date(x.createdAt)+'</p>'+(x.message?'<p>'+escape(x.message)+'</p>':"")+(got(x,"items").length?'<p>Angebotene Karten: '+got(x,"items").map(i=>escape(cardTitle(i.card))+" ("+text(i.quantity,1)+"×)").join(", ")+'</p>':"")+'</div><div class="list-actions">'+acts+'</div></div>';
    }).join("");
    return pageHead("Handelsanfragen","Anfragen, Zustimmungen und Rückzüge nachvollziehen.",link("Marktplatz","#market","ghost")+link("Bestellungen","#orders","ghost"))+paymentNotice(payments)+notice("Eine Kaufanfrage ist keine Zahlungs- oder Versandbestätigung. Ein bestätigter Tausch überträgt digitale Sammlungseinträge.")+(rows?'<div class="data-list">'+rows+'</div>':empty("Keine Handelsanfragen","Echte Anfragen aus dem Marktplatz erscheinen hier.",link("Zum Marktplatz","#market","primary"),"⇆"));
  }
  function ratingStars(rating){
    const n=Math.max(0,Math.min(5,Math.round(Number(rating)||0)));return '<span class="review-stars" aria-label="'+n+' von 5 Sternen">'+("★".repeat(n))+'<span class="review-empty-stars">'+("★".repeat(5-n))+'</span></span>';
  }
  async function reviewSection(handle){
    let data;try{data=await api("/api/reviews/"+enc(handle));}catch(error){return '<section class="section panel"><h2>Handelsbewertungen</h2>'+notice("Bewertungen konnten nicht geladen werden: "+error.message,"warning")+'</section>';}
    const rows=got(data,"reviews"),avg=num(data.average),count=Math.max(0,Number(data.count)||0);
    const summary=avg===null?'<div class="review-summary"><strong>—</strong><span>Keine Bewertungen vorhanden</span></div>':'<div class="review-summary"><strong>'+Number(avg).toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1})+'</strong><div>'+ratingStars(avg)+'<p class="card-meta">'+count+' bestätigte Handelsbewertung'+(count===1?"":"en")+'</p></div></div>';
    return '<section class="section panel"><h2>Handelsbewertungen</h2>'+summary+'<p class="card-meta" style="margin:12px 0">Bewertungen stammen von bestätigten Teilnehmern abgeschlossener Tausche oder empfangener bezahlter Verkäufe. Kommentare sind öffentlich.</p>'+(rows.length?'<div class="data-list">'+rows.map(x=>'<article class="list-item">'+avatar(x.reviewer||"Sammler")+'<div class="list-body"><h3>'+text(x.reviewer,"Sammler")+' · '+ratingStars(x.rating)+'</h3><p class="card-meta">'+escape(offerKind(x.kind))+' · '+date(x.createdAt)+'</p>'+(x.comment?'<p style="white-space:pre-wrap">'+escape(x.comment)+'</p>':"")+'</div></article>').join("")+'</div>':empty("Noch keine Handelsbewertungen","Eine Bewertung wird erst nach einem tatsächlichen bestätigten Handel möglich."))+'</section>';
  }
  function reviewButton(offerId){return offerId&&!state.reviewedOffers.has(String(offerId))?btn("Handel bewerten","reviewTrade",'data-id="'+escape(offerId)+'"',"small ghost"):"";}
  function openReview(offerId){
    if(!guard()||!offerId)return;
    const offer=state.offers.find(x=>String(x.id)===String(offerId)),order=state.orders.find(x=>String(x.offerId)===String(offerId));
    if(!((offer?.kind==="trade"&&offer.status==="accepted")||order?.status==="received"))throw new Error("Dieser Handel ist noch nicht zur Bewertung freigegeben.");
    const label=offer?cardTitle(offer.card):order?.cardName;
    modal("Handel bewerten","Deine Sternebewertung und ein optionaler Kommentar werden öffentlich im Sammlerprofil des Handelspartners angezeigt.",notice("Pro bestätigtem Handel ist eine Bewertung je Teilnehmer möglich. Veröffentliche keine Adressen, Zahlungsdaten oder anderen privaten Informationen.","warning")+(label?'<p><b>'+escape(label)+'</b></p>':"")+field("Bewertung","rating",'<select id="rating" name="rating" required><option value="">Sterne auswählen</option>'+[1,2,3,4,5].map(n=>option(n,n+" von 5 Sternen","")).join("")+'</select>')+field("Öffentlicher Kommentar (optional)","comment",textarea("comment","","maxlength=1000 placeholder=\"Bewerte den tatsächlichen Handel sachlich.\""))+submitBtn("Bewertung veröffentlichen"),async f=>{const v=formObj(f);await api("/api/reviews","POST",{offerId,rating:Number(v.rating),comment:String(v.comment||"").trim()});state.reviewedOffers.add(String(offerId));closeModal();toast("Öffentliche Handelsbewertung gespeichert.");await renderRoute({scroll:false});});
  }
  const exactTimestamp=x=>{if(x===undefined||x===null||x==="")return "Unbekannt";const t=new Date(typeof x==="number"&&x<1e12?x*1000:x);return Number.isNaN(t.getTime())?"Unbekannt":t.toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"});};
  function ownPublicKey(candidate){
    if(typeof candidate==="string"){try{candidate=JSON.parse(candidate);}catch{return null;}}
    if(!candidate||candidate.kty!=="EC"||candidate.crv!=="P-256"||!isCanonical32(candidate.x)||!isCanonical32(candidate.y))return null;
    // Explicit whitelist: only public coordinates are ever shown or copied, even if a response includes other fields.
    return {kty:"EC",crv:"P-256",x:candidate.x,y:candidate.y};
  }
  async function verifiedPublicKey(candidate,accountId){
    const pub=ownPublicKey(candidate);
    return pub&&await fingerprint(pub)===accountId?pub:null;
  }
  async function copyText(value){
    const raw=String(value||"");if(!raw)throw new Error("Keine öffentlichen Daten zum Kopieren.");
    if(navigator.clipboard&&window.isSecureContext){try{await navigator.clipboard.writeText(raw);toast("In die Zwischenablage kopiert.");return;}catch{/* clipboard can be denied; select public data manually instead */}}
    modal("Öffentliche Daten kopieren","Die Zwischenablage ist in diesem Browser nicht verfügbar. Markiere und kopiere den folgenden öffentlichen Wert manuell.",field("Öffentlicher Wert","copyFallback",textarea("copyFallback",raw,"readonly"))+btn("Schließen","close","","ghost"));
    $("#copyFallback")?.focus();$("#copyFallback")?.select();
  }
  async function sessionSection(){
    let res;try{res=await api("/api/auth/sessions");}catch(error){return '<section class="section panel"><h2>Aktive Sitzungen</h2>'+notice("Sitzungen konnten nicht abgerufen werden: "+error.message,"warning")+'</section>';}
    const sessions=got(res,"sessions");
    return '<section class="section panel"><div class="section-title"><div><h2>Aktive Sitzungen</h2><p>Verwalte deine angemeldeten Browser und Geräte.</p></div>'+(sessions.some(x=>!x.current)?btn("Andere Sitzungen abmelden","revokeOtherSessions","","small ghost"):"")+'</div>'+(sessions.length?'<div class="data-list">'+sessions.map(x=>'<article class="session-row"><span class="notification-symbol" aria-hidden="true">'+icon("shield")+'</span><div class="list-body"><h3>'+(x.current?"Aktuelle Sitzung":"Andere Sitzung")+'</h3><p>Erstellt: '+escape(exactTimestamp(x.createdAt))+' · Ablauf: '+escape(exactTimestamp(x.expiresAt))+'</p></div><div class="list-actions">'+(x.current?'<span class="badge live">Dieses Gerät</span>':btn("Abmelden","revokeSession",'data-id="'+escape(x.id)+'"',"small danger"))+'</div></article>').join("")+'</div>':empty("Keine Sitzungen angezeigt","Aktualisiere bei Bedarf deinen Anmeldestatus."))+'</section>';
  }
  async function profilePage(){
    if(!state.user)return signedOut("Profil & Zugang","Dein privater Schlüssel bleibt bei dir.");
    const result=await api("/api/profile");state.profile=result.profile||result.user||result;
    const p=state.profile,vis=p.visibility||state.user.visibility||"private",accountId=state.user.id,handle=p.handle||state.user.handle||"";
    if(p.id&&p.id!==accountId)throw new Error("Die Profildaten passen nicht zum angemeldeten Konto.");
    let pub=await verifiedPublicKey(p.publicKey||state.user.publicKey,accountId).catch(()=>null);
    if(!pub){try{const local=await keyGet();pub=await verifiedPublicKey(local?.publicKey,accountId);}catch{/* no key on this device */}}
    state.profilePublicKey=pub;
    const [reviews,sessions]=await Promise.all([reviewSection(handle),sessionSection()]);
    const identity='<section class="panel identity-panel"><h2>Öffentlicher Schlüssel-Fingerabdruck</h2><p>Dieser eindeutige öffentliche Fingerabdruck gehört zu deiner Identität und bleibt auch bei geändertem Alias gleich. Bei öffentlichem Profil kannst du ihn zum gezielten Auffinden deiner Identität teilen.</p><code class="identity-value" id="fingerprintValue">'+text(accountId)+'</code><div class="chip-row">'+btn("Fingerabdruck kopieren","copyFingerprint","","small primary")+'</div><details class="section" style="margin-bottom:0"><summary>Öffentlichen Schlüssel (JWK) anzeigen</summary>'+(pub?'<pre class="identity-json" id="publicKeyValue">'+escape(JSON.stringify(pub,null,2))+'</pre>'+btn("Öffentlichen Schlüssel kopieren","copyPublicKey","","small ghost"):'<p style="margin:10px 0">Der öffentliche JWK ist derzeit nicht auf diesem Gerät verfügbar.</p>')+'<p class="card-meta" style="margin-top:8px">Nur öffentliche Koordinaten; dein privater Schlüssel wird weder hier angezeigt noch an den Server übertragen.</p></details></section>';
    return pageHead("Profil & Sicherheit","Verwalte Alias, Sichtbarkeit, deinen öffentlichen Schlüssel und deine Sitzungen.")+'<div class="profile-hero"><div class="profile-avatar">'+escape((handle||"?").slice(0,2).toUpperCase())+'</div><div><h1>'+text(handle,"Dein Konto")+'</h1><span class="badge live">'+(vis==="public"?"Öffentliches Album":"Privates Album")+'</span></div></div><div class="security-grid"><section class="panel"><h2>Alias und Sichtbarkeit</h2><form id="profileForm">'+field("Alias","profileHandle",input("profileHandle",handle,"text","minlength=3 maxlength=30 autocomplete=\"nickname\""),"Optionaler Anzeigename; leer lässt den bisherigen Alias unverändert.")+'<div class="field" style="margin-top:14px"><label for="visibility">Sammlung</label>'+select("visibility",option("private","Privat",vis)+option("public","Öffentlich",vis))+'<small class="help">Private Alben sind nur für dich oder von dir freigegebene Sammler sichtbar.</small></div><div class="form-actions"><button class="btn primary" type="submit">Speichern</button></div></form><div class="chip-row" style="margin-top:10px">'+link("Freigaben & Kontakte verwalten","#community/connections","small ghost")+(vis==="public"?link("Öffentliches Profil","#public/"+enc(handle),"small ghost"):"")+'</div></section>'+identity+'</div><section class="section panel"><h2>Schlüssel & Wiederherstellung</h2>'+notice("Wichtig: Geht dein privater Schlüssel verloren, lässt sich der Zugang ohne verschlüsselte Backup-Datei und ihre Passphrase nicht wiederherstellen. Der Server besitzt deinen privaten Schlüssel nicht.","warning")+'<p>Schlüssel werden mit der Browser-WebCrypto-API und kryptografisch sicherem Zufallszahlengenerator erzeugt (ECDSA P-256). Die lokale Sicherungsdatei wird mit AES-256-GCM und PBKDF2-SHA-256 verschlüsselt. Bewahre Datei und Passphrase getrennt auf.</p><div class="chip-row" style="margin-top:17px">'+btn("Backup herunterladen","keybackup","","primary")+btn("Dieses Gerät abmelden","logout","","ghost")+'</div></section>'+sessions+'<section class="section panel"><h2>Daten und Konto</h2><p>Verwalte deine Kauf- und Verkaufsbestellungen getrennt oder exportiere deine gespeicherten Daten.</p><div class="chip-row" style="margin:15px 0">'+link("Käufe & Verkäufe","#orders","ghost")+btn("Daten exportieren","export","","ghost")+'</div><p>Eine dauerhafte Kontolöschung erfordert eine Bestätigung und einen aktuellen Nachweis deines privaten Schlüssels.</p><div class="chip-row" style="margin-top:17px">'+btn("Konto dauerhaft löschen","deleteAccount","","danger")+'</div></section>'+reviews;
  }
  async function publicPage(handle){
    const res=await api("/api/profiles/"+enc(handle)),p=res.profile||res.user||res;
    const items=got(res,"items",got(p,"items"));items.forEach(x=>rememberCard(x.card||x));const reviews=await reviewSection(p.handle||handle);
    return pageHead("Sammlerprofil","Nur freigegebene Sammlungsdaten.")+'<div class="profile-hero"><div class="profile-avatar">'+escape((p.handle||handle).slice(0,2).toUpperCase())+'</div><div><h1>'+text(p.handle||handle)+'</h1><span class="badge live">'+(p.visibility==="private"?"Gezielt freigegeben":"Öffentliches Profil")+'</span></div></div>'+(state.user&&p.id!==state.user.id?'<div class="chip-row" style="margin-bottom:20px">'+link("Nachricht","#messages/"+enc(p.handle||handle),"ghost")+socialBtn("Melden","reportUser",p.handle||handle)+socialBtn("Blockieren","block",p.handle||handle)+'</div>':"")+''+(items.length?'<div class="card-grid">'+items.map(x=>cardTile(x.card||x,"",x.quantity?text(x.quantity)+"×":"")).join("")+'</div>':empty("Keine freigegebenen Karten","Dieser Sammler hat keine für dich freigegebenen Karten in seinem Album."))+reviews;
  }
  function scannerPage(){
    return pageHead("Scan-Assistent","Lies Kartentext kostenlos und lokal aus deinem Foto. Suche anschließend nach passenden echten Katalogkarten.")+notice("Lokale Texterkennung (OCR): Ein automatisch gelesener Kartenname oder eine Nummer ist nur ein Suchvorschlag – keine bestätigte Kartenidentität. Das Foto verlässt dein Gerät nicht.")+'<div class="split"><section class="panel"><h2>1. Karte fotografieren</h2><div class="capture-preview" id="capturePreview"><span>Wähle ein Kartenfoto. Das Foto bleibt auf diesem Gerät.</span></div><div class="field" style="margin-top:15px"><label for="cameraPhoto">Foto aufnehmen oder auswählen</label><input id="cameraPhoto" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" capture="environment"></div><div class="field" style="margin-top:15px"><label for="galleryPhoto">Foto aus Galerie / Dateien</label><input id="galleryPhoto" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif"><small class="help">Maximal 10 MB. Fotografiere den Kartennamen und die Nummer gut beleuchtet und scharf.</small></div><div id="ocrStatus" class="ocr-status" role="status" aria-live="polite"></div><div id="ocrProgressWrap" hidden><label class="sr-only" for="ocrProgress">Fortschritt dieses OCR-Arbeitsschritts</label><progress id="ocrProgress" max="1" value="0"></progress>'+btn("Texterkennung abbrechen","cancelScan","","small ghost")+'</div><div id="ocrOutput"></div></section><section class="panel"><h2>2. Kartenidentität suchen</h2><p>Wähle einen Textvorschlag oder gib eine eigene Suchanfrage ein. Prüfe Kartenname, Sprache, Set und Kartennummer anhand des Fotos. Bestätige eine Karte erst nach Abgleich mit dem Original.</p><form id="scanForm" class="dialog-body" style="padding:20px 0 0"><div class="field"><label for="scanQuery">Kartenname oder Nummer</label>'+input("scanQuery","","search","required maxlength=120 placeholder=\"z. B. Pikachu\"")+'</div><div class="field"><label for="scanGame">Kartensystem</label>'+select("scanGame",gameOpts())+'</div><button class="btn primary" type="submit">Passende Karten suchen</button></form></section></div>';
  }
  function aboutPage(){
    return pageHead("Transparenz & Hinweise","Datenherkunft, Datenschutzprinzipien und Grenzen der verfügbaren Funktionen.")+'<div class="panel about-copy"><h2>Marktdaten</h2><p>BinderGlow zeigt nur tatsächlich verfügbare Daten. Preise sind keine Verkaufs- oder Anlagegarantie. Quelle, Währung und Zeitpunkt werden angezeigt, sofern die Quelle sie liefert. Verschiedene Währungen werden nicht ohne nachvollziehbaren Wechselkurs vermischt.</p><h3>Externe Kartenquellen</h3><ul><li><a href="https://tcgdex.dev/" rel="noopener noreferrer" target="_blank">TCGdex</a> – Pokémon-Kartendaten.</li><li><a href="https://scryfall.com/docs/api" rel="noopener noreferrer" target="_blank">Scryfall</a> – Magic: The Gathering.</li><li><a href="https://ygoprodeck.com/api-guide/" rel="noopener noreferrer" target="_blank">YGOPRODeck</a> – Yu-Gi-Oh!.</li></ul><p>Aktuell sind '+state.games.filter(g=>g.live).length+' von '+state.games.length+' ausgewählten Systemen live angebunden. Die Katalogübersicht zeigt den jeweiligen Status. Manuelle Systeme besitzen keine behauptete vollständige externe Datenbank. Die Kartenabbildungen und Marken gehören ihren jeweiligen Rechteinhabern.</p><h3>Datenschutz und Sicherheit</h3><p>Die Anmeldung basiert auf einer öffentlichen kryptografischen Identität. Der private Schlüssel wird nicht an den Server übertragen. Du kannst dein Konto und deine erfassten Daten über die Profilseite verwalten, exportieren oder löschen.</p><h3>Kauf und Tausch</h3><p>Der Marktplatz verarbeitet echte Angebote und Anfragen. Bei aktiviertem und konfiguriertem Zahlungsanbieter können genehmigte Bestellungen zur Kasse weitergeleitet werden. Ist der Anbieter deaktiviert, wird keine elektronische Zahlung verarbeitet. Ein nicht eingerichteter Käuferschutz oder eine Erstattung wird nicht behauptet. Physische Lieferung muss außerhalb der digitalen Sammlung überprüft werden.</p><h3>Rechtliche Veröffentlichung</h3><p>Impressum, verpflichtende Datenschutzinformationen, Nutzungsbedingungen und handelsrechtliche Voraussetzungen müssen vor einem öffentlichen kommerziellen Betrieb durch den tatsächlichen Betreiber ergänzt und juristisch geprüft werden. Dies sind keine abschließenden rechtlichen Zusicherungen.</p></div>';
  }
  const communityTabs=[["feed","Aktivitäten"],["people","Sammler finden"],["connections","Kontakte & Freigaben"],["leaderboard","Rangliste"],["reports","Meldungen"]];
  const socialLabel={follow:"folgt dir",followed:"folgt dir",message:"hat dir geschrieben",share:"hat das Album freigegeben",shared:"hat das Album freigegeben",offer:"hat eine Handelsanfrage gesendet",trade:"hat einen Tausch durchgeführt",collection_add:"hat eine Karte hinzugefügt",collection:"hat die Sammlung erweitert",new_card:"hat eine Karte hinzugefügt",listing:"hat ein Angebot erstellt",listing_created:"hat ein Angebot erstellt",trade_completed:"hat einen Tausch abgeschlossen",notification:"hat eine Benachrichtigung ausgelöst"};
  const socialDesc=x=>socialLabel[x.type]||String(x.type??"Aktivität").replace(/[_-]/g," ");
  const avatar=(handle,size="small")=>'<div class="social-avatar '+escape(size)+'" aria-hidden="true">'+escape(String(handle||"?").slice(0,2).toUpperCase())+'</div>';
  function profileLink(handle){return '<a class="text-link" href="#public/'+enc(handle)+'">'+escape(handle||"Sammler")+'</a>';}
  function socialBtn(label,act,handle,variant="small ghost"){return btn(label,act,'data-handle="'+escape(handle)+'"',variant);}
  function socialTabs(active){return '<nav class="tabbar" aria-label="Community-Bereiche">'+communityTabs.map(([k,label])=>'<a href="#community/'+k+'" class="'+(active===k?"active":"")+'">'+label+'</a>').join("")+'</nav>';}
  function personRow(u,buttons="",extra=""){
    const handle=u.handle||"",profile=u.visibility==="private"?escape(handle):profileLink(handle);
    return '<article class="list-item social-person">'+avatar(handle)+'<div class="list-body"><h3>'+profile+'</h3><p>'+(u.ownedCount!==undefined?text(u.ownedCount)+" Karten · ":"")+(u.visibility==="private"?"Privates Profil":"Sammler")+(extra?" · "+escape(extra):"")+'</p></div><div class="list-actions">'+buttons+'</div></article>';
  }
  async function communityPage(tab){
    if(!state.user)return signedOut("Community","Entdecke Sammler, folge ihren öffentlichen Aktivitäten und tausche dich sicher aus.");
    const active=communityTabs.some(([k])=>k===tab)?tab:"feed";
    const head=pageHead("Community","Entdecke Sammler, folge öffentlichen Aktivitäten und verwalte deine Kontakte.",link("Nachrichten","#messages","ghost")+link("Mitteilungen","#notifications","ghost"))+socialTabs(active);
    if(active==="feed"){
      const rows=got(await api("/api/community/feed?following="+(state.feedFollowing?"true":"false")),"events");
      const filter='<div class="chip-row" style="margin-bottom:20px">'+btn("Alle öffentlichen Aktivitäten","feedMode",'data-mode="all"',state.feedFollowing?"ghost":"primary")+btn("Nur gefolgte Sammler","feedMode",'data-mode="following"',state.feedFollowing?"primary":"ghost")+'</div>';
      return head+filter+(rows.length?'<div class="data-list">'+rows.map(x=>'<article class="list-item">'+avatar(x.handle)+'<div class="list-body"><h3>'+profileLink(x.handle)+'</h3><p>'+escape(socialDesc(x))+(x.targetHandle?' · '+profileLink(x.targetHandle):"")+(x.cardName?' · '+escape(x.cardName):"")+'</p><p class="card-meta">'+date(x.createdAt)+'</p></div></article>').join("")+'</div>':empty("Noch keine Aktivitäten","Folge öffentlichen Sammlern, um ihre freigegebenen Aktivitäten zu sehen. Private Sammlungen bleiben geschützt.",link("Sammler finden","#community/people","primary"),"◎"));
    }
    if(active==="people"){
      const data=await api("/api/community/users?"+new URLSearchParams({q:state.peopleQuery||""})),users=got(data,"users");
      return head+'<form class="controls" id="peopleForm"><div class="field grow"><label for="peopleQuery">Alias oder öffentlicher Schlüssel-Fingerabdruck</label>'+input("peopleQuery",state.peopleQuery||"","search","maxlength=64 placeholder=\"Alias oder vollständiger Fingerabdruck\"")+'</div><button class="btn primary" type="submit">Suchen</button></form>'+notice("Für die Fingerabdrucksuche gib den vollständigen öffentlichen Schlüssel-Fingerabdruck ein. Gib niemals deinen privaten Schlüssel oder deine Backup-Passphrase ein.")+(users.length?'<div class="data-list">'+users.map(u=>personRow(u,u.id===state.user.id?"":socialBtn(u.isFollowing?"Nicht mehr folgen":"Folgen",u.isFollowing?"unfollow":"follow",u.handle,u.isFollowing?"small ghost":"small primary")+link("Nachricht","#messages/"+enc(u.handle),"small ghost")+socialBtn("Melden","reportUser",u.handle))).join("")+'</div>':empty("Keine öffentlichen Sammler gefunden","Private Profile werden nicht über die Sammlersuche veröffentlicht. Prüfe den Namen oder lade später weitere Sammler ein."));
    }
    if(active==="leaderboard"){
      const users=got(await api("/api/community/leaderboard"),"users");
      return head+notice("Diese Rangliste berücksichtigt nur freigegebene Sammlungen und die tatsächliche Kartenanzahl. Marktwerte werden hier nicht veröffentlicht.")+(users.length?'<div class="data-list">'+users.map(u=>'<article class="list-item"><div class="rank-pill">#'+text(u.rank)+'</div>'+avatar(u.handle)+'<div class="list-body"><h3>'+profileLink(u.handle)+'</h3><p>'+text(u.ownedCount,0)+' registrierte Karten</p></div>'+link("Profil","#public/"+enc(u.handle),"small ghost")+'</article>').join("")+'</div>':empty("Noch keine Ranglisteneinträge","Öffentliche Sammlungen erscheinen erst, wenn die dafür erforderlichen Daten tatsächlich vorliegen."));
    }
    if(active==="reports"){
      const rows=got(await api("/api/community/reports"),"reports");
      return head+notice("Meldungen werden gespeichert. Eine automatische oder bereits abgeschlossene Moderation wird nicht behauptet.")+'<form id="reportForm" class="panel" style="margin-bottom:20px"><h2>Sammler melden</h2><div class="form-grid">'+field("Sammlername","reportHandle",input("reportHandle","","text","required maxlength=30"))+field("Grund","reportReason",input("reportReason","","text","required maxlength=100 placeholder=\"z. B. Belästigung\""))+'<div class="full">'+field("Details","reportDetails",textarea("reportDetails","","maxlength=2000"))+'</div></div><div class="form-actions"><button type="submit" class="btn primary">Meldung senden</button></div></form>'+(rows.length?'<div class="data-list">'+rows.map(x=>'<article class="list-item"><div class="list-body"><h3>'+text(x.handle||x.targetHandle,"Gemeldeter Sammler")+'</h3><p>'+text(x.reason)+' · '+date(x.createdAt)+'</p></div><span class="badge">'+text(x.status,"pending")+'</span></article>').join("")+'</div>':empty("Keine eigenen Meldungen","Du hast noch keine Meldung eingereicht."));
    }
    const data=await api("/api/community/connections");state.connections=data;
    const groups=[["Du folgst",got(data,"following"),u=>socialBtn("Nicht mehr folgen","unfollow",u.handle)+link("Nachricht","#messages/"+enc(u.handle),"small ghost")+socialBtn("Blockieren","block",u.handle)],["Deine Follower",got(data,"followers"),u=>link("Nachricht","#messages/"+enc(u.handle),"small ghost")+socialBtn("Blockieren","block",u.handle)],["Freigaben deines privaten Albums",got(data,"grants"),u=>socialBtn("Freigabe entziehen","unshare",u.handle)],["Für dich freigegebene Alben",got(data,"sharedWithMe"),u=>link("Album öffnen","#public/"+enc(u.handle),"small primary")],["Blockierte Sammler",got(data,"blocked"),u=>socialBtn("Entblockieren","unblock",u.handle)]];
    return head+'<section class="panel"><h2>Album für einen bekannten Sammler freigeben</h2><p>Die Freigabe gilt gezielt für den angegebenen Sammler und lässt dein übriges Album privat. Der Server prüft, ob der Sammler bekannt und nicht blockiert ist. Persönliche Kartenfotos bleiben privat.</p><form class="controls" id="shareForm" style="margin:15px 0 0"><div class="field grow"><label for="shareHandle">Sammlername</label>'+input("shareHandle","","text","required maxlength=30")+'</div><button class="btn primary" type="submit">Album freigeben</button></form></section>'+groups.map(([title,rows,actions])=>'<section class="section"><div class="section-title"><h2>'+title+'</h2><span class="badge">'+rows.length+'</span></div>'+(rows.length?'<div class="data-list">'+rows.map(u=>personRow(u,actions(u))).join("")+'</div>':empty("Noch keine Einträge","Diese Liste füllt sich mit deinen tatsächlichen Kontakten oder Freigaben."))+'</section>').join("");
  }
  async function messagePage(handle){
    if(!state.user)return signedOut("Nachrichten","Schreibe privat mit anderen Sammlern.");
    const threads=got(await api("/api/community/threads"),"threads");
    let chat="",active=String(handle||"");
    const head=pageHead("Nachrichten","Deine Nachrichten sind nur für die Gesprächsteilnehmer abrufbar.",link("Sammler finden","#community/people","ghost"));
    if(active){
      const res=await api("/api/community/messages/"+enc(active)),messages=got(res,"messages");
      if(messages.length){await api("/api/community/messages/"+enc(active)+"/read","POST",{}).catch(()=>{});threads.forEach(t=>{if(t.handle===active)t.unreadCount=0;});}
      chat='<section class="panel chat-panel"><div class="section-title"><div class="chat-person">'+avatar(active)+'<div><h2>'+profileLink(active)+'</h2><p>Privates Gespräch</p></div></div><div class="chip-row">'+socialBtn("Melden","reportUser",active)+socialBtn("Blockieren","block",active)+'</div></div><div class="chat-history" id="chatHistory" aria-label="Nachrichtenverlauf">'+(messages.length?messages.map(m=>'<div class="chat-bubble '+(m.from===state.user.handle||m.from===state.user.id?"mine":"theirs")+'"><p>'+escape(m.body)+'</p><small>'+escape(m.from||"Sammler")+' · '+date(m.createdAt)+'</small></div>').join(""):empty("Gespräch beginnen","Schreibe deine erste Nachricht an diesen Sammler."))+'</div>'+(res.canSend?'<form id="messageForm" data-handle="'+escape(active)+'"><div class="field"><label for="messageBody">Nachricht</label>'+textarea("messageBody","","required maxlength=2000 placeholder=\"Deine Nachricht\"")+'</div><div class="form-actions"><button class="btn primary" type="submit">Senden</button></div></form>':notice("Nachrichten sind erst nach gegenseitigem Folgen oder erfolgreichem Handel möglich. Eine Blockierung unterbindet die Kommunikation.","warning"))+'</section>';
    }else chat=empty("Wähle ein Gespräch","Öffne einen vorhandenen Thread oder beginne ein Gespräch mit einem öffentlichen bzw. bekannten Sammler.");
    const list='<section class="panel"><h2>Gespräche</h2><form id="threadForm" class="field" style="margin-bottom:17px"><label for="threadHandle">Neues Gespräch</label>'+input("threadHandle","","text","required maxlength=30 placeholder=\"Sammlername\"")+'<button class="btn small ghost" type="submit">Öffnen</button></form><div class="thread-list">'+(threads.length?threads.map(t=>'<a class="thread-row '+(t.handle===active?"active":"")+'" href="#messages/'+enc(t.handle)+'">'+avatar(t.handle)+'<div><strong>'+escape(t.handle)+'</strong><p>'+escape(String(t.lastMessage?.body||"").slice(0,80))+'</p></div>'+(t.unreadCount?'<span class="badge live">'+text(t.unreadCount)+'</span>':"")+'</a>').join(""):'<p class="card-meta">Noch keine Gespräche.</p>')+'</div></section>';
    return head+'<div class="message-layout">'+list+chat+'</div>';
  }
  async function notificationsPage(){
    if(!state.user)return signedOut("Mitteilungen","Relevante Aktivitäten und eingehende Nachrichten.");
    const result=await api("/api/community/notifications"),rows=got(result,"notifications");
    return pageHead("Mitteilungen",text(result.unreadCount,0)+" ungelesene Mitteilungen",rows.some(x=>!x.readAt)?btn("Alle als gelesen markieren","readAllNotifications","","ghost"):"")+(rows.length?'<div class="data-list">'+rows.map(x=>'<article class="list-item '+(!x.readAt?"unread-notice":"")+'"><span class="notification-symbol" aria-hidden="true">'+icon("notifications")+'</span><div class="list-body"><h3>'+escape(x.handle||"BinderGlow")+' '+escape(socialDesc(x))+'</h3><p>'+date(x.createdAt)+'</p></div><div class="list-actions">'+(!x.readAt?btn("Gelesen","readNotification",'data-id="'+escape(x.id)+'"',"small primary"):'<span class="badge">Gelesen</span>')+(x.handle&&x.type==="message"?link("Gespräch","#messages/"+enc(x.handle),"small ghost"):x.handle&&x.type==="share"?link("Freigabe ansehen","#public/"+enc(x.handle),"small ghost"):"")+'</div></article>').join("")+'</div>':empty("Alles auf dem neuesten Stand","Echte Benachrichtigungen zu deiner Community erscheinen hier.","","●"));
  }

  const orderLabels={reserved:"Reserviert",checkout_open:"Zahlung offen",paid:"Zahlung bestätigt",shipped:"Versandt",received:"Erhalten",cancelled:"Storniert",review_required:"Prüfung erforderlich"};
  const orderPending=x=>["reserved","checkout_open"].includes(x.status);
  const orderPaid=x=>x.status==="paid";
  const orderShipped=x=>x.status==="shipped";
  const orderMoney=(minor,c)=>{if(num(minor)===null)return "—";let digits=2;try{digits=new Intl.NumberFormat("de-DE",{style:"currency",currency:c}).resolvedOptions().maximumFractionDigits;}catch{}return money(Number(minor)/10**digits,c);};
  async function paymentInfo(withConnect=false){
    try{state.paymentStatus=await api("/api/payments/status");}
    catch{state.paymentStatus={enabled:false,reason:"Der Zahlungsstatus ist nicht erreichbar."};}
    if(withConnect&&state.user){try{state.connect=await api("/api/payments/connect");}catch{state.connect={enabled:false,connected:false,ready:false,reason:"Der Status des Auszahlungskontos ist nicht erreichbar."};}}
    return state.paymentStatus;
  }
  function paymentNotice(p){
    if(!p?.enabled)return notice("Zahlungsabwicklung derzeit nicht aktiviert. "+(p?.reason||"Ein freigegebener Zahlungsanbieter ist erforderlich.")+" Kaufanfragen lösen keine Zahlung aus.","warning");
    return notice((p.mode==="test"?"Testmodus: Es werden keine echten Zahlungen ausgelöst. ":"Aktiver Zahlungsanbieter: ")+"Käufe werden erst nach genehmigter Anfrage und bestätigtem Checkout zahlungswirksam. Physischer Versand bleibt in der Verantwortung der Parteien.",p.mode==="test"?"warning":"");
  }
  function connectPanel(){
    const p=state.paymentStatus||{},c=state.connect||{};
    return '<section class="panel"><div class="section-title"><h2>Verkäuferkonto &amp; Auszahlung</h2><span class="badge '+(c.ready?"live":"warning")+'">'+(c.ready?"Bereit":c.connected?"Nicht abgeschlossen":"Nicht verbunden")+'</span></div><p>'+(c.ready?"Dein Auszahlungskonto ist für die Zahlungsabwicklung bereit.":escape(c.reason||"Richte ein verifiziertes Auszahlungskonto über den Zahlungsanbieter ein, um Verkäufe abzuwickeln."))+'</p><div class="chip-row" style="margin-top:15px">'+(p.enabled&&c.enabled&&!c.ready?btn(c.connected?"Einrichtung fortsetzen":"Auszahlungskonto verbinden","connectPayment","","primary"):"")+btn("Status aktualisieren","refresh","","ghost")+'</div></section>';
  }
  async function ordersPage(){
    if(!state.user)return signedOut("Käufe & Verkäufe","Verwalte Zahlungsstatus und Versand deiner genehmigten Käufe und Verkäufe.");
    const p=await paymentInfo(true);let data;
    try{data=await api("/api/payments/orders");state.orders=got(data,"orders");}
    catch(error){state.orders=[];data={error:error.message};}
    const rows=state.orders.map(o=>{
      const buyer=o.buyer?.id===state.user.id,seller=o.seller?.id===state.user.id;
      const acts=(p.enabled?(orderPending(o)?(buyer?btn("Zur Kasse","checkoutOrder",'data-id="'+escape(o.id)+'"',"small primary"):"")+((buyer||seller)?btn("Stornieren","cancelOrder",'data-id="'+escape(o.id)+'"',"small ghost"):""):orderPaid(o)&&seller?btn("Als versandt melden","shipOrder",'data-id="'+escape(o.id)+'"',"small primary"):orderShipped(o)&&buyer?btn("Erhalt bestätigen","receiveOrder",'data-id="'+escape(o.id)+'"',"small primary"):""):"")+((buyer||seller)&&o.status==="received"?reviewButton(o.offerId):"");
      const other=buyer?o.seller:o.buyer;
      return '<article class="panel order-card"><div class="section-title"><div><h2>'+escape(o.cardName||"Bestellung")+'</h2><p>'+text(o.quantity,1)+'× · '+(buyer?"Verkäufer":seller?"Käufer":"Sammler")+': '+text(other?.handle)+'</p></div><span class="badge '+(orderPaid(o)||orderShipped(o)||["completed","received"].includes(o.status)?"live":"")+'">'+escape(orderLabels[o.status]||o.status||"Unbekannt")+'</span></div><div class="order-summary"><div><span>Bestellwert</span><strong>'+orderMoney(o.amountMinor,o.currency)+'</strong></div>'+(o.feeMinor!==undefined?'<div><span>Plattformgebühr</span><strong>'+orderMoney(o.feeMinor,o.currency)+'</strong></div>':"")+'<div><span>Erstellt</span><strong>'+date(o.createdAt)+'</strong></div></div>'+(o.mode==="test"?notice("Testbestellung. Keine echte Zahlung.","warning"):"")+(o.tracking?'<p class="card-meta">Versandreferenz: '+escape(o.tracking)+'</p>':"")+(seller&&o.shippingAddress?'<details class="section"><summary>Lieferadresse des Käufers</summary><p style="white-space:pre-line">'+escape(typeof o.shippingAddress==="string"?o.shippingAddress:Object.values(o.shippingAddress).filter(x=>typeof x==="string").join("\n"))+'</p></details>':"")+'<div class="chip-row" style="margin-top:12px">'+acts+'</div></article>';
    });
    return pageHead("Käufe & Verkäufe","Verwalte genehmigte Bestellungen, Zahlungsbestätigungen und Versand.",link("Handelsanfragen","#offers","ghost"))+paymentNotice(p)+connectPanel()+'<section class="section"><div class="section-title"><h2>Deine Bestellungen</h2></div>'+(data?.error?notice(data.error,"warning"):"")+(rows.length?'<div class="data-list">'+rows.join("")+'</div>':empty("Noch keine Bestellungen",p.enabled?"Eine vom Verkäufer genehmigte Kaufanfrage erscheint hier.":"Die Kaufanfragen bleiben verfügbar. Bestellungen können erst mit einem aktivierten Zahlungsanbieter entstehen.",link("Handelsanfragen","#offers","ghost")))+'</section>';
  }
  function goProvider(raw){
    let u;try{u=new URL(raw);}catch{throw new Error("Der Zahlungsanbieter hat keine gültige URL zurückgegeben.");}
    if(u.protocol!=="https:"||!(u.hostname==="stripe.com"||u.hostname.endsWith(".stripe.com"))||u.username||u.password)throw new Error("Die URL des Zahlungsanbieters ist nicht zulässig.");
    window.location.assign(u.href);
  }
  function openReport(handle){
    modal("Sammler melden","Beschreibe den konkreten Anlass. Die Meldung wird zur Prüfung gespeichert.",field("Sammlername","reportTarget",input("reportTarget",handle,"text","required readonly"))+field("Grund","reportReason",input("reportReason","","text","required maxlength=100"))+field("Details","reportDetails",textarea("reportDetails","","maxlength=2000"))+submitBtn("Meldung senden"),async f=>{const v=formObj(f);await api("/api/community/reports","POST",{handle,reason:v.reportReason,details:v.reportDetails});closeModal();toast("Meldung gespeichert.");});
  }
  async function socialMutation(act,handle){
    if(!guard()||!handle)return;const map={follow:["follow","POST","Du folgst diesem Sammler."],unfollow:["follow","DELETE","Du folgst diesem Sammler nicht mehr."],block:["block","POST","Sammler blockiert."],unblock:["block","DELETE","Blockierung aufgehoben."],share:["share","POST","Album für diesen Sammler freigegeben."],unshare:["share","DELETE","Albumfreigabe entzogen."]};
    const [path,method,done]=map[act];
    const execute=async()=>{await api("/api/community/"+path+"/"+enc(handle),method,method==="POST"?{}:undefined);closeModal();toast(done);if(act==="block"&&["messages","public"].includes(state.route))location.hash="#community/connections";else await renderRoute({scroll:false});};
    if(act==="block")confirmModal("Sammler blockieren?","Du blockierst "+handle+". Nachrichten und nicht erlaubte Freigaben werden vom Server unterbunden.","Blockieren",execute);
    else if(act==="share")confirmModal("Privates Album freigeben?","Du gewährst "+handle+" Zugriff auf deine freigegebenen Sammlungseinträge. Private Fotos und persönliche Kosten bleiben geschützt.","Freigeben",execute);
    else if(act==="unshare")confirmModal("Freigabe entziehen?","Dieser Sammler verliert die gezielte Freigabe deines privaten Albums.","Entziehen",execute);
    else await execute();
  }

  async function renderRoute({scroll=true}={}){
    if(state.route==="scanner"&&state.scanAbort)stopScan(false);const [r,arg]=route();state.route=labels[r]?r:"home";const serial=++renderSerial;updateChrome();main.setAttribute("aria-busy","true");if(scroll)window.scrollTo({top:0,behavior:"instant"});
    try{
      const pages={home:()=>homePage(),catalog:()=>catalogPage(serial),games:()=>gamesPage(),card:()=>detailPage(arg,serial),collection:()=>collectionPage(),portfolio:()=>portfolioPage(),wishlist:()=>wishlistPage(),market:()=>marketPage(),offers:()=>offersPage(),profile:()=>profilePage(),public:()=>publicPage(arg),scanner:()=>scannerPage(),about:()=>aboutPage(),community:()=>communityPage(arg),messages:()=>messagePage(arg),notifications:()=>notificationsPage(),orders:()=>ordersPage(),set:()=>setPage(arg,serial)};
      if(!["home","scanner","about","games","catalog"].includes(state.route))render('<div class="loading">Daten werden geladen…</div>',serial);
      render(await pages[state.route](),serial);if(serial===renderSerial&&state.route==="messages"&&$("#chatHistory"))$("#chatHistory").scrollTop=$("#chatHistory").scrollHeight;
    }catch(error){render(pageHead(labels[state.route]||"BinderGlow","Die Daten konnten noch nicht geladen werden.")+notice(error.message,"error")+btn("Erneut versuchen","refresh","","primary"),serial);}
    finally{if(serial===renderSerial)main.removeAttribute("aria-busy");}
  }
  function modal(title,subtitle,body,handler){
    dialogHandler=handler||null;dc.innerHTML='<header class="dialog-head"><div><h2>'+escape(title)+'</h2><p>'+escape(subtitle)+'</p></div><button type="button" class="icon-button dialog-close" data-action="close" aria-label="Schließen">×</button></header><form id="modalForm" class="dialog-body">'+body+'<div class="form-error" id="modalError" role="alert"></div></form>';
    if(!dialog.open)dialog.showModal();
  }
  function closeModal(){if(dialog.open)dialog.close();dialogHandler=null;}
  const submitBtn=(label="Speichern")=>'<div class="form-actions"><button type="button" class="btn ghost" data-action="close">Abbrechen</button><button type="submit" class="btn primary">'+escape(label)+'</button></div>';
  function confirmModal(title,msg,label,action){modal(title,msg,'<p class="notice warning">'+escape(msg)+'</p>'+submitBtn(label),action);}
  const formObj=f=>Object.fromEntries(new FormData(f).entries());
  function download(name,data,type="application/json"){const blob=data instanceof Blob?data:new Blob([typeof data==="string"?data:JSON.stringify(data,null,2)],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);}
  const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
  const deb64=s=>{const str=String(s).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(str+"=".repeat((4-str.length%4)%4)),c=>c.charCodeAt(0));};
  const utf8=s=>new TextEncoder().encode(s); const decoded=b=>new TextDecoder().decode(b);
  function strictB64(value,min,max){
    if(typeof value!=="string"||!value.length||value.length>Math.ceil(max*4/3)||!/^[A-Za-z0-9_-]+$/.test(value))throw new Error("Ungültige Base64url-Daten.");
    const bytes=deb64(value);if(bytes.length<min||bytes.length>max||b64(bytes)!==value)throw new Error("Ungültige Base64url-Daten.");
    return bytes;
  }
  function isCanonical32(value){try{return strictB64(value,32,32).length===32;}catch{return false;}}
  async function fingerprint(candidate){
    const pub=ownPublicKey(candidate);if(!pub)throw new Error("Ungültiger öffentlicher P-256-Schlüssel.");
    return b64(await crypto.subtle.digest("SHA-256",utf8(JSON.stringify(pub))));
  }
  function validateChallenge(id,challenge,action,accountId){
    if(typeof id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||typeof challenge!=="string")throw new Error("Die Server-Anfrage hat kein gültiges Challenge-Format.");
    let expected;if(action==="delete"){
      if(!isCanonical32(accountId))throw new Error("Ungültiger Konto-Fingerabdruck.");
      expected=["BinderGlow account deletion - irreversible",location.origin,accountId,id];
    }else{
      if(!["register","login"].includes(action))throw new Error("Unbekannte Anmeldeaktion.");
      expected=["BinderGlow authentication",location.origin,action,id];
    }
    const parts=challenge.split("\n");
    if(parts.length!==expected.length+1||!expected.every((value,i)=>parts[i]===value)||!isCanonical32(parts.at(-1)))throw new Error("Die Server-Challenge stimmt nicht mit Website, Konto und gewünschter Aktion überein. Sie wurde nicht signiert.");
  }
  async function assertIdentity(identity,expectedAccount){
    if(!identity?.privateKey||identity.privateKey.type!=="private"||identity.privateKey.extractable!==false||identity.privateKey.algorithm?.name!=="ECDSA"||identity.privateKey.algorithm?.namedCurve!=="P-256"||!identity.privateKey.usages.includes("sign")||!ownPublicKey(identity.publicKey))throw new Error("Kein gültiger privater Geräteschlüssel verfügbar. Stelle zuerst dein verschlüsseltes Backup wieder her.");
    const localId=await fingerprint(identity.publicKey);
    if(expectedAccount&&localId!==expectedAccount)throw new Error("Der Geräteschlüssel gehört nicht zum angemeldeten Konto. Stelle zuerst das Backup dieses Kontos wieder her.");
    return localId;
  }

  function openKeyDb(){
    return new Promise((resolve,reject)=>{const req=indexedDB.open("cardvestra-device",1);req.onupgradeneeded=()=>req.result.createObjectStore("identity");req.onerror=()=>reject(new Error("Gerätespeicher ist nicht verfügbar."));req.onsuccess=()=>resolve(req.result);});
  }
  async function keyGet(slot="current"){
    const db=await openKeyDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction("identity","readonly").objectStore("identity").get(slot);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(new Error("Geräteschlüssel konnte nicht gelesen werden."));});}finally{db.close();}
  }
  async function keyPut(value,slot="current"){
    const db=await openKeyDb();try{await new Promise((resolve,reject)=>{const tx=db.transaction("identity","readwrite");tx.objectStore("identity").put(value,slot);tx.oncomplete=resolve;tx.onerror=()=>reject(new Error("Geräteschlüssel konnte nicht gespeichert werden. Bewahre das Backup auf."));tx.onabort=tx.onerror;});}finally{db.close();}
  }
  async function keyDelete(slot="current"){const db=await openKeyDb();try{await new Promise((resolve,reject)=>{const tx=db.transaction("identity","readwrite");tx.objectStore("identity").delete(slot);tx.oncomplete=resolve;tx.onerror=reject;});}finally{db.close();}}
  async function backupKey(password,salt,iterations){
    if(password.length<12)throw new Error("Verwende mindestens 12 Zeichen für die Backup-Passphrase.");
    const material=await crypto.subtle.importKey("raw",utf8(password),"PBKDF2",false,["deriveKey"]);
    return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }
  async function makeIdentity(password){
    if(!window.isSecureContext||!crypto.subtle)throw new Error("Die sichere Anmeldung benötigt HTTPS oder localhost.");
    const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
    const publicKey=await crypto.subtle.exportKey("jwk",pair.publicKey),raw=await crypto.subtle.exportKey("jwk",pair.privateKey);
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=600000;
    const k=await backupKey(password,salt,iterations),data=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,utf8(JSON.stringify(raw)));
    const backup={format:"cardvestra-key-v1",kdf:"PBKDF2-SHA256",iterations,salt:b64(salt),iv:b64(iv),ciphertext:b64(data)};
    const privateKey=await crypto.subtle.importKey("jwk",raw,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
    return {publicKey,privateKey,backup};
  }
  async function restoreIdentity(file,password){
    if(!file?.size||file.size>30000)throw new Error("Wähle eine gültige BinderGlow-Backup-Datei.");
    let backup;try{backup=JSON.parse(await file.text());}catch{throw new Error("Ungültiges Backup-Dateiformat.");}
    if(!backup||backup.format!=="cardvestra-key-v1"||backup.kdf!=="PBKDF2-SHA256"||!Number.isInteger(backup.iterations)||backup.iterations<200000||backup.iterations>1000000)throw new Error("Dieses Backup-Format oder seine KDF-Einstellungen werden nicht unterstützt.");
    let salt,iv,ciphertext;try{salt=strictB64(backup.salt,16,16);iv=strictB64(backup.iv,12,12);ciphertext=strictB64(backup.ciphertext,17,10000);}catch{throw new Error("Das Backup enthält ungültige Salt-, IV- oder verschlüsselte Schlüsseldaten.");}
    let raw;try{const k=await backupKey(password,salt,backup.iterations);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},k,ciphertext);raw=JSON.parse(decoded(plain));}catch{throw new Error("Das Backup konnte nicht entschlüsselt werden. Prüfe Passphrase und Datei.");}
    const publicKey=ownPublicKey(raw);
    if(!publicKey||!isCanonical32(raw?.d))throw new Error("Das entschlüsselte Backup enthält keinen gültigen privaten P-256-Schlüssel.");
    let privateKey;
    try{
      const algorithm={name:"ECDSA",namedCurve:"P-256"};
      privateKey=await crypto.subtle.importKey("jwk",{...publicKey,d:raw.d},algorithm,false,["sign"]);
      const verifier=await crypto.subtle.importKey("jwk",publicKey,algorithm,false,["verify"]);
      const probe=crypto.getRandomValues(new Uint8Array(32)),proof=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},privateKey,probe);
      if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verifier,proof,probe))throw new Error();
    }catch{throw new Error("Der private Schlüssel passt nicht zum öffentlichen P-256-Schlüssel im Backup.");}
    return {publicKey,privateKey,backup};
  }
  async function useIdentity(identity,action,handle){
    const localId=await assertIdentity(identity);
    const publicKey=ownPublicKey(identity.publicKey),{id,challenge}=await api("/api/auth/challenge","POST",{publicKey,action});
    validateChallenge(id,challenge,action);
    const signed=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.privateKey,utf8(challenge));
    const data=await api("/api/auth/verify","POST",{id,publicKey,signature:b64(signed),...(handle?{handle}:{})});
    if(!data.user||data.user.id!==localId){
      await api("/api/auth/logout","POST",{}).catch(()=>{});
      throw new Error("Der bestätigte Konto-Fingerabdruck stimmt nicht mit deinem Geräteschlüssel überein. Anmeldung wurde abgebrochen.");
    }
    state.user=data.user;try{await keyPut(identity);}catch(e){toast(e.message,"error");}updateChrome();
  }
  function authSwitch(active){return '<div class="tabbar" style="margin:0">'+[["register","Neues Konto"],["login","Anmelden"],["restore","Wiederherstellen"]].map(([k,v])=>'<button type="button" data-action="authTab" data-mode="'+k+'" class="'+(k===active?"active":"")+'">'+v+'</button>').join("")+'</div>';}
  function openAuth(mode="register"){
    if(mode==="register"){
      modal("Loslegen","Erzeuge mit einem Klick eine schlüsselbasierte Identität. Der private Schlüssel bleibt auf deinem Gerät.",authSwitch(mode)+field("Alias (optional)","handle",input("handle","","text","minlength=3 maxlength=30 autocomplete=\"nickname\" placeholder=\"z. B. GlowCollector\""),"Ohne Alias wird deine Identität automatisch angelegt.")+field("Backup-Passphrase","password",input("password","","password","required minlength=12 autocomplete=\"new-password\""),"Mindestens 12 Zeichen; besser eine lange zufällige Passphrase mit mehreren unabhängigen Wörtern. Sie wird nur lokal zur Verschlüsselung deiner Backup-Datei verwendet.")+field("Passphrase wiederholen","password2",input("password2","","password","required minlength=12 autocomplete=\"new-password\""))+'<label class="checkbox"><input type="checkbox" required name="ack">Ich bewahre die verschlüsselte Backup-Datei und ihre Passphrase getrennt und sicher auf. Ohne verschlüsseltes Backup und seine Passphrase kann ein verlorener privater Schlüssel nicht wiederhergestellt werden.</label>'+submitBtn("Schlüssel erzeugen & Konto erstellen"),async f=>{
        const values=formObj(f);if(values.password!==values.password2)throw new Error("Die Passphrasen stimmen nicht überein.");
        const old=await keyGet().catch(()=>null);if(old&&!(await deviceReplacementAllowed()))throw new Error("Bestehenden Geräteschlüssel zuerst sichern oder mit ihm anmelden.");
        const identity=await makeIdentity(values.password);await keyPut(identity,"pending");download("binderglow-identitaet.ckkey",identity.backup);await useIdentity(identity,"register",String(values.handle).trim());await keyDelete("pending").catch(()=>{});toast("Identität erstellt. Sichere deinen Backup-Download.");closeModal();await renderRoute({scroll:false});
      });
    }else if(mode==="restore"){
      modal("Identität wiederherstellen","Entschlüssle deine Backup-Datei lokal; der private Schlüssel wird nicht übertragen.",authSwitch(mode)+field("Verschlüsselte Backup-Datei","backup",'<input type="file" id="backup" name="backup" accept=".ckkey,.json,application/json" required>')+field("Backup-Passphrase","password",input("password","","password","required autocomplete=\"current-password\""))+submitBtn("Mit Backup anmelden"),async f=>{
        const values=formObj(f);const identity=await restoreIdentity(values.backup,String(values.password));const old=await keyGet().catch(()=>null);if(old&&await fingerprint(old.publicKey).catch(()=>null)!==await fingerprint(identity.publicKey)&&!(await deviceReplacementAllowed()))throw new Error("Der vorhandene Geräteschlüssel wurde nicht ersetzt.");await useIdentity(identity,"login");toast("Identität wiederhergestellt.");closeModal();await renderRoute({scroll:false});
      });
    }else{
      modal("Wieder anmelden","Verwende den auf diesem Gerät gespeicherten kryptografischen Schlüssel.",authSwitch(mode)+'<div class="notice">Wenn dieser Browser noch keine Identität gespeichert hat, wähle „Wiederherstellen“ und nutze deine Backup-Datei.</div>'+submitBtn("Mit Geräteschlüssel anmelden"),async()=>{
        const identity=await keyGet()||await keyGet("pending");await useIdentity(identity,"login");toast("Du bist angemeldet.");closeModal();await renderRoute({scroll:false});
      });
    }
  }
  async function deviceReplacementAllowed(){return window.confirm("Auf diesem Gerät ist bereits ein BinderGlow-Schlüssel gespeichert. Wenn du eine neue Identität anlegst, wird er auf diesem Gerät ersetzt. Hast du das alte verschlüsselte Backup sicher aufbewahrt?");}
  async function getCard(id){let c=state.cache.get(String(id));if(!c){c=(await api("/api/cards/"+enc(id))).card;rememberCard(c);}if(!c)throw new Error("Karte konnte nicht geladen werden.");return c;}
  function snapshot(c){return '<div class="snapshot">'+(safeImg(c.image)?'<img src="'+safeImg(c.image)+'" alt="">':"")+'<div><h3>'+escape(cardTitle(c))+'</h3><p>'+escape(cardSubtitle(c))+'</p></div></div>';}
  const conditions=[["NM","Near Mint"],["M","Mint"],["EX","Excellent"],["GD","Good"],["LP","Lightly Played"],["MP","Moderately Played"],["HP","Heavily Played"],["DMG","Damaged"],["unknown","Unbekannt"]];
  const currencies=["EUR","USD","GBP","JPY","CAD","AUD","CHF","KRW","CNY","NZD","SEK","NOK","DKK","PLN","CZK","HKD","SGD"];
  const photoPath=(id,side)=>"/api/collection/"+enc(id)+"/images/"+side;
  const photoMimes=new Set(["image/jpeg","image/png","image/webp"]);
  const photoLabels={front:"Vorderseite",back:"Rückseite"};
  function photoSlot(item,side){
    const uploaded=!!item.images?.[side],url=photoPath(item.id,side)+"?v="+enc(item.photoVersion||"");
    return '<div id="photo-'+side+'" data-item-id="'+escape(item.id)+'" class="field"><label for="photo-file-'+side+'">'+photoLabels[side]+'</label><div class="capture-preview" style="min-height:145px;padding:8px">'+(uploaded?'<img src="'+escape(url)+'" alt="Eigenes Kartenfoto '+photoLabels[side]+'" style="max-height:160px">':'<span>Kein eigenes Foto</span>')+'</div><input id="photo-file-'+side+'" type="file" accept="image/jpeg,image/png,image/webp"><small class="help">JPEG, PNG oder WebP · max. 2 MB</small><div class="chip-row">'+btn("Hochladen","uploadPhoto",'data-id="'+escape(item.id)+'" data-side="'+side+'"',"small primary")+(uploaded?btn("Foto entfernen","removePhoto",'data-id="'+escape(item.id)+'" data-side="'+side+'"',"small ghost"):"")+'</div></div>';
  }
  function photoSection(item){
    return item?'<section class="section" style="margin:2px 0"><h3 style="margin-bottom:8px">Eigene Kartenfotos</h3><div class="notice">Fotos werden dauerhaft gespeichert und sind nur für dich sichtbar. Sie ändern nicht das öffentliche Katalogbild.</div><div class="two-col">'+photoSlot(item,"front")+photoSlot(item,"back")+'</div></section>':'<p class="card-meta">Du kannst nach dem Hinzufügen eigene Vorder- und Rückseitenfotos speichern.</p>';
  }
  async function changePhoto(el,remove=false){
    if(!guard())return;const id=el.dataset.id,side=el.dataset.side;
    if(!Object.hasOwn(photoLabels,side))throw new Error("Ungültige Fotoseite.");
    const item=state.items.find(i=>String(i.id)===String(id));if(!item)throw new Error("Sammlungseintrag nicht gefunden.");
    const file=$("#photo-file-"+side)?.files?.[0];
    if(remove){if(!window.confirm(photoLabels[side]+" wirklich entfernen?"))return;}
    else if(!file?.size||file.size>2*1024*1024||!photoMimes.has(file.type))throw new Error("Wähle ein JPEG-, PNG- oder WebP-Bild bis 2 MB.");
    el.disabled=true;const original=el.textContent;el.textContent=remove?"Entferne…":"Lade hoch…";
    try{
      const response=await fetch(photoPath(id,side),{method:remove?"DELETE":"PUT",credentials:"same-origin",headers:remove?{"Accept":"application/json"}:{"Content-Type":file.type,"Accept":"application/json"},...(remove?{}:{body:file})});
      if(!response.ok){let msg;try{const result=await response.json();msg=typeof result.error==="string"?result.error:result.error?.message||result.message;}catch{}throw new Error(msg||"Foto konnte nicht gespeichert werden ("+response.status+").");}
      item.images={...(item.images||{}),[side]:!remove};item.photoVersion=Date.now();
      const slot=$("#photo-"+side);if(slot?.dataset.itemId===String(id))slot.outerHTML=photoSlot(item,side);
      if($("#collectionGrid"))filterCollection();
      if($("#modalError"))$("#modalError").textContent="";toast(remove?"Foto entfernt.":"Foto dauerhaft gespeichert.");
    }finally{if(el.isConnected){el.disabled=false;el.textContent=original;}}
  }
  function itemForm(c,item){
    const v=item||{},cur=v.currency||"EUR";
    return snapshot(c)+'<div class="form-grid">'+field("Anzahl","quantity",input("quantity",v.quantity||1,"number","required min=1 max=10000 step=1"))+field("Zustand","condition",select("condition",conditions.map(([k,n])=>option(k,n,v.condition||"unknown")).join("")))+field("Sprache","language",input("language",v.language||c.language||"","text","maxlength=35 placeholder=\"de, en, ja …\""))+field("Variante","variant",input("variant",v.variant||c.variant||"","text","maxlength=120 placeholder=\"Standard, Foil, First Edition …\""))+field("Einzelner Kaufpreis","cost",input("cost",v.cost??"","number","min=0 step=0.01 placeholder=\"unbekannt\""),"Je Exemplar, ohne erfundenen Preis.")+field("Währung","currency",select("currency",currencies.map(k=>option(k,k,cur)).join("")))+field("Erworben am","acquiredAt",input("acquiredAt",v.acquiredAt?String(v.acquiredAt).slice(0,10):"","date"))+field("Albumordner","album",input("album",v.album||"Hauptalbum","text","maxlength=80"))+field("Grading","grading",input("grading",v.grading||"","text","maxlength=80 placeholder=\"PSA 10, CGC 9 …\""))+field("Seriennummer","serial",input("serial",v.serial||"","text","maxlength=80"))+'<div class="full">'+field("Notizen","notes",textarea("notes",v.notes||"","maxlength=2000"))+'</div></div>'+(item?'<label class="checkbox"><input type="checkbox" name="archived" '+(v.archived?"checked":"")+'> Karte archivieren</label><div class="chip-row">'+btn("Position entfernen","removeItem",'data-id="'+escape(v.id)+'"',"danger")+'</div>':"")+photoSection(item)+submitBtn(item?"Änderungen speichern":"Zum Album hinzufügen");
  }
  async function openItem(id,existing=false){
    if(!guard())return;const item=existing?state.items.find(i=>String(i.id)===String(id)):null;
    if(existing&&!item)throw new Error("Position wurde nicht gefunden.");
    const c=item?.card||await getCard(id);
    modal(existing?"Karte bearbeiten":"Karte zum Album hinzufügen","Erfasse deine tatsächlichen Exemplardaten.",itemForm(c,item),async f=>{
      const v=formObj(f),data={cardId:c.id,quantity:Number(v.quantity),condition:v.condition,language:v.language,variant:v.variant,acquiredAt:v.acquiredAt||null,cost:v.cost===""?null:Number(v.cost),currency:v.currency,notes:v.notes,album:v.album,grading:v.grading,serial:v.serial};
      if(item)data.archived=!!v.archived;
      await api(item?"/api/collection/"+enc(item.id):"/api/collection",item?"PATCH":"POST",data);
      closeModal();toast(item?"Sammlungseintrag gespeichert.":"Karte zum Album hinzugefügt.");await renderRoute({scroll:false});
    });
  }
  function openManual(game=""){
    if(!guard())return;
    if(!state.games.length){toast("Kartensysteme sind nicht verfügbar. Bitte später erneut versuchen.","error");return;}
    modal("Karte manuell erfassen","Erfasse nur Angaben einer realen Karte. Preise werden nicht automatisch erfunden.",'<div class="form-grid"><div class="full">'+field("Kartenname","name",input("name","","text","required maxlength=180"))+'</div><div class="full">'+field("Kartensystem","game",select("game",gameOpts(game||state.games[0]?.id,false)))+'</div>'+field("Set","set",input("set","","text","maxlength=160"))+field("Kartennummer","number",input("number","","text","maxlength=80"))+field("Sprache","language",input("language","","text","maxlength=35"))+field("Seltenheit","rarity",input("rarity","","text","maxlength=100"))+'<div class="full">'+field("Variante","variant",input("variant","","text","maxlength=100"))+'</div></div>'+submitBtn("Karte anlegen"),async f=>{
      const r=await api("/api/catalog","POST",formObj(f));if(!r.card?.id)throw new Error("Der Karteneintrag konnte nicht angelegt werden.");rememberCard(r.card);closeModal();location.hash=cardUrl(r.card);toast("Karte im Katalog erfasst.");
    });
  }
  function openListing(id){
    if(!guard())return;const item=state.items.find(i=>String(i.id)===String(id));if(!item)throw new Error("Sammlungseintrag nicht gefunden.");
    modal("Karte anbieten","Erstelle ein echtes Angebot. Kaufanfragen führen erst bei aktiviertem Zahlungsanbieter und Bestätigung zu einer Bestellung.",snapshot(item.card)+field("Angebotsart","kind",select("kind",option("sale","Verkauf","sale")+option("trade","Tausch","")))+field("Anzahl","quantity",input("quantity",1,"number","required min=1 max="+Number(item.quantity||1)+" step=1"))+'<div id="saleFields" class="form-grid">'+field("Angebotspreis (gesamt)","price",input("price","","number","min=0.01 step=0.01 required"))+field("Währung","currency",select("currency",currencies.map(k=>option(k,k,item.currency||"EUR")).join("")))+'</div>'+submitBtn("Angebot erstellen"),async f=>{
      const v=formObj(f);await api("/api/market","POST",{itemId:item.id,kind:v.kind,quantity:Number(v.quantity),price:v.kind==="trade"?null:Number(v.price),currency:v.currency});closeModal();toast("Angebot erstellt.");location.hash="#market";
    });
  }
  async function openOffer(id){
    if(!guard())return;const listing=state.listings.find(i=>String(i.id)===String(id));if(!listing)throw new Error("Angebot nicht gefunden.");
    let items=[];if(listing.kind==="trade"){items=got(await api("/api/collection"),"items").filter(x=>!x.archived);if(!items.length){toast("Füge zuerst reale Karten zu deiner Sammlung hinzu.","error");return;}}
    const controls=listing.kind==="trade"?'<div class="data-list"><strong>Diese Positionen im Tausch anbieten</strong>'+items.map(x=>'<label class="checkbox"><input type="checkbox" name="itemIds" value="'+escape(x.id)+'">'+escape(cardTitle(x.card))+' · '+text(x.quantity,1)+'× (gesamte Position)</label>').join("")+'</div>':notice("Kaufanfrage über "+money(listing.price,listing.currency)+". Es wird keine Zahlung ausgelöst.");
    modal(listing.kind==="trade"?"Tausch anbieten":"Kauf anfragen", "Die andere Partei kann das Angebot prüfen und antworten. Eine Anfrage allein löst keine Zahlung oder Lieferung aus.",snapshot(listing.card)+controls+field("Nachricht","message",textarea("message","","maxlength=1000 placeholder=\"Optional\""))+submitBtn("Anfrage senden"),async f=>{
      let formData=new FormData(f);const ids=formData.getAll("itemIds");if(listing.kind==="trade"&&!ids.length)throw new Error("Wähle mindestens eine Karte als Tauschangebot.");await api("/api/market/"+enc(id)+"/offer","POST",{itemIds:ids,message:String(formData.get("message")||"")});closeModal();toast("Handelsanfrage erstellt.");location.hash="#offers";
    });
  }
  function openImport(){
    if(!guard())return;
    modal("Sammlung importieren","Importiere eine BinderGlow-JSON-Datei. Prüfe den Inhalt vor der Übernahme.",field("JSON-Datei","file",'<input id="file" name="file" type="file" accept=".json,application/json" required>')+'<label class="checkbox"><input type="checkbox" required name="ack">Ich bestätige die Übernahme der enthaltenen Sammlungspositionen.</label>'+submitBtn("Sammlung importieren"),async f=>{
      const file=new FormData(f).get("file");if(file.size>5*1024*1024)throw new Error("Die Importdatei ist zu groß.");
      let parsed;try{parsed=JSON.parse(await file.text());}catch{throw new Error("Die Datei enthält kein gültiges JSON.");}
      const items=Array.isArray(parsed)?parsed:parsed.items||parsed.collection?.items||parsed.collection;if(!Array.isArray(items))throw new Error("Keine Sammlungspositionen in der Datei gefunden.");
      await api("/api/import","POST",{items});closeModal();toast("Sammlungsimport abgeschlossen.");await renderRoute({scroll:false});
    });
  }
  async function handleAction(el){
    const act=el.dataset.action,id=el.dataset.id;
    switch(act){
      case "feedMode":state.feedFollowing=el.dataset.mode==="following";await renderRoute({scroll:false});break;
      case "follow":case "unfollow":case "block":case "unblock":case "share":case "unshare":await socialMutation(act,el.dataset.handle);break;
      case "reportUser":if(guard())openReport(el.dataset.handle);break;
      case "readAllNotifications":case "readNotification":if(guard()){await api("/api/community/notifications/read","POST",act==="readAllNotifications"?{all:true}:{ids:[id]});await renderRoute({scroll:false});}break;
      case "connectPayment":if(guard()&&state.paymentStatus?.enabled){const result=await api("/api/payments/connect/onboard","POST",{});goProvider(result.url);}break;
      case "approveSale":{
        if(!guard()||!state.paymentStatus?.enabled||!state.connect?.ready)break;
        const sale=state.offers.find(x=>String(x.id)===String(id)&&x.kind==="sale"&&x.status==="pending"&&x.seller?.id===state.user.id);
        if(!sale)throw new Error("Diese Kaufanfrage ist nicht genehmigungsfähig.");
        modal("Kaufanfrage genehmigen","Die Karte wird für diesen Käufer reserviert. Der Zahlungsanbieter muss den Checkout separat bestätigen.",snapshot(sale.card)+notice(text(sale.quantity,1)+" Exemplar(e) · Käufer: "+String(sale.requester?.handle||"Sammler"))+(state.paymentStatus.mode==="test"?notice("Testmodus – keine echte Zahlung.","warning"):"")+submitBtn("Bestellung anlegen"),async()=>{await api("/api/payments/offers/"+enc(id)+"/approve","POST",{});closeModal();toast("Bestellung angelegt. Zahlung noch nicht bestätigt.");location.hash="#orders";});break;
      }
      case "reviewTrade":openReview(id);break;
      case "checkoutOrder":{
        if(!guard()||!state.paymentStatus?.enabled)break;const o=state.orders.find(x=>String(x.id)===String(id)&&x.buyer?.id===state.user.id&&orderPending(x));if(!o)throw new Error("Diese Bestellung steht nicht zur Zahlung bereit.");
        modal("Zur sicheren Kasse","Du wirst zum Zahlungsanbieter weitergeleitet. Prüfe dort Betrag und Lieferadresse.",notice(String(o.cardName||"Karte")+" · "+orderMoney(o.amountMinor,o.currency))+(o.mode==="test"?notice("Testmodus – keine echte Zahlung.","warning"):"")+submitBtn("Zum Zahlungsanbieter"),async()=>{const result=await api("/api/payments/orders/"+enc(id)+"/checkout","POST",{});if(result.url)goProvider(result.url);else{closeModal();toast("Bestellstatus aktualisiert.");await renderRoute({scroll:false});}});break;
      }
      case "cancelOrder":if(guard()&&state.paymentStatus?.enabled)confirmModal("Bestellung stornieren?","Du ziehst diese noch nicht bezahlte Bestellung zurück. Der Server prüft den aktuellen Zahlungsstatus.","Stornieren",async()=>{await api("/api/payments/orders/"+enc(id)+"/cancel","POST",{});closeModal();toast("Bestellstatus aktualisiert.");await renderRoute({scroll:false});});break;
      case "shipOrder":{
        if(!guard()||!state.paymentStatus?.enabled)break;
        modal("Versand melden","Erfasse die Sendungsnummer erst nach tatsächlichem Versand der Karte.",field("Sendungsnummer / Versandreferenz","tracking",input("tracking","","text","required maxlength=120"))+submitBtn("Versand bestätigen"),async f=>{await api("/api/payments/orders/"+enc(id)+"/ship","POST",{tracking:formObj(f).tracking});closeModal();toast("Versand gemeldet.");await renderRoute({scroll:false});});break;
      }
      case "receiveOrder":if(guard()&&state.paymentStatus?.enabled)confirmModal("Erhalt der Karte bestätigen?","Bestätige erst, wenn du die physische Karte tatsächlich erhalten und geprüft hast.","Erhalt bestätigen",async()=>{await api("/api/payments/orders/"+enc(id)+"/receive","POST",{});closeModal();toast("Erhalt bestätigt.");await renderRoute({scroll:false});});break;
      case "close":closeModal();break;
      case "auth":openAuth("register");break;
      case "authTab":openAuth(el.dataset.mode);break;
      case "refresh":await renderRoute({scroll:false});break;
      case "manual":openManual(state.catalogFilters.game);break;
      case "game":state.catalogFilters={q:"",game:id,sort:"name"};if(state.route==="catalog")await renderRoute();else location.hash="#catalog";break;
      case "add":await openItem(id);break;
      case "edit":await openItem(id,true);break;
      case "uploadPhoto":await changePhoto(el,false);break;
      case "removePhoto":await changePhoto(el,true);break;
      case "removeItem":confirmModal("Position entfernen?","Diese Sammlungskarte wird dauerhaft entfernt. Bestehende Angebote können das Entfernen verhindern.","Entfernen",async()=>{await api("/api/collection/"+enc(id),"DELETE");closeModal();toast("Position entfernt.");await renderRoute({scroll:false});});break;
      case "cancelScan":stopScan(true);break;
      case "scanSuggestion":{const q=$("#scanQuery");if(q){q.value=String(el.dataset.value||"").slice(0,120);q.focus();}break;}
      case "catalogPage":{const n=Number(el.dataset.page);if(Number.isInteger(n)&&n>=1){state.catalogFilters.page=n;await renderRoute();}break;}
      case "catalogReset":{const {q,game}=state.catalogFilters;state.catalogFilters={q,game,sort:"name"};await renderRoute({scroll:false});break;}
      case "setPage":{const n=Number(el.dataset.page);if(Number.isInteger(n)&&n>=1){state.setPageNum=n;await renderRoute();}break;}
      case "newAlert":await openPriceAlert(id);break;
      case "removeAlert":if(guard()){await api("/api/alerts/"+enc(id),"DELETE");toast("Preisalarm entfernt.");await renderRoute({scroll:false});}break;
      case "readAlerts":if(guard()){await api("/api/alerts/read","POST",{all:true});await renderRoute({scroll:false});}break;
      case "wish":if(guard()){await api("/api/wishlist","POST",{cardId:id});toast("Auf deine Wunschliste gesetzt.");}break;
      case "unwish":if(guard()){await api("/api/wishlist/"+enc(id),"DELETE");toast("Von Wunschliste entfernt.");await renderRoute({scroll:false});}break;
      case "list":openListing(id);break;
      case "unlist":confirmModal("Angebot zurückziehen?","Das Angebot wird vom Marktplatz genommen.","Zurückziehen",async()=>{await api("/api/market/"+enc(id),"DELETE");closeModal();toast("Angebot zurückgezogen.");await renderRoute({scroll:false});});break;
      case "offer":await openOffer(id);break;
      case "respond":{
        const decision=el.dataset.decision,x=state.offers.find(o=>String(o.id)===String(id));if(!x)throw new Error("Anfrage nicht gefunden.");
        const trade=x.kind==="trade",to=decision==="accept"?"Zustimmen":decision==="decline"?"Ablehnen":"Zurückziehen";
        const detail=x=>[x?.condition,x?.language,x?.variant,x?.grading,x?.serial? "Seriennr. "+x.serial:null].filter(Boolean).join(" · ");
        const terms=decision==="accept"?(trade?'<strong>Du bestätigst diesen Tausch der digitalen Sammlungseinträge.</strong><p>Physischer Versand oder tatsächliche Übergabe werden nicht verifiziert oder organisiert.</p><div class="notice"><b>Geliste Karte:</b> '+escape(cardTitle(x.card))+' · '+text(x.quantity||x.listingQuantity,1)+'× '+escape(detail(x))+'<br><b>Tauschkarten:</b><br>'+got(x,"items").map(i=>escape(cardTitle(i.card))+' · '+text(i.quantity,1)+'× '+escape(detail(i))).join("<br>")+'</div>':'<div class="notice">Du stimmst der Kaufanfrage zu. Es findet keine Zahlung, kein Versand und noch keine digitale Kartenübertragung statt.</div>'):'<p class="notice">Bestätige die Statusänderung dieser Anfrage.</p>';
        modal("Handelsanfrage "+to.toLowerCase(), "Prüfe die Angaben vor der Bestätigung.",terms+submitBtn(to),async()=>{await api("/api/offers/"+enc(id)+"/respond","POST",{decision});closeModal();toast("Handelsanfrage aktualisiert.");await renderRoute({scroll:false});});break;
      }
      case "flip":$("#detailFace")?.classList.toggle("flipped");break;
      case "refreshPortfolio":{if(!guard())break;el.disabled=true;el.textContent="Aktualisiere…";try{const result=await api("/api/portfolio/refresh","POST",{});toast(result.refreshed+" Karte(n) aktualisiert"+(result.errors?", "+result.errors+" Quellenfehler":"")+".");await renderRoute({scroll:false});}finally{el.disabled=false;el.textContent="Marktpreise aktualisieren";}break;}
      case "period":$$(".periods button",main).forEach(b=>b.classList.toggle("active",b===el));$("#chartArea").innerHTML=historyChart(state.history,el.dataset.days==="all"?Infinity:Number(el.dataset.days));break;
      case "import":openImport();break;
      case "export":if(guard()){const data=await api("/api/export");download("binderglow-export-"+new Date().toISOString().slice(0,10)+".json",data);toast("Datenexport heruntergeladen.");}break;
      case "logout":await api("/api/auth/logout","POST",{});state.user=null;state.connections=null;state.orders=[];state.connect=null;state.profilePublicKey=null;state.reviewedOffers.clear();toast("Du wurdest abgemeldet.");updateChrome();await renderRoute({scroll:false});break;
      case "copyFingerprint":if(guard()){const fp=state.user.id;if(!isCanonical32(fp))throw new Error("Kein gültiger öffentlicher Fingerabdruck verfügbar.");await copyText(fp);}break;
      case "copyPublicKey":if(guard()){const pub=await verifiedPublicKey(state.profilePublicKey,state.user.id);if(!pub)throw new Error("Kein bestätigter öffentlicher Schlüssel verfügbar.");await copyText(JSON.stringify(pub,null,2));}break;
      case "revokeOtherSessions":if(guard())confirmModal("Andere Sitzungen abmelden?","Alle anderen angemeldeten Geräte und Browser werden abgemeldet. Diese Sitzung bleibt bestehen.","Andere abmelden",async()=>{const r=await api("/api/auth/sessions/revoke-other","POST",{});closeModal();toast((Number.isFinite(Number(r.revoked))?Number(r.revoked):"Alle anderen")+" Sitzung(en) abgemeldet.");await renderRoute({scroll:false});});break;
      case "revokeSession":if(guard()&&id)confirmModal("Sitzung abmelden?","Diese andere Sitzung kann danach nicht mehr auf dein Konto zugreifen.","Abmelden",async()=>{await api("/api/auth/sessions/"+enc(id)+"/revoke","POST",{});closeModal();toast("Sitzung abgemeldet.");await renderRoute({scroll:false});});break;
      case "keybackup":{if(!guard())break;const identity=await keyGet().catch(()=>null);await assertIdentity(identity,state.user.id);if(!identity?.backup)throw new Error("Für dieses Gerät ist keine verschlüsselte Backup-Datei vorhanden.");download("binderglow-identitaet.ckkey",identity.backup);toast("Verschlüsseltes Backup heruntergeladen.");break;}
      case "deleteAccount":modal("Konto dauerhaft löschen","Dein Konto und die zugehörigen Daten werden endgültig gelöscht, soweit keine Aufbewahrungspflichten bestehen. Der private Schlüssel dieses Kontos muss auf dem Gerät vorhanden sein.",notice("Die Löschung ist nicht rückgängig zu machen.","warning")+field('Zur Bestätigung LÖSCHEN eingeben',"confirm",input("confirm","","text","required autocomplete=\"off\""))+submitBtn("Konto löschen"),async f=>{if(formObj(f).confirm!=="LÖSCHEN")throw new Error("Bitte gib LÖSCHEN ein.");
        if(!state.user?.id)throw new Error("Melde dich zuerst an.");
        const identity=await keyGet().catch(()=>null);const accountId=await assertIdentity(identity,state.user.id);
        const {id,challenge}=await api("/api/auth/delete-challenge","POST",{});
        validateChallenge(id,challenge,"delete",accountId);
        const signed=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},identity.privateKey,utf8(challenge));
        await api("/api/account","DELETE",{id,signature:b64(signed)});await keyDelete().catch(()=>{});await keyDelete("pending").catch(()=>{});state.user=null;closeModal();toast("Konto gelöscht.");location.hash="#home";await renderRoute();});break;
    }
  }
  function stopScan(show=false){
    const c=state.scanAbort;state.scanAbort=null;if(c)c.abort();
    if(show&&$("#ocrStatus"))$("#ocrStatus").textContent="Texterkennung abgebrochen. Du kannst weiterhin anhand des Fotos manuell suchen.";
    if($("#ocrProgressWrap"))$("#ocrProgressWrap").hidden=true;
  }
  async function onScannerInput(file){
    if(!file?.size)return;stopScan(false);
    if(file.size>10*1024*1024||!/^image\/(?:png|jpeg|webp|bmp|x-ms-bmp|gif|avif)$/i.test(file.type)){toast("Bitte verwende ein JPEG-, PNG-, WebP-, GIF-, BMP- oder AVIF-Bild bis 10 MB.","error");return;}
    if(state.scannerUrl)URL.revokeObjectURL(state.scannerUrl);state.scannerUrl=URL.createObjectURL(file);
    const img=new Image();img.src=state.scannerUrl;img.alt="Dein Kartenfoto";$("#capturePreview").replaceChildren(img);
    $("#ocrOutput").replaceChildren();
    const controller=new AbortController();state.scanAbort=controller;
    const isActive=()=>state.scanAbort===controller&&state.route==="scanner"&&!controller.signal.aborted&&!!$("#ocrStatus");
    $("#ocrStatus").textContent="Lokale Texterkennung wird gestartet…";$("#ocrProgressWrap").hidden=false;$("#ocrProgress").removeAttribute("value");
    const statuses={"initializing":"OCR-Modul wird gestartet","loading tesseract core":"Lokaler OCR-Kern wird geladen","initializing tesseract":"Texterkennung wird vorbereitet","loading language traineddata":"Sprachdaten werden geladen","initializing api":"OCR-Engine wird vorbereitet","recognizing text":"Sichtbarer Kartentext wird gelesen","loading language trained data":"Sprachdaten werden geladen"};
    try{
      const {recognizeCardPhoto}=await import("/ocr/cardvestra-ocr.mjs");
      if(!isActive())return;
      const result=await recognizeCardPhoto(file,{signal:controller.signal,onProgress:({status,progress})=>{
        if(!isActive())return;const p=Number(progress);
        $("#ocrStatus").textContent=(statuses[status]||"Lokale Texterkennung läuft")+(Number.isFinite(p)?": "+Math.round(Math.max(0,Math.min(1,p))*100)+" %":"")+"…";
        if(Number.isFinite(p))$("#ocrProgress").value=Math.max(0,Math.min(1,p));else $("#ocrProgress").removeAttribute("value");
      }});
      if(!isActive())return;
      const resultText=String(result?.text||"").trim(),confidence=num(result?.confidence),suggestions=Array.isArray(result?.suggestions)?result.suggestions.filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim().slice(0,120)).slice(0,5):[];
      $("#ocrStatus").textContent=resultText?"Lokale Texterkennung abgeschlossen. Prüfe die Ergebnisse am Original.":"Kein zuverlässig lesbarer Text erkannt. Du kannst manuell suchen.";
      $("#ocrOutput").innerHTML=(suggestions.length?'<div class="section"><h3>Suchvorschläge</h3><div class="chip-row" style="margin-top:10px">'+suggestions.map(v=>btn(v,"scanSuggestion",'data-value="'+escape(v)+'"',"small primary")).join("")+'</div></div>':"")+(resultText?'<details class="section" open><summary>Erkannter Kartentext</summary><p class="card-meta" style="margin:8px 0">'+(confidence===null?"Keine OCR-Konfidenz verfügbar.":"OCR-Textkonfidenz: "+Math.max(0,Math.min(100,Math.round(confidence)))+" %.")+' Kein Nachweis der Kartenidentität.</p><pre class="ocr-raw">'+escape(resultText.slice(0,8000))+'</pre></details>':"");
      // Do not touch the user's typed query; only explicit suggestion selection changes it.
    }catch(error){if(isActive()){$("#ocrStatus").textContent="Texterkennung nicht verfügbar: "+String(error?.message||"Unbekannter Fehler")+". Verwende die manuelle Suche anhand des Fotos.";} }
    finally{if(state.scanAbort===controller){state.scanAbort=null;if($("#ocrProgressWrap"))$("#ocrProgressWrap").hidden=true;}}
  }
  function searchFrom(q,game=""){
    state.catalogFilters={q:q.trim(),game,sort:"name"};if(state.route==="catalog")renderRoute();else location.hash="#catalog";
  }
  document.addEventListener("click",event=>{
    const action=event.target.closest("[data-action]");if(action){event.preventDefault();if(action.disabled)return;Promise.resolve(handleAction(action)).catch(e=>{if(dialog.open&&$("#modalError"))$("#modalError").textContent=e.message;else toast(e.message,"error");});}
    if(event.target.closest(".nav-link"))closeDrawer();
  });
  document.addEventListener("submit",async event=>{
    const f=event.target;if(!(f instanceof HTMLFormElement))return;event.preventDefault();
    let b=f.querySelector('button[type="submit"]');if(b)b.disabled=true;
    try{
      const data=formObj(f);
      if(f.id==="globalSearch"){searchFrom(String(data.q||""));$("#globalQuery").value="";}
      else if(f.id==="catalogRefine"){if(data.cmin!==""&&data.cmax!==""&&Number(data.cmin)>Number(data.cmax))throw new Error("Der Mindestpreis darf nicht über dem Höchstpreis liegen.");Object.assign(state.catalogFilters,{set:data.cset,number:data.cnumber,language:data.clang,rarity:data.crarity,min:data.cmin,max:data.cmax,sort:data.cs,page:1});await renderRoute({scroll:false});}
      else if(f.id==="catalogForm"){state.catalogFilters={q:String(data.cq||"").trim(),game:String(data.cg||""),sort:"name"};state.catalogResult=null;await renderRoute({scroll:false});}
      else if(f.id==="scanForm"){searchFrom(String(data.scanQuery||""),String(data.scanGame||""));}
      else if(f.id==="peopleForm"){const query=String(data.peopleQuery||"").trim();if(query.length>64||query&&/[^A-Za-z0-9_.-]/.test(query))throw new Error("Gib einen Alias oder einen vollständigen öffentlichen Schlüssel-Fingerabdruck ein – keine privaten Daten.");state.peopleQuery=query;await renderRoute({scroll:false});}
      else if(f.id==="threadForm"){const handle=String(data.threadHandle||"").trim();if(handle)location.hash="#messages/"+enc(handle);}
      else if(f.id==="messageForm"){await api("/api/community/messages/"+enc(f.dataset.handle),"POST",{body:String(data.messageBody||"").trim()});toast("Nachricht gesendet.");await renderRoute({scroll:false});}
      else if(f.id==="shareForm"){await socialMutation("share",String(data.shareHandle||"").trim());}
      else if(f.id==="reportForm"){await api("/api/community/reports","POST",{handle:String(data.reportHandle||"").trim(),reason:String(data.reportReason||"").trim(),details:String(data.reportDetails||"").trim()});toast("Meldung gespeichert.");await renderRoute({scroll:false});}
      else if(f.id==="profileForm"){const handle=String(data.profileHandle||"").trim();const result=await api("/api/profile","PATCH",{visibility:data.visibility,...(handle?{handle}:{})});state.user={...state.user,visibility:data.visibility,...(result.user||{})};toast("Profil gespeichert.");await renderRoute({scroll:false});}
      else if(f.id==="modalForm"&&dialogHandler){$("#modalError").textContent="";await dialogHandler(f);}
    }catch(error){if(f.id==="modalForm"&&$("#modalError"))$("#modalError").textContent=error.message;else toast(error.message,"error");}
    finally{if(b)b.disabled=false;}
  });
  document.addEventListener("input",event=>{if(event.target.id==="filterItems")filterCollection();});
  document.addEventListener("change",event=>{
    const e=event.target;if(e.id==="filterAlbum"||e.id==="filterArchive")filterCollection();
    if(e.id==="cameraPhoto"||e.id==="galleryPhoto")onScannerInput(e.files?.[0]).catch(err=>toast(err.message,"error"));
    if(e.id==="kind"&&$("#saleFields")){const trade=e.value==="trade";$("#saleFields").hidden=trade;$("#price").required=!trade;$("#price").disabled=trade;}
  });
  function closeDrawer(){$("#sidebar").classList.remove("open");$("#drawerOverlay").hidden=true;$("#menuToggle").setAttribute("aria-expanded","false");}
  $("#menuToggle").addEventListener("click",()=>{const open=$("#sidebar").classList.toggle("open");$("#drawerOverlay").hidden=!open;$("#menuToggle").setAttribute("aria-expanded",String(open));});
  $("#drawerOverlay").addEventListener("click",closeDrawer);dialog.addEventListener("click",e=>{if(e.target===dialog)closeModal();});dialog.addEventListener("close",()=>{dialogHandler=null;});
  window.addEventListener("hashchange",()=>{closeDrawer();stopScan(false);if(state.scannerUrl){URL.revokeObjectURL(state.scannerUrl);state.scannerUrl=null;}renderRoute();});
  async function init(){
    updateChrome();
    let errors=[];
    await Promise.all([api("/api/me").then(x=>state.user=x.user||null).catch(e=>errors.push(e.message)),api("/api/games").then(x=>state.games=got(x,"games")).catch(e=>errors.push(e.message))]);
    if(errors.length)toast("Ein Teil der Startdaten ist nicht erreichbar.","error");
    await renderRoute();
  }
  init();
})();
