// Urteilsseite (A/B) für Paarvergleiche, gemeinsam für gold-erzeugen.mjs und gold-apps.mjs.
export function urteilSeite(paare, frage, { geaendert = [] } = {}) {
  return `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LeifUI – Paare beurteilen</title>
<style>
body{font:16px system-ui,sans-serif;margin:0;background:#f4f4f2;color:#111}
header{padding:12px 16px;background:#fff;border-bottom:1px solid #ddd;position:sticky;top:0}
header b{display:block;margin-bottom:2px}
.paar{display:flex;gap:16px;justify-content:center;padding:16px;flex-wrap:wrap}
.paar figure{margin:0;text-align:center}
.paar img{height:70vh;max-width:44vw;object-fit:contain;border:3px solid transparent;border-radius:12px;background:#fff;cursor:pointer}
.paar img.gewaehlt{border-color:#0a7d3c}
.knoepfe{display:flex;gap:8px;justify-content:center;padding:0 16px 16px;flex-wrap:wrap}
button{font:inherit;padding:10px 18px;border:2px solid #111;border-radius:10px;background:#fff;cursor:pointer}
button.haupt{background:#111;color:#fff}
small{color:#555}
button.m{margin-top:6px;padding:4px 10px;font-size:13px;border-width:1px}
.mel{color:#b00020;font-size:13px;min-height:18px}
</style>
<header><b>${frage.replace(/</g, "&lt;")}</b>
<small id="stand"></small> · Tasten: <b style="display:inline">←</b> links, <b style="display:inline">→</b> rechts, <b style="display:inline">Leertaste</b> gleich, <b style="display:inline">Z</b> zurück</header>
<div class="paar"><figure><img id="a" alt="A"><figcaption>A (←)</figcaption><button class="m" onclick="melden('A')">⚑ Problem melden</button><div class="mel" id="ma"></div></figure><figure><img id="b" alt="B"><figcaption>B (→)</figcaption><button class="m" onclick="melden('B')">⚑ Problem melden</button><div class="mel" id="mb"></div></figure></div>
<div class="knoepfe"><button onclick="w('A')">A besser</button><button onclick="w('gleich')">gleich</button><button onclick="w('B')">B besser</button><button onclick="zurueck()">Zurück</button><button onclick="w('uebersprungen')">Überspringen</button><button class="haupt" onclick="speichern()">Urteile speichern (urteile.json)</button></div>
<script>
const paare=${JSON.stringify(paare)};
const geaendert=${JSON.stringify(geaendert)};
let u=JSON.parse(localStorage.getItem("leifui_urteile")||"{}");let mel=JSON.parse(localStorage.getItem("leifui_meldungen")||"{}");let i=0;
{const ack=JSON.parse(localStorage.getItem("leifui_ack")||"{}");for(const g of geaendert){const key=g.name+":"+g.stempel;if(ack[key])continue;for(const q of paare)if(q.a===g.name||q.b===g.name){delete u[q.id];delete mel[q.id+"A"];delete mel[q.id+"B"];}ack[key]=1;}localStorage.setItem("leifui_ack",JSON.stringify(ack));localStorage.setItem("leifui_urteile",JSON.stringify(u));localStorage.setItem("leifui_meldungen",JSON.stringify(mel));}
const ARTEN=["Bild leer","Cookie-Hinweis im Bild","Seite kaputt / Fehlermeldung","Bild passt nicht zur Seite","anderes"];
function melde(){for(const s of ["a","b"]){const k=paare[Math.min(i,paare.length-1)].id+s.toUpperCase();document.getElementById("m"+s).textContent=mel[k]?"gemeldet: "+mel[k].art+(mel[k].notiz?" – "+mel[k].notiz:""):"";}}
function melden(seite){if(i>=paare.length)return;const p=paare[i];const k=p.id+seite;if(mel[k]){delete mel[k];}else{const t=prompt("Was stimmt nicht? Nummer wählen:\\n"+ARTEN.map((a,n)=>(n+1)+" "+a).join("\\n"),"1");if(!t)return;const art=ARTEN[Number(t)-1]||"anderes";const notiz=art==="anderes"?(prompt("Kurz beschreiben:","")||""):"";mel[k]={paar:p.id,seite,name:seite==="A"?p.a:p.b,art,notiz};}localStorage.setItem("leifui_meldungen",JSON.stringify(mel));melde();}
function zeige(){while(i<paare.length&&u[paare[i].id])i++;const p=paare[Math.min(i,paare.length-1)];
["a","b"].forEach(function(id){var im=document.getElementById(id),o=id==="a"?p.bildA:p.bildB;im.onerror=function(){im.onerror=null;im.src=o};im.decoding="async";im.src=o.replace(/^bilder\\//,"bilder-web/").replace(/\\.png$/,".jpg");});
melde();document.getElementById("stand").textContent=(i>=paare.length?"Fertig – bitte speichern. ":"Paar "+(i+1)+" von "+paare.length+". ")+Object.keys(u).length+" beurteilt.";}
function w(x){if(i>=paare.length)return;u[paare[i].id]=x;localStorage.setItem("leifui_urteile",JSON.stringify(u));i++;zeige();}
function zurueck(){i=Math.max(0,i-1);while(i>0&&!u[paare[i].id])i--;delete u[paare[i].id];localStorage.setItem("leifui_urteile",JSON.stringify(u));zeige();}
function speichern(){const d=paare.filter(p=>u[p.id]).map(p=>({id:p.id,a:p.a,b:p.b,urteil:u[p.id]}));
const l=document.createElement("a");l.href=URL.createObjectURL(new Blob([JSON.stringify({version:2,urteile:d,meldungen:Object.values(mel)},null,2)],{type:"application/json"}));l.download="urteile.json";l.click();}
document.getElementById("a").onclick=()=>w("A");document.getElementById("b").onclick=()=>w("B");
addEventListener("keydown",e=>{if(e.key==="ArrowLeft")w("A");else if(e.key==="ArrowRight")w("B");else if(e.key===" "){e.preventDefault();w("gleich");}else if(e.key==="z"||e.key==="Z")zurueck();});
zeige();
</script></html>`;
}
