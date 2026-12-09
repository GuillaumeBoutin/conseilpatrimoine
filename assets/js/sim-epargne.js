(function(){
const CONFIG = {
  calendly: "https://calendly.com/le_conseil_finance_patrimoine/30minutes",
  // Adresse qui reçoit les demandes (utilisée si aucun service de formulaire n'est configuré)
  emailCabinet: "contact@le-conseilpatrimoine.fr",
  // Service de formulaire (Formspree, Web3Forms, Brevo…) : coller ici l'URL d'envoi.
  // Laisser vide pour ouvrir un e-mail pré-rempli à la place.
  urlFormulaire: "https://api.web3forms.com/submit",
  accessKey: "e8d773b6-6bfa-44c1-9d4f-d68a8a0506b0"
};

const fmt = n => Math.round(n).toLocaleString('fr-FR') + ' €';
const fmtK = n => n >= 1e6 ? (n/1e6).toLocaleString('fr-FR',{maximumFractionDigits:1}) + ' M€' : Math.round(n/1000).toLocaleString('fr-FR') + ' k€';
const pct = n => n.toLocaleString('fr-FR',{maximumFractionDigits:1}) + ' %';
const $ = id => document.getElementById(id);
const num = (id, min, max, def) => { let v = parseFloat($(id).value); if(!isFinite(v)) v = def; return Math.min(max, Math.max(min, v)); };

let derniereSynthese = "";

// Capital à la fin de chaque année (index 0 = départ). Versements en fin de mois, rendement annuel converti en taux mensuel équivalent.
function projeter(capital, versement, annees, rendementPct){
  const rm = Math.pow(1 + rendementPct/100, 1/12) - 1;
  let b = capital; const out = [capital];
  for(let y=1; y<=annees; y++){ for(let m=0; m<12; m++){ b = b*(1+rm) + versement; } out.push(b); }
  return out;
}

function graphique(annees, versees, series, couleurs){
  const W=640, H=270, L=58, R=12, T=12, B=30;
  const max = Math.max(...series.map(s=>s[s.length-1]), versees[versees.length-1], 1);
  const pas = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max/pas*2)/2*pas; // arrondi au demi-ordre de grandeur
  const x = i => L + (W-L-R) * (annees===0 ? 0 : i/annees);
  const y = v => T + (H-T-B) * (1 - v/top);
  const path = arr => arr.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ');
  let g = '';
  for(let k=0;k<=4;k++){ const v = top*k/4; g += `<line x1="${L}" x2="${W-R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#e6e2e2"/><text x="${L-8}" y="${(y(v)+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#4d5a60">${fmtK(v)}</text>`; }
  const pasX = annees <= 10 ? 1 : annees <= 25 ? 5 : 10;
  for(let i=0;i<=annees;i+=pasX){ g += `<text x="${x(i).toFixed(1)}" y="${H-8}" text-anchor="${i===annees?'end':'middle'}" font-size="11" fill="#4d5a60">${i} an${i>1?'s':''}</text>`; }
  g += `<path d="${path(versees)}" fill="none" stroke="#7a8388" stroke-width="2" stroke-dasharray="5 4"/>`;
  series.forEach((s,i)=>{ g += `<path d="${path(s)}" fill="none" stroke="${couleurs[i]}" stroke-width="2.5"/>`; });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution du capital estimé selon trois scénarios de rendement, comparée aux versements cumulés" style="width:100%;height:auto">${g}</svg>`;
}

function calculer(){
  const type = $('e-type').value;
  const n = Math.round(num('e-duree',1,50,20));
  const cap = num('e-capital',0,1e8,0), v = num('e-versement',0,1e6,0);
  const infl = num('e-inflation',0,10,2), retrait = num('e-retrait',0,10,3);
  const taux = [num('e-r1',0,15,2), num('e-r2',0,15,4), num('e-r3',0,15,6)];
  const noms = ['Prudent','Intermédiaire','Dynamique'];
  const couleurs = ['#03475f','#6e8227','#a88918'];
  const cls = ['','vert','or'];

  const series = taux.map(r => projeter(cap, v, n, r));
  const versees = Array.from({length:n+1}, (_,i)=> cap + v*12*i);
  const V = versees[n];
  const finals = series.map(s=>s[n]);
  const reel = f => f / Math.pow(1+infl/100, n);

  const kpis = finals.map((f,i)=>`<div class="kpi ${cls[i]}"><div class="l">${noms[i]} · ${pct(taux[i])} par an</div><div class="v">${fmt(f)}</div></div>`).join('');

  const lignes = [`<tr><td>Versements cumulés (sans rendement)</td><td>–</td><td>${fmt(V)}</td><td>–</td><td>–</td><td>–</td></tr>`]
    .concat(finals.map((f,i)=>`<tr><td>${noms[i]}</td><td>${pct(taux[i])}</td><td>${fmt(f)}</td><td>${fmt(f-V)}</td><td>${fmt(reel(f))}</td><td>${retrait>0 ? fmt(f*retrait/100/12)+' / mois' : '–'}</td></tr>`)).join('');

  const annees = []; for(let y=5; y<=n; y+=5) annees.push(y); if(!annees.includes(n)) annees.push(n);
  const evo = annees.map(y=>`<tr><td>${y} an${y>1?'s':''}</td><td>${fmt(versees[y])}</td>${series.map(s=>`<td>${fmt(s[y])}</td>`).join('')}</tr>`).join('');

  const notes = [];
  if(type==='per') notes.push("PER : les sommes sont en principe bloquées jusqu'à la retraite (sauf cas de déblocage anticipé prévus par la loi). Les versements peuvent ouvrir droit à une déduction du revenu imposable, dans la limite de plafonds, mais cet avantage et la fiscalité à la sortie ne sont pas pris en compte ici.");
  else if(type==='av') notes.push("Assurance-vie : les sommes restent disponibles. La fiscalité des retraits, plus favorable après 8 ans de détention, n'est pas prise en compte ici : voir notre <a href=\"../rachat-assurance-vie/\">simulateur de rachat</a>.");
  else notes.push("Ce calcul s'applique à tout placement dont vous pouvez estimer un rendement annuel net. Les frais et la fiscalité propres au placement ne sont pas pris en compte.");
  notes.push(`Le capital en euros d'aujourd'hui est le capital final divisé par l'inflation cumulée, avec une inflation supposée de ${pct(infl)} par an.`);
  if(retrait>0) notes.push(`Le revenu indiqué illustre un retrait de ${pct(retrait)} du capital par an, divisé par 12. Ce n'est ni une rente ni un revenu garanti : le capital peut varier ou s'épuiser.`);
  if(Math.max(...taux) > 8) notes.push("Un rendement supposé élevé n'est pas garanti et s'accompagne en général d'un risque de perte en capital plus important : comparez toujours avec le scénario prudent.");

  const milieu = taux[1];
  const plus50 = projeter(cap, v+50, n, milieu)[n];
  const plus5 = projeter(cap, v, n+5, milieu)[n+5];
  const pistes = [];
  pistes.push(`Avec le scénario intermédiaire, 50 € de plus par mois porteraient le capital à environ ${fmt(plus50)} (+ ${fmt(plus50-finals[1])}).`);
  if(n+5<=60) pistes.push(`Épargner 5 ans de plus porterait le capital à environ ${fmt(plus5)} (+ ${fmt(plus5-finals[1])}).`);

  $('resultats').innerHTML = `
    <h2>Votre épargne estimée dans ${n} an${n>1?'s':''}</h2>
    <p style="margin:0 0 14px">Vous aurez versé <strong>${fmt(V)}</strong> au total (capital de départ de ${fmt(cap)} et ${fmt(v)} par mois).</p>
    <div class="synthese">${kpis}</div>
    <div class="graphique" style="margin-top:20px">${graphique(n, versees, series, couleurs)}
      <div class="legende"><span><i style="background:#7a8388"></i>Versements cumulés</span>${noms.map((nm,i)=>`<span><i style="background:${couleurs[i]}"></i>${nm}</span>`).join('')}</div>
    </div>
    <div class="tableau"><table>
      <thead><tr><th>Scénario</th><th>Rendement</th><th>Capital estimé</th><th>Dont gains</th><th>En euros d'aujourd'hui</th><th>Revenu illustratif</th></tr></thead>
      <tbody>${lignes}</tbody></table></div>
    <h3>Évolution dans le temps</h3>
    <div class="tableau"><table>
      <thead><tr><th>Durée</th><th>Versements</th>${noms.map(nm=>`<th>${nm}</th>`).join('')}</tr></thead>
      <tbody>${evo}</tbody></table></div>
    ${notes.map(t=>`<div class="note">• ${t}</div>`).join('')}
    <h3>Pistes à étudier</h3>
    ${pistes.map(p=>`<div class="piste-conseil">${p}</div>`).join('')}
    <p style="margin-top:18px"><a href="#contact" class="sbtn sbtn-or">En parler avec un conseiller</a></p>`;

  const lib = {av:'Assurance-vie', per:'PER', autre:'Autre placement'}[type];
  derniereSynthese = `SIMULATION ÉPARGNE\nPlacement : ${lib}\nDurée : ${n} ans / capital de départ : ${fmt(cap)} / versement mensuel : ${fmt(v)}\nVersements cumulés : ${fmt(V)}\n` +
    finals.map((f,i)=>`- ${noms[i]} (${pct(taux[i])}) : capital ${fmt(f)}, en euros d'aujourd'hui ${fmt(reel(f))}`).join('\n') +
    `\nInflation supposée : ${pct(infl)} / retrait illustratif : ${pct(retrait)}`;
}

document.querySelectorAll('.carte input, .carte select').forEach(el=>{ el.addEventListener('input',calculer); el.addEventListener('change',calculer); });

$('lien-rdv').href = CONFIG.calendly;

$('form-lead').addEventListener('submit', async e=>{
  e.preventDefault();
  const msg = $('l-message');
  const d = { prenom:$('l-prenom').value.trim(), nom:$('l-nom').value.trim(), email:$('l-email').value.trim(), tel:$('l-tel').value.trim() };
  if(!d.prenom || !d.nom || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)){ msg.innerHTML = '<div class="merci">Merci d\'indiquer votre prénom, votre nom et un e-mail valide.</div>'; return; }
  if(!$('l-rgpd').checked){ msg.innerHTML = '<div class="merci">Merci de cocher la case de consentement.</div>'; return; }
  const corps = `Demande depuis le simulateur\n\n${d.prenom} ${d.nom}\n${d.email}\n${d.tel}\n\n${derniereSynthese}`;
  if(CONFIG.urlFormulaire){
    try{
      const r = await fetch(CONFIG.urlFormulaire,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({access_key:CONFIG.accessKey, subject:'Simulateur épargne – nouvelle demande', from_name:'Simulateur épargne', name:d.prenom+' '+d.nom, email:d.email, phone:d.tel, simulation:derniereSynthese, message:corps, botcheck:$('l-botcheck').checked})});
      const j = await r.json().catch(()=>({}));
      if(!r.ok || j.success===false) throw 0;
      msg.innerHTML = `<div class="merci">Merci ${d.prenom}, votre demande est bien envoyée. Un conseiller vous recontacte sous 48 h. Vous pouvez aussi <a style="color:#fff;font-weight:600" href="${CONFIG.calendly}" target="_blank" rel="noopener">réserver directement un créneau</a>.</div>`;
      e.target.reset();
    }catch(_){ msg.innerHTML = `<div class="merci">L'envoi n'a pas abouti. Écrivez-nous à <a style="color:#fff" href="mailto:${CONFIG.emailCabinet}">${CONFIG.emailCabinet}</a>.</div>`; }
  } else {
    window.location.href = `mailto:${CONFIG.emailCabinet}?subject=${encodeURIComponent('Simulateur épargne – demande d\'analyse')}&body=${encodeURIComponent(corps)}`;
    msg.innerHTML = `<div class="merci">Votre messagerie s'ouvre avec votre simulation. Il ne reste qu'à envoyer l'e-mail.</div>`;
  }
});

calculer();
})();
