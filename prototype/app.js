// Search page (recommender.html) and explanation page (how.html). Data comes from data.js.
const AL={pescado:"pescado",leche:"leche",gluten:"gluten",crustaceos:"crustáceos",mani:"maní",huevo:"huevo",moluscos:"moluscos",soya:"soya",frutos_secos:"frutos secos",sesamo:"sésamo"};
const CL={PlatoVegetariano:"vegetariano",PlatoVegano:"vegano",PlatoBajoEnCalorias:"bajo en calorías",PlatoAltoEnProteinas:"alto en proteínas",PlatoAptoParaPerdidaDePeso:"para perder peso",PlatoAptoParaMantenimientoDePeso:"para mantener peso"};
const MEAT=["carne","carne_grasa","grasa_animal","ave","pescado","marisco"];
const PREFIXES="PREFIX pf: <https://thunderfruit.github.io/peruvian-food-ontology/ontology#>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n";
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fold=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
const params=new URLSearchParams(location.search);

// filters: URL first, then the allergies remembered in this browser. Only known values get into the query.
const CITIES=[...new Set(DISHES.map(d=>d.city).filter(Boolean))].sort();
const VALID={diet:["PlatoVegetariano","PlatoVegano"],profile:Object.keys(CL).slice(2),region:["Costa","Sierra","Selva"],city:CITIES};
const KEYS=Object.keys(VALID);
function remembered(){try{return JSON.parse(localStorage.getItem("pf-alg"))||[]}catch{return []}}
const state={alg:(params.has("alg")?params.getAll("alg"):remembered()).filter(a=>Object.hasOwn(AL,a))};
for(const k of KEYS) state[k]=VALID[k].includes(params.get(k))?params.get(k):"";

// only a local server may replace the public one: another host could mark an unsafe dish as safe
const SERVER=/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(params.get("server"))?params.get("server"):"https://peruvian-food-ontology.onrender.com";

function queryString(extra={}){
  const p=new URLSearchParams(extra);
  state.alg.forEach(a=>p.append("alg",a));
  if(!state.alg.length) p.append("alg","");
  for(const k of KEYS) if(state[k]) p.set(k,state[k]);
  if(params.has("server")) p.set("server",SERVER);
  return "?"+p;
}

function sparql(){
  const l=["SELECT DISTINCT ?nombre WHERE {","  ?plato a pf:Plato ; rdfs:label ?nombre ."];
  if(state.region) l.push(`  ?plato pf:region pf:${state.region} .`);
  if(state.city) l.push(`  ?plato pf:ciudad ${JSON.stringify(state.city)} .`);
  if(state.diet) l.push(`  ?plato a pf:${state.diet} .`);
  if(state.profile) l.push(`  ?plato a pf:${state.profile} .`);
  if(state.alg.length) l.push(`  FILTER NOT EXISTS { ?plato pf:contieneAlergeno ?a .\n    VALUES ?a { ${state.alg.map(a=>"pf:alergeno_"+a).join(" ")} } }`);
  return PREFIXES+[...l,"} ORDER BY ?nombre"].join("\n");
}

const names=a=>a.map(x=>AL[x]||x).join(", ");
const place=d=>[d.region,d.city].filter(Boolean).join(", ");
const clash=d=>d.alg.filter(a=>state.alg.includes(a));
// each filter: [title, active, dish passes, reason if not]
const filters=()=>[
  ["Región y ciudad",state.region||state.city,d=>(!state.region||d.region===state.region)&&(!state.city||d.city===state.city),d=>"es de "+place(d)],
  ["Dieta",state.diet,d=>!state.diet||d.classes.includes(state.diet),d=>"no es "+CL[state.diet]],
  ["Objetivo",state.profile,d=>!state.profile||d.classes.includes(state.profile),d=>"no es "+CL[state.profile]],
  ["Alergias",state.alg.length,d=>!clash(d).length,d=>"contiene "+names(clash(d))]];

// The list appears at once from the local copy; the server answer then confirms it.
// A dish is only offered when both agree.
let confirmed=null; // {query, fits:Set}
function reasons(d){
  const out=filters().filter(([,,ok])=>!ok(d)).map(([,,,why])=>why(d));
  if(!out.length&&confirmed&&confirmed.query===sparql()&&!confirmed.fits.has(d.n)) out.push("el servidor lo descarta");
  return out;
}

