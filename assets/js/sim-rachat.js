(function(){
/* =====================================================================
   CONFIGURATION — à modifier par le cabinet
   ===================================================================== */
const CONFIG = {
  calendly: "https://calendly.com/le_conseil_finance_patrimoine/30minutes",
  emailCabinet: "contact@le-conseilpatrimoine.fr",
  urlFormulaire: "https://api.web3forms.com/submit",
  accessKey: "e8d773b6-6bfa-44c1-9d4f-d68a8a0506b0"
};

/* =====================================================================
   PARAMÈTRES FISCAUX — à mettre à jour après chaque loi de finances
   ===================================================================== */
const F = {
  ps: 0.172,             // prélèvements sociaux assurance-vie
  pfuIR: 0.128,          // part impôt du PFU
  tauxReduit: 0.075,     // contrats de 8 ans et plus, versements ≤ 150 000 €
  seuilEncours: 150000,
  abatSeul: 4600, abatCouple: 9200
};

const fmt = n => Math.round(n).toLocaleString('fr-FR') + ' €';
const pct = n => (n*100).toLocaleString('fr-FR',{maximumFractionDigits:1}) + ' %';
const $ = id => document.getElementById(id);
const val = id => Math.max(0, parseFloat($(id).value) || 0);
const radio = n => document.querySelector(`input[name="${n}"]:checked`).value;
let derniereSynthese = "";

function calculer(){
  const total = radio('type')==='total';
  const plus8 = radio('anc')==='plus';
  $('a-bloc-montant').classList.toggle('cache', total);
  $('a-bloc-situation').classList.toggle('cache', !plus8);
  $('a-bloc-encours').classList.toggle('cache', !plus8);

  const valeur = val('a-valeur'), versements = val('a-versements');
  let rachat = total ? valeur : Math.min(val('a-montant'), valeur);
  const notes = [], pistes = [];
  if(!total && val('a-montant') > valeur) notes.push("Le montant demandé dépasse la valeur du contrat : le calcul porte sur un rachat total.");

  const gainTotal = Math.max(0, valeur - versements);
  const gain = valeur>0 ? rachat * gainTotal / valeur : 0;   // quote-part de gains dans le retrait
  const capital = rachat - gain;
  const partEuros = parseFloat($('a-euros').value);
  const ps = gain * (1 - partEuros) * F.ps;

  const abat = plus8 ? (radio('foyer')==='couple' ? F.abatCouple : F.abatSeul) : 0;
  const imposable = Math.max(0, gain - abat);
  let tauxPFU = F.pfuIR;
  if(plus8){
    const encours = Math.max(val('a-encours'), versements);
    const f = encours<=F.seuilEncours ? 1 : F.seuilEncours/encours;
    tauxPFU = f*F.tauxReduit + (1-f)*F.pfuIR;
    if(f<1) notes.push(`Vos versements dépassant 150 000 €, ${pct(f)} des gains sont taxés à 7,5 % et le reste à 12,8 %.`);
  }
  const irPFU = imposable * tauxPFU;
  const tmiStr = $('a-tmi').value, tmi = tmiStr==='' ? null : parseFloat(tmiStr);
  const irBareme = tmi===null ? null : imposable * tmi;
  const baremeMieux = irBareme!==null && irBareme < irPFU - 1;
  const ir = baremeMieux ? irBareme : irPFU;
  const net = rachat - ir - ps;
  const fisc = ir + ps;

  if(gainTotal===0) notes.push("Le contrat n'est pas en gain : le retrait n'est pas imposé.");
  if(plus8 && gain>0 && gain<=abat) notes.push(`Les gains retirés (${fmt(gain)}) restent sous l'abattement annuel de ${fmt(abat)} : pas d'impôt sur le revenu, seuls les prélèvements sociaux s'appliquent.`);
  if(partEuros>0 && gain>0) notes.push("Les prélèvements sociaux ne portent que sur les gains des unités de compte : ceux du fonds en euros ont déjà été prélevés chaque année.");

  // Pistes
  if(plus8 && gainTotal>0){
    const maxSansIR = Math.min(valeur, abat * valeur / gainTotal);
    if(rachat > maxSansIR + 1) pistes.push(`En retirant ${fmt(maxSansIR)} par an au maximum, vous restez sous l'abattement de ${fmt(abat)} et ne payez pas d'impôt sur le revenu, seulement les prélèvements sociaux.`);
  }
  if(!plus8 && gain>0) pistes.push("Après 8 ans, le même retrait bénéficierait d'un abattement annuel de 4 600 € (9 200 € pour un couple) et d'un taux réduit de 7,5 %. Attendre ou faire une avance sur contrat peut valoir le coup.");
  if(baremeMieux) pistes.push(`Avec une TMI de ${pct(tmi)}, l'option pour le barème progressif réduit l'impôt de ${fmt(irPFU - irBareme)}. Attention : cette option s'applique à tous vos revenus de capitaux de l'année.`);
  if(total && gainTotal>0) pistes.push("Un rachat total met fin à l'antériorité fiscale du contrat. Un rachat partiel, ou une avance, préserve souvent davantage vos intérêts.");

  // Rendu
  const max = Math.max(1, rachat);
  const lignes = [
    ['Montant retiré', rachat], ['dont versements (non imposés)', capital], ['dont gains', gain],
    plus8 ? ['Abattement annuel appliqué', Math.min(gain, abat)] : null,
    [`Impôt sur le revenu (${baremeMieux ? 'barème '+pct(tmi) : pct(tauxPFU)})`, -ir],
    ['Prélèvements sociaux (17,2 %)', -ps]
  ].filter(Boolean);

  $('resultats').innerHTML = `
    <h2 style="font-size:26px;margin-bottom:14px">Votre retrait estimé</h2>
    <div class="synthese">
      <div class="kpi"><div class="l">Montant retiré</div><div class="v">${fmt(rachat)}</div></div>
      <div class="kpi or"><div class="l">Impôt + prélèvements sociaux</div><div class="v">${fmt(fisc)}</div></div>
      <div class="kpi vert"><div class="l">Net perçu</div><div class="v">${fmt(net)}</div></div>
    </div>
    <div class="barre decomp">
      <div class="piste">
        <div class="capital" style="width:${capital/max*100}%"></div>
        <div class="net" style="width:${(gain-ir-ps)/max*100}%"></div>
        <div class="ir" style="width:${ir/max*100}%"></div>
        <div class="ps" style="width:${ps/max*100}%"></div>
      </div>
      <div class="legende" style="flex-wrap:wrap"><span><i style="background:var(--bleu)"></i>Versements récupérés</span><span><i style="background:var(--vert)"></i>Gains nets</span><span><i style="background:var(--or)"></i>Impôt</span><span><i style="background:#d3b95a"></i>Prélèvements sociaux</span></div>
    </div>
    <div class="tableau"><table><tbody>
      ${lignes.map(([l,v])=>`<tr><td>${l}</td><td>${v<0?'– '+fmt(-v):fmt(v)}</td></tr>`).join('')}
      <tr class="ligne-total"><td>Net perçu</td><td>${fmt(net)}</td></tr>
      <tr><td>Taux de prélèvement sur le retrait</td><td>${rachat>0?pct(fisc/rachat):'–'}</td></tr>
      <tr><td>Taux de prélèvement sur les gains</td><td>${gain>0?pct(fisc/gain):'–'}</td></tr>
      ${irBareme!==null && gain>0 ? `<tr><td>Pour comparaison : impôt au PFU / au barème</td><td>${fmt(irPFU)} / ${fmt(irBareme)}</td></tr>`:''}
    </tbody></table></div>
    ${notes.map(n=>`<div class="note">• ${n}</div>`).join('')}
    ${pistes.length ? `<h3 style="margin:22px 0 4px;font-size:18px">Pistes à étudier</h3>`+pistes.map(p=>`<div class="piste-conseil">${p}</div>`).join('') : ''}
    <p style="margin-top:18px"><a href="#contact" class="sbtn sbtn-or">En parler avec un conseiller</a></p>`;

  derniereSynthese = `SIMULATION RACHAT ASSURANCE-VIE\nValeur du contrat : ${fmt(valeur)} / versements : ${fmt(versements)}\nRachat ${total?'total':'partiel'} : ${fmt(rachat)} (dont gains ${fmt(gain)})\nAncienneté : ${plus8?'8 ans ou plus':'moins de 8 ans'}${plus8?' / foyer : '+radio('foyer'):''}\nImpôt : ${fmt(ir)} / PS : ${fmt(ps)}\nNET PERÇU : ${fmt(net)}`;
}

document.querySelectorAll('.carte input, .carte select').forEach(el=>{ el.addEventListener('input',calculer); el.addEventListener('change',calculer); });
$('a-versements').addEventListener('change', ()=>{ if(val('a-encours') < val('a-versements')) $('a-encours').value = val('a-versements'); calculer(); });
$('lien-rdv').href = CONFIG.calendly;

$('form-lead').addEventListener('submit', async e=>{
  e.preventDefault();
  const msg = $('l-message');
  const d = { prenom:$('l-prenom').value.trim(), nom:$('l-nom').value.trim(), email:$('l-email').value.trim(), tel:$('l-tel').value.trim() };
  if(!d.prenom || !d.nom || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)){ msg.innerHTML = '<div class="merci">Merci d\'indiquer votre prénom, votre nom et un e-mail valide.</div>'; return; }
  if(!$('l-rgpd').checked){ msg.innerHTML = '<div class="merci">Merci de cocher la case de consentement.</div>'; return; }
  const corps = `Demande depuis le simulateur rachat assurance-vie\n\n${d.prenom} ${d.nom}\n${d.email}\n${d.tel}\n\n${derniereSynthese}`;
  if(CONFIG.urlFormulaire){
    try{
      const r = await fetch(CONFIG.urlFormulaire,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({access_key:CONFIG.accessKey, subject:'Simulateur assurance-vie – nouvelle demande', from_name:'Simulateur rachat assurance-vie', name:d.prenom+' '+d.nom, email:d.email, phone:d.tel, simulation:derniereSynthese, message:corps, botcheck:$('l-botcheck').checked})});
      const j = await r.json().catch(()=>({}));
      if(!r.ok || j.success===false) throw 0;
      msg.innerHTML = `<div class="merci">Merci ${d.prenom}, votre demande est bien envoyée. Un conseiller vous recontacte sous 48 h. Vous pouvez aussi <a style="color:#fff;font-weight:600" href="${CONFIG.calendly}" target="_blank" rel="noopener">réserver directement un créneau</a>.</div>`;
      e.target.reset();
    }catch(_){ msg.innerHTML = `<div class="merci">L'envoi n'a pas abouti. Écrivez-nous à <a style="color:#fff" href="mailto:${CONFIG.emailCabinet}">${CONFIG.emailCabinet}</a>.</div>`; }
  } else {
    window.location.href = `mailto:${CONFIG.emailCabinet}?subject=${encodeURIComponent('Simulateur assurance-vie – demande d\'analyse')}&body=${encodeURIComponent(corps)}`;
    msg.innerHTML = `<div class="merci">Votre messagerie s'ouvre avec votre simulation. Il ne reste qu'à envoyer l'e-mail.</div>`;
  }
});

calculer();
})();
