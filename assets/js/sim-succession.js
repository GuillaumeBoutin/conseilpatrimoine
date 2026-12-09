(function(){
/* =====================================================================
   CONFIGURATION — à modifier par le cabinet
   ===================================================================== */
const CONFIG = {
  calendly: "https://calendly.com/le_conseil_finance_patrimoine/30minutes",
  // Adresse qui reçoit les demandes (utilisée si aucun service de formulaire n'est configuré)
  emailCabinet: "contact@le-conseilpatrimoine.fr",
  // Service de formulaire (Formspree, Web3Forms, Brevo…) : coller ici l'URL d'envoi.
  // Laisser vide pour ouvrir un e-mail pré-rempli à la place.
  urlFormulaire: "https://api.web3forms.com/submit",
  accessKey: "e8d773b6-6bfa-44c1-9d4f-d68a8a0506b0"
};

/* =====================================================================
   BARÈMES — à mettre à jour après chaque loi de finances
   ===================================================================== */
const B = {
  directe: [[8072,.05],[12109,.10],[15932,.15],[552324,.20],[902838,.30],[1805677,.40],[Infinity,.45]],
  epoux:   [[8072,.05],[15932,.10],[31865,.15],[552324,.20],[902838,.30],[1805677,.40],[Infinity,.45]],
  freres:  [[24430,.35],[Infinity,.45]],
  neveux:  [[Infinity,.55]],
  autres:  [[Infinity,.60]]
};
const ABAT = { enfant:100000, petit:31865, arriere:5310, conjointDon:80724, frere:15932, neveu:7967, autreSucc:1594, handicap:159325, donFamilial:31865 };
const AV = { abat990I:152500, seuil990I:700000, t1:.20, t2:.3125, abat757B:30500 };

function bareme(x, tr){ let t=0, p=0; for(const [lim,r] of tr){ if(x>p){ t += (Math.min(x,lim)-p)*r; } p=lim; } return t; }
// Droits en tenant compte des donations des 15 dernières années (rappel fiscal)
function droitsAvecRappel(base, anterieur, abat, tr){
  const avant = Math.max(0, anterieur - abat);
  const total = Math.max(0, anterieur + base - abat);
  return Math.max(0, bareme(total,tr) - bareme(avant,tr));
}
function tauxUsufruit(age){ const s=[21,31,41,51,61,71,81,91]; for(let i=0;i<s.length;i++){ if(age<s[i]) return (9-i)/10; } return .1; }
function droits990I(c){ const t=Math.max(0,c-AV.abat990I); return Math.min(t,AV.seuil990I)*AV.t1 + Math.max(0,t-AV.seuil990I)*AV.t2; }

const fmt = n => Math.round(n).toLocaleString('fr-FR') + ' €';
const pct = n => (n*100).toLocaleString('fr-FR',{maximumFractionDigits:1}) + ' %';
const $ = id => document.getElementById(id);
const val = id => Math.max(0, parseFloat($(id).value) || 0);
const radio = n => document.querySelector(`input[name="${n}"]:checked`).value;

let derniereSynthese = "";

/* ============================ SUCCESSION ============================ */
function majFormSuccession(){
  const sit = radio('situation'), n = +$('s-enfants').value;
  $('s-bloc-communs').classList.toggle('cache', !(sit==='marie' && n>0));
  const communs = $('s-communs').checked;
  const optionPossible = sit==='marie' && n>0 && communs;
  $('s-bloc-option').classList.toggle('cache', !optionPossible);
  $('s-bloc-age').classList.toggle('cache', !(optionPossible && radio('option')==='usufruit'));
  $('s-bloc-testament').classList.toggle('cache', sit!=='pacs');
  const conjointHerite = sit==='marie' || (sit==='pacs' && $('s-testament').checked);
  $('s-bloc-freres').classList.toggle('cache', !(n===0 && !conjointHerite));
  $('s-bloc-donations').classList.toggle('cache', n===0);

  // Bénéficiaires assurance-vie
  const sel = $('s-avbenef'), avant = sel.value, opts = [];
  if(n>0) opts.push(['enfants','Mes enfants, à parts égales']);
  if(sit!=='seul') opts.push(['conjoint', sit==='marie' ? 'Mon conjoint' : 'Mon partenaire de PACS']);
  if(n===0) opts.push(['freres','Mes frères et sœurs, à parts égales']);
  opts.push(['autre','Une autre personne (sans lien de parenté)']);
  sel.innerHTML = opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join('');
  if(opts.some(o=>o[0]===avant)) sel.value = avant;
}

function calculSuccession(){
  const sit = radio('situation'), n = +$('s-enfants').value, actif = val('s-actif');
  const communs = $('s-communs').checked, testament = $('s-testament').checked;
  const donAnt = n>0 ? val('s-donations') : 0;
  const av1 = val('s-av1'), av2 = val('s-av2'), benef = $('s-avbenef').value;
  const H = []; // héritiers
  const notes = [];
  const add = (nom,type,part) => H.push({nom,type,part,av990:0,av757:0,droitsS:0,droitsAV:0});

  if(n>0){
    if(sit==='marie'){
      const opt = communs ? radio('option') : 'quart';
      if(!communs) notes.push("En présence d'enfants non communs, le conjoint reçoit 1/4 en pleine propriété.");
      if(opt==='usufruit'){
        const u = tauxUsufruit(val('s-age'));
        add('Conjoint (usufruit)','conjoint',actif*u);
        for(let i=1;i<=n;i++) add(`Enfant ${i} (nue-propriété)`,'enfant',actif*(1-u)/n);
        notes.push(`L'usufruit du conjoint vaut ${pct(u)} du patrimoine à ${val('s-age')} ans ; les enfants sont taxés sur la nue-propriété seulement et recevront la pleine propriété au second décès sans droits supplémentaires.`);
      } else {
        add('Conjoint','conjoint',actif/4);
        for(let i=1;i<=n;i++) add(`Enfant ${i}`,'enfant',actif*0.75/n);
      }
    } else if(sit==='pacs' && testament){
      const qd = n===1 ? 1/2 : n===2 ? 1/3 : 1/4;
      add('Partenaire de PACS','conjoint',actif*qd);
      for(let i=1;i<=n;i++) add(`Enfant ${i}`,'enfant',actif*(1-qd)/n);
      notes.push("Hypothèse : le testament attribue au partenaire toute la quotité disponible.");
    } else {
      for(let i=1;i<=n;i++) add(`Enfant ${i}`,'enfant',actif/n);
      if(sit==='pacs') notes.push("Sans testament, votre partenaire de PACS n'hérite de rien : seule l'assurance-vie peut le protéger.");
    }
  } else {
    if(sit==='marie'){ add('Conjoint','conjoint',actif); notes.push("Hypothèse : vos parents sont décédés. S'ils sont vivants, chacun peut hériter d'1/4."); }
    else if(sit==='pacs' && testament){ add('Partenaire de PACS','conjoint',actif); }
    else {
      const f = +$('s-freres').value;
      if(f>0){ for(let i=1;i<=f;i++) add(`Frère / sœur ${i}`,'frere',actif/f);
        notes.push("Les frères et sœurs peuvent être totalement exonérés s'ils sont célibataires, veufs ou divorcés, âgés de plus de 50 ans ou invalides, et ont vécu avec vous les 5 dernières années.");
      } else if(actif>0){ add('Autre héritier','autre',actif); notes.push("Sans conjoint, descendant ni frère ou sœur, d'autres parents héritent ; le taux appliqué ici (60 %) est le plus élevé."); }
    }
  }

  // Assurance-vie
  let benefs = [];
  if(benef==='enfants') benefs = H.filter(h=>h.type==='enfant');
  else if(benef==='conjoint') benefs = H.filter(h=>h.type==='conjoint');
  else if(benef==='freres') benefs = H.filter(h=>h.type==='frere');
  if((av1>0||av2>0) && benefs.length===0){
    H.push({nom: benef==='autre' ? 'Bénéficiaire assurance-vie' : 'Bénéficiaire', type: benef==='conjoint'?'conjoint':'autre', part:0, av990:0, av757:0, droitsS:0, droitsAV:0});
    benefs = [H[H.length-1]];
  }
  benefs.forEach(h=>{ h.av990 = av1/benefs.length; h.av757 = av2/benefs.length; });
  const excedent757 = Math.max(0, av2 - AV.abat757B);

  // Droits
  H.forEach(h=>{
    if(h.type==='conjoint'){ h.droitsS = 0; h.droitsAV = 0; return; }
    const part757 = h.av757>0 ? excedent757 / benefs.length : 0;
    const base = h.part + part757;
    if(h.type==='enfant') h.droitsS = droitsAvecRappel(base, donAnt, ABAT.enfant, B.directe);
    else if(h.type==='frere') h.droitsS = droitsAvecRappel(base, 0, ABAT.frere, B.freres);
    else h.droitsS = droitsAvecRappel(base, 0, ABAT.autreSucc, B.autres);
    h.droitsAV = droits990I(h.av990);
  });

  const totalRecu = H.reduce((s,h)=>s+h.part+h.av990+h.av757,0);
  const totalDroits = H.reduce((s,h)=>s+h.droitsS+h.droitsAV,0);

  // Pistes
  const pistes = [];
  if(H.some(h=>h.type==='enfant' && h.droitsS>0)) pistes.push("Donner de votre vivant permet d'utiliser l'abattement de 100 000 € par enfant, qui se renouvelle tous les 15 ans.");
  if(av1 < actif*0.3 && H.some(h=>h.type==='enfant')) pistes.push("Chaque bénéficiaire d'assurance-vie peut recevoir 152 500 € hors droits sur les versements faits avant 70 ans.");
  if(sit==='pacs' && !testament) pistes.push("Un testament protègerait votre partenaire de PACS, qui en serait exonéré de droits.");

  rendu({
    titre: 'Votre succession estimée',
    kpis: [['Patrimoine transmis', totalRecu, ''], ['Droits estimés', totalDroits, 'or'], ['Net pour vos proches', totalRecu-totalDroits, 'vert']],
    lignes: H.map(h=>({nom:h.nom, recu:h.part+h.av990+h.av757, droits:h.droitsS+h.droitsAV})),
    notes, pistes
  });

  derniereSynthese = `SIMULATION SUCCESSION\nSituation : ${sit}, ${n} enfant(s)\nPatrimoine net hors AV : ${fmt(actif)}\nAssurance-vie avant 70 ans : ${fmt(av1)} / après 70 ans : ${fmt(av2)} (bénéficiaires : ${benef})\nDonations antérieures par enfant : ${fmt(donAnt)}\n` +
    H.map(h=>`- ${h.nom} : reçoit ${fmt(h.part+h.av990+h.av757)}, droits ${fmt(h.droitsS+h.droitsAV)}`).join('\n') +
    `\nTOTAL DROITS : ${fmt(totalDroits)}`;
}

/* ============================= DONATION ============================= */
function majFormDonation(){
  const lien = $('d-lien').value, pp = radio('nature')==='pp';
  const eligible = ['enfant','petit','arriere','neveu'].includes(lien) && pp;
  $('d-bloc-familial').classList.toggle('cache', !eligible);
}

function calculDonation(){
  const lien = $('d-lien').value, montant = val('d-montant'), np = radio('nature')==='np';
  const age = val('d-age'), ant = val('d-anterieur');
  const familial = !$('d-bloc-familial').classList.contains('cache') && $('d-familial').checked;
  const handicap = $('d-handicap').checked;
  const notes = [], pistes = [];

  const map = {
    enfant:['Enfant',ABAT.enfant,B.directe], petit:['Petit-enfant',ABAT.petit,B.directe], arriere:['Arrière-petit-enfant',ABAT.arriere,B.directe],
    conjoint:['Conjoint / partenaire de PACS',ABAT.conjointDon,B.epoux], frere:['Frère / sœur',ABAT.frere,B.freres],
    neveu:['Neveu / nièce',ABAT.neveu,B.neveux], autre:['Autre personne',0,B.autres]
  };
  let [nom, abat, tr] = map[lien];
  if(handicap) abat += ABAT.handicap;

  let valeur = montant;
  if(np){ const u = tauxUsufruit(age); valeur = montant*(1-u); notes.push(`À ${age} ans, la nue-propriété est taxée sur ${pct(1-u)} de la valeur du bien. Au décès, le bénéficiaire récupérera la pleine propriété sans droits supplémentaires.`); }
  const exo = familial ? Math.min(ABAT.donFamilial, valeur) : 0;
  if(exo>0) notes.push(`Le don familial de sommes d'argent exonère ${fmt(exo)} en plus de l'abattement.`);
  if(lien==='neveu' && familial) notes.push("Le don familial à un neveu ou une nièce n'est possible que si vous n'avez ni enfant ni petit-enfant.");
  const base = valeur - exo;
  const droits = droitsAvecRappel(base, ant, abat, tr);
  const abatRestant = Math.max(0, abat - ant - base);

  if(abatRestant>0) pistes.push(`Il vous reste ${fmt(abatRestant)} d'abattement utilisable pour cette personne d'ici 15 ans.`);
  if(droits>0 && !np && age<80) pistes.push("Donner la nue-propriété plutôt que la pleine propriété réduit la valeur taxée, tout en conservant les revenus du bien.");
  if(droits>0) pistes.push("Étaler les donations dans le temps et entre les deux parents permet de multiplier les abattements.");

  rendu({
    titre: 'Votre donation estimée',
    kpis: [['Valeur taxable', valeur, ''], ['Droits estimés', droits, 'or'], ['Taux moyen', montant>0 ? droits/montant : 0, 'vert', true]],
    lignes: [{nom, recu: montant, droits}],
    notes, pistes, donation:true, abat, ant
  });

  derniereSynthese = `SIMULATION DONATION\nBénéficiaire : ${nom}\nValeur du bien : ${fmt(montant)} (${np?'nue-propriété, donateur '+age+' ans':'pleine propriété'})\nDonations antérieures : ${fmt(ant)}\nDon familial : ${familial?'oui':'non'} / Handicap : ${handicap?'oui':'non'}\nDROITS ESTIMÉS : ${fmt(droits)}`;
}

/* ============================== RENDU =============================== */
function rendu(r){
  const max = Math.max(1, ...r.lignes.map(l=>l.recu));
  const kpis = r.kpis.map(([l,v,c,isPct])=>`<div class="kpi ${c}"><div class="l">${l}</div><div class="v">${isPct?pct(v):fmt(v)}</div></div>`).join('');
  const rows = r.lignes.map(l=>`<tr><td>${l.nom}</td><td>${fmt(l.recu)}</td><td>${fmt(l.droits)}</td><td>${fmt(l.recu-l.droits)}</td><td>${l.recu>0?pct(l.droits/l.recu):'–'}</td></tr>`).join('');
  const barres = r.lignes.length>1 ? `<div class="barres">${r.lignes.map(l=>`
      <div class="barre"><div class="nom"><span>${l.nom}</span><span>${fmt(l.recu)}</span></div>
      <div class="piste"><div class="net" style="width:${(l.recu-l.droits)/max*100}%"></div><div class="droits" style="width:${l.droits/max*100}%"></div></div></div>`).join('')}
      <div class="legende"><span><i style="background:var(--vert)"></i>Net reçu</span><span><i style="background:var(--or)"></i>Droits</span></div></div>` : '';
  $('resultats').innerHTML = `
    <h2 style="font-size:26px;margin-bottom:14px">${r.titre}</h2>
    <div class="synthese">${kpis}</div>
    ${barres}
    <div class="tableau"><table>
      <thead><tr><th>Bénéficiaire</th><th>Reçoit</th><th>Droits</th><th>Net</th><th>Taux</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${r.notes.map(n=>`<div class="note">• ${n}</div>`).join('')}
    ${r.pistes.length ? `<h3 style="margin:22px 0 4px;font-size:18px">Pistes à étudier</h3>`+r.pistes.map(p=>`<div class="piste-conseil">${p}</div>`).join('') : ''}
    <p style="margin-top:18px"><a href="#contact" class="sbtn sbtn-or">En parler avec un conseiller</a></p>`;
}

/* ============================ ÉVÉNEMENTS ============================ */
let onglet = 'succession';
function recalculer(){
  if(onglet==='succession'){ majFormSuccession(); calculSuccession(); }
  else { majFormDonation(); calculDonation(); }
}
document.querySelectorAll('.onglets button').forEach(b=>b.addEventListener('click',()=>{
  onglet = b.dataset.onglet;
  document.querySelectorAll('.onglets button').forEach(x=>x.setAttribute('aria-selected', x===b));
  $('pan-succession').classList.toggle('cache', onglet!=='succession');
  $('pan-donation').classList.toggle('cache', onglet!=='donation');
  recalculer();
}));
document.querySelectorAll('#pan-succession input, #pan-succession select, #pan-donation input, #pan-donation select')
  .forEach(el=>{ el.addEventListener('input',recalculer); el.addEventListener('change',recalculer); });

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
        body:JSON.stringify({access_key:CONFIG.accessKey, subject:'Simulateur succession – nouvelle demande', from_name:'Simulateur succession et donation', name:d.prenom+' '+d.nom, email:d.email, phone:d.tel, simulation:derniereSynthese, message:corps, botcheck:$('l-botcheck').checked})});
      const j = await r.json().catch(()=>({}));
      if(!r.ok || j.success===false) throw 0;
      msg.innerHTML = `<div class="merci">Merci ${d.prenom}, votre demande est bien envoyée. Un conseiller vous recontacte sous 48 h. Vous pouvez aussi <a style="color:#fff;font-weight:600" href="${CONFIG.calendly}" target="_blank" rel="noopener">réserver directement un créneau</a>.</div>`;
      e.target.reset();
    }catch(_){ msg.innerHTML = `<div class="merci">L'envoi n'a pas abouti. Écrivez-nous à <a style="color:#fff" href="mailto:${CONFIG.emailCabinet}">${CONFIG.emailCabinet}</a>.</div>`; }
  } else {
    window.location.href = `mailto:${CONFIG.emailCabinet}?subject=${encodeURIComponent('Simulateur succession – demande d\'analyse')}&body=${encodeURIComponent(corps)}`;
    msg.innerHTML = `<div class="merci">Votre messagerie s'ouvre avec votre simulation. Il ne reste qu'à envoyer l'e-mail.</div>`;
  }
});

recalculer();
})();