let request=0;
async function confirmWithServer(done){
  const query=sparql(), mine=++request, badge=$("#server");
  badge.textContent="Copia local. Consultando al servidor, puede tardar un minuto"; badge.className="";
  try{
    const r=await fetch(SERVER+"/platos/query",{method:"POST",signal:AbortSignal.timeout(90000),
      headers:{"Content-Type":"application/x-www-form-urlencoded",Accept:"application/sparql-results+json"},body:"query="+encodeURIComponent(query)});
    if(!r.ok) throw new Error(r.status);
    const fits=new Set((await r.json()).results.bindings.map(b=>b.nombre.value));
    if(mine!==request) return;
    const local=DISHES.filter(d=>filters().every(([,,ok])=>ok(d)));
    const same=local.length===fits.size&&local.every(d=>fits.has(d.n));
    confirmed={query,fits};
    badge.textContent=same?"Confirmado por el servidor":"El servidor difiere de la copia: solo se muestran los aptos en ambos";
    badge.className=same?"ready":"down";
    done();
  }catch{
    if(mine!==request) return;
    badge.textContent="Copia local. Sin conexión con el servidor"; badge.className="down";
  }
}

const tag=(text,bad)=>`<span class="tag${bad?" bad":""}">${esc(text)}</span>`;
const tags=l=>`<div class="tags">${l.join("")||"<small>Nada en este paso.</small>"}</div>`;
const photo=d=>d.img?`<img class="plate" src="img/${esc(d.img)}" alt="" loading="lazy">`:`<span class="plate none">${esc(d.n[0])}<small>sin foto</small></span>`;
const hits=i=>i.alg.some(a=>state.alg.includes(a));
const breaksDiet=i=>state.diet&&(MEAT.includes(i.type)||(state.diet==="PlatoVegano"&&["lacteo","huevo","miel"].includes(i.type)));
const alias=i=>i.same?`${i.n} (es ${i.same.toLowerCase()})`:i.n;
const ingredientTag=i=>tag(i.alg.length?`${alias(i)}: ${names(i.alg)}`:alias(i),hits(i)||breaksDiet(i));
const bad=i=>hits(i)||breaksDiet(i);
const group=(title,list)=>list.length?`<h3>${esc(title)}</h3><div class="tags">${list.map(ingredientTag).join("")}</div>`:"";
const classTags=d=>d.classes.filter(c=>CL[c]).map(c=>tag(CL[c]));
// sauces and doughs: ingredients that bring others
const parts=d=>[...new Set(d.ing.flatMap(i=>i.via))].map(p=>[p,d.ing.filter(i=>i.via.includes(p))]);
const ownIngredients=d=>d.ing.filter(i=>!i.same);
const MOST_INGREDIENTS=Math.max(...DISHES.map(d=>ownIngredients(d).length));

function tile(title,value,total,kind){
  const segments=Math.min(total,10), on=Math.round(value/total*segments);
  return `<div class="tile ${kind}"><span>${title}</span><b>${value}</b><span class="seg">${Array.from({length:segments},(_,i)=>`<i${i<on?' class="on"':""}></i>`).join("")}</span><small>de ${total}</small></div>`;
}
// apt dishes sharing the most ingredients with a discarded one
function swaps(d){
  const mine=new Set(d.ing.map(i=>i.n)), shared=x=>x.ing.filter(i=>mine.has(i.n)).length;
  return DISHES.filter(x=>x!==d&&!reasons(x).length&&shared(x)).sort((a,b)=>shared(b)-shared(a)).slice(0,3);
}

function detail(d){
  const out=reasons(d), own=ownIngredients(d), classes=classTags(d), others=out.length?swaps(d):[];
  const loose=own.filter(i=>!i.via.length&&!parts(d).some(([p])=>p===i.n));
  const verdict=out.length?`<p class="bad">No cumple: ${esc(out.join("; "))}.</p>`:`<p>${state.alg.length?"Sin tus alérgenos según la receta.":"Marca tus alergias para evaluarlo."}</p>`;
  return `<div class="sheet ${d.region.toLowerCase()}"><button class="close" type="button">Cerrar</button><div class="shot">${photo(d)}</div><div class="info">
  <h2 id="pt">${esc(d.n)}</h2><div class="tags">${tag(place(d))}${tag(d.tech)}</div>${verdict}
  <div class="tiles">${tile("Alérgenos",d.alg.length,Object.keys(AL).length,"no")}${tile("Ingredientes",own.length,MOST_INGREDIENTS,"warn")}${tile("Dietas y objetivos",classes.length,Object.keys(CL).length,"ok")}</div>
  ${group("Lo que choca contigo",own.filter(bad))}
  ${parts(d).map(([p,list])=>group(p+" lleva",list.filter(i=>!i.same))).join("")}
  ${group("Otros ingredientes",loose.filter(i=>!bad(i)))}
  ${d.cross.length?`<h3>Contaminación cruzada posible</h3><div class="tags">${d.cross.map(a=>tag(AL[a],state.alg.includes(a))).join("")}</div>`:""}
  ${classes.length?`<h3>El sistema lo clasifica como</h3><div class="tags">${classes.join("")}</div>`:""}
  ${others.length?`<h3>En su lugar puedes pedir</h3><div class="swaps">${others.map(x=>`<button type="button" data-n="${esc(x.n)}">${photo(x)}<span>${esc(x.n)}</span></button>`).join("")}</div>`:""}
  <p><small>Fuente de la receta: ${esc(d.src)}</small></p>
  ${d.credit?`<p><small>Foto: <a href="${esc(d.credit)}">${esc(d.author||"ver autor")}, ${esc(d.license)}</a></small></p>`:""}
  <div class="actions"><a class="main" href="how.html${esc(queryString({plato:d.n}))}">Cómo se dedujo</a><button type="button" data-step="-1">Anterior</button><button type="button" data-step="1">Siguiente</button><button type="button" class="share" data-dish="${esc(d.n)}">Copiar enlace</button></div>
  </div></div>`;
}

async function copyLink(button){
  const dish=button.dataset.dish||$("#pick")?.value;
  const url=location.href.split(/[?#]/)[0]+queryString(dish?{plato:dish}:{});
  try{await navigator.clipboard.writeText(url); button.textContent="Enlace copiado"}
  catch{prompt("Copia el enlace",url)}
}
document.addEventListener("click",e=>{const b=e.target.closest(".share"); if(b) copyLink(b)});

function searchPage(){
  let current="", shown=[], showOut=false;
  const panel=$("#panel"), card=$("#card");

  function open(name,from){
    const d=DISHES.find(x=>x.n===name); if(!d) return;
    current=name; panel.innerHTML=detail(d);
    const wasOpen=panel.open;
    if(!wasOpen) panel.showModal();
    panel.scrollTop=0;
    // the window jumps from the pressed card to the centre
    if(wasOpen||!from||matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a=from.getBoundingClientRect(), b=panel.getBoundingClientRect();
    panel.animate([{transform:`translate(${a.x+a.width/2-b.x-b.width/2}px,${a.y+a.height/2-b.y-b.height/2}px) scale(${a.width/b.width})`,opacity:0},{transform:"none",opacity:1}],{duration:280,easing:"cubic-bezier(.2,.8,.2,1)"});
  }

  function dishCard(d,q){
    const out=reasons(d), judged=q&&filters().some(f=>f[1]);
    const status=out.length?"no":d.alg.length?"warn":"ok";
    const has=d.alg.length?"contiene "+names(d.alg):"sin alérgenos del catálogo";
    const verdict=out.length?`<span class="verdict bad">${judged?"No: ":""}${esc(out.join("; "))}</span>`:`<span class="verdict">${judged&&state.alg.length?"Sin tus alérgenos; ":""}${esc(has)}</span>`;
    const chosen=ownIngredients(d).sort((x,y)=>hits(y)-hits(x)||!!y.alg.length-!!x.alg.length);
    const chips=chosen.slice(0,4).map(x=>tag(x.n,hits(x))).join("")+(chosen.length>4?`<span class="more">y ${chosen.length-4} más</span>`:"");
    const found=q&&!fold(d.n).includes(q)?`<small>lleva ${esc(d.ing.find(i=>fold(i.n).includes(q)).n.toLowerCase())}</small>`:"";
    return `<li><button type="button" class="card ${d.region.toLowerCase()} s-${status}" data-n="${esc(d.n)}">${photo(d)}
    <span class="body"><span class="where"><i></i>${esc(place(d))}</span><span class="name">${esc(d.n)}</span>${found}<span class="tags">${tag(d.tech)}${chips}</span>${verdict}</span></button></li>`;
  }

  function render(){
    const q=fold($("#q").value.trim());
    const fits=DISHES.filter(d=>!reasons(d).length), out=DISHES.filter(d=>reasons(d).length);
    // searching also lists the dishes that do not fit, with the reason
    const matches=d=>fold(d.n).includes(q)||d.ing.some(i=>fold(i.n).includes(q));
    const list=[...(q?DISHES.filter(matches):showOut?out:fits)].sort((a,b)=>!!b.img-!!a.img);
    shown=list.map(d=>d.n);
    $("#count").textContent=q?`${list.length} resultados`:showOut?`${out.length} no aptos`:`${fits.length} platos para ti`;
    $("#toggle").textContent=showOut?"Ver los aptos":`Ver ${out.length} no aptos`;
    $("#toggle").hidden=!!q||!out.length;
    $("#results").innerHTML=list.map(d=>dishCard(d,q)).join("")||"<li>Nada coincide. Quita un filtro o cambia la búsqueda.</li>";
    $("#nav").href="how.html"+queryString();
    document.querySelectorAll("#regions button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.r===state.region));
    const active=state.alg.length+KEYS.filter(k=>state[k]).length;
    $("#openf").textContent=active?`Filtros (${active})`:"Filtros";
  }

  function read(){
    state.alg=[...document.querySelectorAll("#allergens input:checked")].map(x=>x.value);
    for(const k of KEYS) state[k]=$("#"+k).value;
    localStorage.setItem("pf-alg",JSON.stringify(state.alg));
    render(); confirmWithServer(render);
  }

  $("#allergens").innerHTML=Object.entries(AL).map(([v,t])=>`<label><input type="checkbox" value="${v}" ${state.alg.includes(v)?"checked":""}><span>${t} <em>${DISHES.filter(d=>d.alg.includes(v)).length}</em></span></label>`).join("");
  $("#city").insertAdjacentHTML("beforeend",CITIES.map(c=>`<option>${esc(c)}</option>`).join(""));
  for(const k of KEYS) $("#"+k).value=state[k];
  $("#more").open=KEYS.some(k=>state[k]);
  $("#q").value=params.get("q")||"";

  $("#f").addEventListener("change",read);
  $("#f").addEventListener("reset",e=>{
    e.preventDefault();
    document.querySelectorAll("#allergens input").forEach(x=>x.checked=false);
    for(const k of KEYS) $("#"+k).value="";
    $("#q").value=""; showOut=false; read();
  });
  $("#q").addEventListener("input",render);
  $("#toggle").addEventListener("click",()=>{showOut=!showOut; render()});
  $("#regions").addEventListener("click",e=>{const b=e.target.closest("button[data-r]"); if(b){$("#region").value=b.dataset.r; read()}});
  $("#results").addEventListener("click",e=>{const b=e.target.closest("button[data-n]"); if(b) open(b.dataset.n,b)});
  panel.addEventListener("click",e=>{
    const swap=e.target.closest("button[data-n]"), move=e.target.closest("button[data-step]");
    if(swap) open(swap.dataset.n);
    else if(move&&shown.length) open(shown[(shown.indexOf(current)+Number(move.dataset.step)+shown.length)%shown.length]);
    else if(e.target===panel||e.target.closest(".close")) panel.close();
  });
  const drawer=on=>document.body.classList.toggle("filters",on);
  $("#openf").addEventListener("click",()=>drawer(true));
  for(const s of ["#closef","#veil"]) $(s).addEventListener("click",()=>drawer(false));
  $("#waiter").addEventListener("click",()=>{
    const diet=state.diet?`<p>Mi dieta es ${esc(CL[state.diet])}.</p>`:"";
    card.innerHTML=`<div class="waiter">${state.alg.length?`<p>Tengo alergia o intolerancia a</p><h2>${esc(names(state.alg))}</h2><p>¿Este plato lleva alguno, o se prepara con la misma freidora o los mismos utensilios?</p>`:"<p>Marca primero tus alergias.</p>"}${diet}<p>Gracias.</p><button type="button" class="close">Cerrar</button></div>`;
    card.showModal();
  });
  card.addEventListener("click",e=>{if(e.target===card||e.target.closest(".close")) card.close()});

  render(); open(params.get("plato"));
  confirmWithServer(render);
}

function howPage(){
  let step=0;
  const dish=()=>DISHES.find(d=>d.n===$("#pick").value);

  function stages(d){
    const out=reasons(d);
    return [
      ["Receta","Ingredientes tal como aparecen en la fuente registrada.",tags(d.ing.filter(i=>!i.via.length).map(i=>tag(i.n)))],
      ["Sinónimos","Un nombre regional se reconoce como el ingrediente principal.",tags(d.ing.filter(i=>i.same).map(i=>tag(`${i.n} es ${i.same.toLowerCase()}`)))],
      ["Salsas y masas","Cada preparación aporta sus componentes.",parts(d).map(([p,l])=>`<p><small>${esc(p)} lleva</small></p>${tags(l.map(i=>tag(i.n)))}`).join("")||tags([])],
      ["Alérgenos","Se suman los de cada ingrediente y los de contaminación cruzada declarada.",tags([...ownIngredients(d).filter(i=>i.alg.length).map(ingredientTag),...d.cross.map(a=>tag(`posible ${AL[a]} por contaminación cruzada`,state.alg.includes(a)))])],
      ["Clasificación","Las reglas deducen dietas y objetivos.",tags(classTags(d))],
      ["Tu resultado","Se compara con tus filtros.",out.length?`<p class="bad">Se descarta: ${esc(out.join("; "))}.</p>`:"<p>Pasa todos tus filtros.</p>"]];
  }
  function show(){
    const all=stages(dish());
    $("#flow").innerHTML=all.map(([t],i)=>`<li><button type="button" data-i="${i}" aria-current="${i===step}" class="${i<step?"done":""}">${i+1}. ${t}</button></li>`).join("");
    $("#stage").innerHTML=`<h3>${all[step][0]}</h3><p>${all[step][1]}</p>${all[step][2]}`;
  }
  // examples picked from the data: [title, dish, step to open]
  const examples=[
    ["Un sinónimo",DISHES.find(d=>d.ing.some(i=>i.same)&&d.n==="Arroz con leche"),1],
    ["Una salsa escondida",DISHES.find(d=>d.ing.some(i=>i.via.length&&i.alg.length)&&d.n!=="Arroz con leche"),2],
    ["Contaminación cruzada",DISHES.find(d=>d.cross.some(a=>!d.ing.some(i=>i.alg.includes(a))))||DISHES.find(d=>d.cross.length),3]].filter(e=>e[1]);

  $("#pick").innerHTML=DISHES.map(d=>`<option>${esc(d.n)}</option>`).join("");
  $("#pick").value=DISHES.some(d=>d.n===params.get("plato"))?params.get("plato"):examples[0][1].n;
  $("#pick").addEventListener("change",()=>{step=0; show()});
  $("#examples").innerHTML=examples.map(([t,d],i)=>`<button type="button" data-ex="${i}">${esc(t)}: ${esc(d.n)}</button>`).join("");
  $("#examples").addEventListener("click",e=>{const b=e.target.closest("button[data-ex]"); if(b){const [,d,s]=examples[b.dataset.ex]; $("#pick").value=d.n; step=s; show()}});
  $("#flow").addEventListener("click",e=>{const b=e.target.closest("button[data-i]"); if(b){step=Number(b.dataset.i); show()}});
  document.querySelectorAll("[data-move]").forEach(b=>b.addEventListener("click",()=>{step=Math.min(5,Math.max(0,step+Number(b.dataset.move))); show()}));

  let left=DISHES;
  const row=(title,n)=>`<li><span>${title}</span><span><i style="width:${n/DISHES.length*100}%"></i></span><span>${n}</span></li>`;
  let funnel=row("Todos",left.length);
  for(const [title,active,ok] of filters()) if(active){left=left.filter(ok); funnel+=row(title,left.length)}
  $("#funnel").innerHTML=funnel;
  $("#triples").textContent=TRIPLES;
  $("#sparql").textContent=sparql();
  $("#credits").innerHTML=DISHES.filter(d=>d.credit).map(d=>`<li><a href="${esc(d.credit)}">${esc(d.n)}</a>: ${esc(d.author||"ver fuente")}, ${esc(d.license)}</li>`).join("");
  $("#nav").href="recommender.html"+queryString();
  show();
  confirmWithServer(show);
}

if($("#q")) searchPage(); else howPage();
