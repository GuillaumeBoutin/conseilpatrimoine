/* Questionnaire d'orientation « Votre projet de cession ».
   Fonctionne entièrement dans le navigateur : aucune donnée n'est enregistrée ni envoyée. */
(function () {
  'use strict';
  var root = document.getElementById('quiz');
  if (!root) return;

  var BASE = '../';
  var CALENDLY = 'https://calendly.com/le_conseil_finance_patrimoine/30minutes';

  var QUESTIONS = [
    { id: 'q1', text: 'Où en êtes-vous de votre projet de cession ?', options: [
      ['reflexion', 'Je réfléchis (cession dans plus de 3 ans)'],
      ['prepare', 'Je prépare (cession dans 1 à 3 ans)'],
      ['negocie', 'Je négocie avec un acquéreur'],
      ['signe', 'Une lettre d’intention ou un protocole est signé']] },
    { id: 'q2', text: 'Comment détenez-vous les titres de la société à vendre ?', options: [
      ['direct', 'En direct, à titre personnel'],
      ['holding', 'Via une société holding'],
      ['les2', 'Les deux'],
      ['nsp', 'Je ne sais pas']] },
    { id: 'q3', text: 'Quelle part de la société détenez-vous (directement et indirectement) ?', options: [
      ['lt25', 'Moins de 25 %'],
      ['25_50', 'Entre 25 % et 50 %'],
      ['gt50', 'Plus de 50 %'],
      ['100', '100 %']] },
    { id: 'q4', text: 'Exercez-vous une fonction de direction (gérant, président, directeur général) depuis au moins 5 ans, avec une rémunération normale ?', options: [
      ['oui', 'Oui'], ['non', 'Non'], ['nsp', 'Je ne sais pas']] },
    { id: 'q5', text: 'Envisagez-vous de partir à la retraite dans les 2 ans avant ou après la cession ?', options: [
      ['oui', 'Oui'], ['non', 'Non'], ['nsp', 'Je ne sais pas']] },
    { id: 'q6', text: 'Depuis combien de temps détenez-vous vos titres ?', options: [
      ['lt1', 'Moins d’un an'], ['1_5', 'Entre 1 et 5 ans'], ['gt5', 'Plus de 5 ans']] },
    { id: 'q7', text: 'Quelle est la nature de l’activité de la société ?', options: [
      ['oper', 'Activité opérationnelle (commerciale, industrielle, artisanale, libérale, agricole)'],
      ['patri', 'Activité patrimoniale (gestion de patrimoine, immobilier)'],
      ['nsp', 'Je ne sais pas']] },
    { id: 'q8', text: 'Que souhaitez-vous faire du produit de la vente ? (un choix principal)', options: [
      ['revenus', 'Me constituer des revenus'],
      ['reinvestir', 'Réinvestir dans une activité ou un nouveau projet'],
      ['placer', 'Placer et faire fructifier'],
      ['transmettre', 'Transmettre à mes proches'],
      ['nsp', 'Je ne sais pas encore']] },
    { id: 'q9', text: 'Avez-vous prévu de signer une garantie d’actif et de passif (GAP) ?', options: [
      ['oui', 'Oui'],
      ['non', 'Non, la question n’a pas encore été abordée'],
      ['nsp', 'Je ne sais pas ce que c’est']] }
  ];

  var state = { step: 0, answers: {} };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- Règles : réponses -> pistes à étudier ---------- */
  function build(a) {
    var alertes = [];
    var pistes = [];
    var oper = a.q7 !== 'patri';
    var early = a.q1 === 'reflexion' || a.q1 === 'prepare';
    var late = a.q1 === 'negocie' || a.q1 === 'signe';
    var pisteApport = false;

    if (a.q7 === 'patri') {
      alertes.push('Votre société semble avoir une activité patrimoniale (gestion de patrimoine, immobilier). L’abattement pour départ à la retraite et le réinvestissement de l’apport-cession visent des sociétés ou des emplois à activité opérationnelle : ces voies pourraient vous être fermées. À faire qualifier par vos conseils.');
    }

    /* Abattement départ à la retraite (150-0 D ter) */
    if (a.q5 === 'oui' && a.q4 === 'oui' && a.q3 !== 'lt25' && a.q6 !== 'lt1' && a.q7 === 'oper') {
      pistes.push({
        t: 'Abattement de 500 000 € pour départ à la retraite du dirigeant (article 150-0 D ter du CGI)',
        p: 'D’après vos réponses, les principales conditions semblent réunies. Cet abattement fixe vient réduire la plus-value imposable lors de la cession de vos titres.',
        v: 'Les conditions sont strictes et s’apprécient sur plusieurs années : cession de l’intégralité de vos titres (ou de plus de 50 % des droits de vote), société PME soumise à l’impôt sur les sociétés, départ à la retraite dans les deux ans avant ou après la cession. Il ne s’applique pas aux prélèvements sociaux.'
      });
    } else if ((a.q5 === 'oui' || a.q5 === 'nsp') && oper) {
      var manque = [];
      if (a.q5 === 'nsp') manque.push('la date de votre départ à la retraite (dans les 2 ans avant ou après la cession)');
      if (a.q4 !== 'oui') manque.push('une fonction de direction exercée depuis au moins 5 ans, avec une rémunération normale');
      if (a.q3 === 'lt25') manque.push('la détention d’au moins 25 % des droits de vote ou des bénéfices pendant 5 ans');
      if (a.q6 === 'lt1') manque.push('une détention des titres depuis au moins un an');
      if (a.q7 === 'nsp') manque.push('la nature opérationnelle de l’activité de la société');
      pistes.push({
        t: 'Abattement de 500 000 € pour départ à la retraite : éligibilité à vérifier',
        p: 'Ce dispositif concerne le dirigeant de PME qui cède ses titres à l’occasion de son départ à la retraite. Il pourrait vous concerner, sous réserve de conditions à confirmer.',
        v: manque.length ? 'Points à vérifier : ' + manque.join(' ; ') + '.' : 'Les conditions sont strictes et doivent être vérifiées au cas par cas.'
      });
    }

    /* Apport-cession (150-0 B ter) */
    if (a.q2 === 'direct' && early && oper && (a.q8 === 'reinvestir' || a.q8 === 'placer')) {
      pisteApport = true;
      pistes.push({
        t: 'Apport-cession : report d’imposition (article 150-0 B ter du CGI)',
        p: 'Apporter vos titres à une holding que vous contrôlez avant de les céder permet de reporter l’imposition de la plus-value, à condition de réinvestir une partie du prix dans certains emplois.',
        v: 'Pour les cessions depuis le 21 février 2026 : réinvestissement d’au moins 70 % du produit dans les 3 ans, conservation 5 ans. Les emplois éligibles sont limités (activité opérationnelle, acquisition de contrôle, souscription au capital, certains fonds de capital investissement) ; un placement financier classique n’en fait en principe pas partie. Le report n’est pas une exonération : la plus-value en report est imposée aux taux de l’année de l’apport, et l’abattement de 500 000 € pour départ à la retraite ne s’applique pas à cette plus-value. Cette structuration se prépare en amont avec votre avocat et votre expert-comptable.'
      });
    }
    if (a.q2 === 'direct' && late && oper) {
      alertes.push('Vous détenez vos titres en direct et la négociation est avancée : une structuration de type apport-cession risquerait d’arriver trop tard et d’être remise en cause. À faire examiner sans attendre par votre avocat, avant toute signature.');
    }

    /* Détention */
    if (a.q2 === 'holding' || a.q2 === 'les2') {
      pistes.push({
        t: 'Cession par la holding : régime applicable à étudier',
        p: 'Lorsque les titres sont détenus par une holding, c’est elle qui vend. Le régime applicable (titres de participation, holding animatrice ou passive) et l’usage possible du produit se préparent avant la signature.',
        v: 'Dépend de la nature de la holding, de son régime fiscal et de ses activités.'
      });
    }
    if (a.q2 === 'nsp') {
      pistes.push({
        t: 'Clarifier la détention de vos titres',
        p: 'Détenir ses titres en direct ou via une holding ouvre des options fiscales différentes. Un état des lieux (statuts, organigramme juridique) est le premier réflexe.',
        v: 'Votre avocat ou votre expert-comptable peut vous le fournir.'
      });
    }

    /* Objectif du produit de la vente */
    if (a.q8 === 'revenus') {
      pistes.push({
        t: 'Construire un revenu complémentaire après la vente',
        p: 'Transformer une partie du prix en revenus réguliers : placements, plan d’épargne retraite, immobilier, selon votre horizon et votre fiscalité.',
        v: 'Le régime fiscal retenu pour la cession détermine le capital réellement disponible.',
        l: [['Voir : PER ou assurance-vie', 'guides/particuliers/per-ou-assurance-vie/']]
      });
    }
    if (a.q8 === 'placer') {
      pistes.push({
        t: 'Faire fructifier le produit de la cession',
        p: 'Selon que le prix est encaissé à titre personnel ou par une holding, les solutions diffèrent : contrat de capitalisation, SCPI, capital investissement, assurance-vie.',
        v: 'La fiscalité varie selon le support et selon la personne qui détient le placement.',
        l: [['Contrat de capitalisation en société à l’IS', 'guides/dirigeants/contrat-de-capitalisation-societe-is/'], ['Fonds de Private Equity', 'guides/particuliers/fonds-private-equity-qu-est-ce-que-c-est/']]
      });
    }
    if (a.q8 === 'reinvestir' && !pisteApport) {
      pistes.push({
        t: 'Réinvestir dans une activité ou un nouveau projet',
        p: 'Les modalités (société existante, holding, acquisition d’une entreprise) dépendent de la manière dont vous détenez vos titres et du calendrier de la vente.',
        v: 'Si un report d’imposition est envisagé, les emplois du réinvestissement sont strictement encadrés.'
      });
    }
    if (a.q8 === 'transmettre') {
      pistes.push({
        t: 'Transmission anticipée à vos proches',
        p: 'Donation de titres avant la vente, ou transmission du produit après la vente : le moment et la structure conditionnent la fiscalité.',
        v: 'À étudier avec votre notaire, qui connaît votre régime matrimonial et votre situation familiale.'
      });
    }
    if (a.q8 === 'nsp') {
      pistes.push({
        t: 'Clarifier vos objectifs : revenus, réinvestissement, transmission',
        p: 'C’est le point de départ : ce que vous souhaitez faire du prix de vente oriente le choix de la structure et du régime fiscal.',
        v: 'Un premier échange permet de poser les priorités.'
      });
    }

    /* Garantie d'actif et de passif */
    if (a.q9 === 'nsp' || (a.q9 === 'non' && late)) {
      pistes.push({
        t: 'Garantie d’actif et de passif (GAP) : à anticiper',
        p: 'L’acquéreur demande presque toujours une garantie : vous vous engagez à l’indemniser si une dette non révélée ou une perte de valeur apparaît après la vente. Durée, plafond, seuil de déclenchement et garanties de paiement se négocient.',
        v: 'La rédaction relève de votre avocat. Une partie du prix peut rester bloquée pendant la durée de la garantie : cela pèse sur votre trésorerie et sur le délai de réemploi.',
        l: [['En savoir plus sur la GAP', '#gap']]
      });
    }

    /* Préparer */
    if (a.q1 === 'reflexion') {
      pistes.push({
        t: 'Préparer l’entreprise et le dirigeant',
        p: 'Avec plusieurs années devant vous, vous disposez du plus grand nombre de leviers : rémunération, structure de détention, trésorerie, organisation de l’entreprise, calendrier de départ à la retraite.',
        v: 'C’est le bon moment pour établir un calendrier avec vos conseils.'
      });
    }

    return { alertes: alertes, pistes: pistes.slice(0, 6) };
  }

  /* ---------- Affichage ---------- */
  function render() {
    if (state.step >= QUESTIONS.length) return renderResult();
    var q = QUESTIONS[state.step];
    var cur = state.answers[q.id];
    var pct = Math.round((state.step / QUESTIONS.length) * 100);
    var html = '<div class="quiz-progress" aria-live="polite">Question ' + (state.step + 1) + ' sur ' + QUESTIONS.length + '</div>' +
      '<div class="quiz-bar" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
      '<form novalidate><fieldset><legend id="quiz-focus" tabindex="-1">' + esc(q.text) + '</legend>';
    q.options.forEach(function (o, i) {
      html += '<label class="quiz-option"><input type="radio" name="' + q.id + '" value="' + o[0] + '"' + (cur === o[0] ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>';
    });
    html += '</fieldset><div class="quiz-actions">' +
      '<button type="button" class="btn btn-outline" id="quiz-prev"' + (state.step === 0 ? ' style="visibility:hidden"' : '') + '>← Précédent</button>' +
      '<button type="submit" class="btn btn-primary" id="quiz-next"' + (cur ? '' : ' disabled') + '>' + (state.step === QUESTIONS.length - 1 ? 'Voir les pistes à étudier' : 'Suivant →') + '</button>' +
      '</div></form>' +
      '<p class="quiz-note">Orientation indicative, qui ne constitue pas un conseil personnalisé. Aucune de vos réponses n’est enregistrée ni envoyée.</p>';
    root.innerHTML = html;
    var form = root.querySelector('form');
    var next = document.getElementById('quiz-next');
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === q.id) { state.answers[q.id] = e.target.value; next.disabled = false; }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!state.answers[q.id]) return;
      state.step += 1; render(); focusTop();
    });
    var prev = document.getElementById('quiz-prev');
    prev.addEventListener('click', function () { if (state.step > 0) { state.step -= 1; render(); focusTop(); } });
  }

  function focusTop() {
    var el = document.getElementById('quiz-focus');
    if (el) el.focus({ preventScroll: true });
    var r = root.getBoundingClientRect();
    if (r.top < 0) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function recap(res) {
    var lines = ['Mon projet de cession : pistes à étudier (orientation indicative, sans valeur de conseil personnalisé)', ''];
    QUESTIONS.forEach(function (q) {
      var v = state.answers[q.id];
      var label = '';
      q.options.forEach(function (o) { if (o[0] === v) label = o[1]; });
      lines.push('- ' + q.text + ' ' + label);
    });
    lines.push('');
    res.alertes.forEach(function (a) { lines.push('Point de vigilance : ' + a); });
    res.pistes.forEach(function (p, i) { lines.push((i + 1) + '. ' + p.t); });
    return lines.join('\n');
  }

  function renderResult() {
    var res = build(state.answers);
    var html = '<div class="quiz-result"><h3 id="quiz-focus" tabindex="-1">Pistes à étudier dans votre situation</h3>' +
      '<p>D’après vos réponses, voici les sujets à examiner avec vos conseils. Il ne s’agit ni d’un calcul, ni d’une promesse d’économie d’impôt.</p>';
    res.alertes.forEach(function (a) { html += '<div class="quiz-alert" role="note"><b>Point de vigilance.</b> ' + esc(a) + '</div>'; });
    if (!res.pistes.length) {
      html += '<div class="quiz-piste"><h4>Un premier échange permettra de préciser votre situation</h4><p>Vos réponses ne font pas ressortir de dispositif particulier à ce stade. Une étude personnalisée reste la meilleure façon d’identifier vos marges de manœuvre.</p></div>';
    }
    res.pistes.forEach(function (p) {
      html += '<div class="quiz-piste"><h4>' + esc(p.t) + '</h4><p>' + esc(p.p) + '</p><p class="vigilance"><b>À vérifier :</b> ' + esc(p.v) + '</p>';
      if (p.l) {
        html += '<p class="vigilance">';
        p.l.forEach(function (l, i) {
          var href = l[1].charAt(0) === '#' ? l[1] : BASE + l[1];
          html += (i ? ' · ' : '') + '<a href="' + esc(href) + '">' + esc(l[0]) + '</a>';
        });
        html += '</p>';
      }
      html += '</div>';
    });
    html += '<div class="article-callout"><p><b>Cette orientation est indicative.</b> Elle ne remplace pas une étude personnalisée, qui tient compte de votre situation complète et des conditions précises de chaque dispositif.</p></div>' +
      '<div class="quiz-result-actions">' +
      '<a class="btn btn-gold" href="' + CALENDLY + '" target="_blank" rel="noopener">Je prends rendez-vous</a>' +
      '<button type="button" class="btn btn-outline" id="quiz-copy">Copier mon récapitulatif</button>' +
      '<button type="button" class="btn btn-outline" id="quiz-restart">Recommencer</button>' +
      '<span class="quiz-copied" id="quiz-copied" role="status"></span></div>' +
      '<p class="quiz-privacy">Aucune de vos réponses n’a été enregistrée ou envoyée : elles restent dans votre navigateur et disparaissent quand vous fermez la page.</p></div>';
    root.innerHTML = html;
    document.getElementById('quiz-restart').addEventListener('click', function () { state = { step: 0, answers: {} }; render(); focusTop(); });
    document.getElementById('quiz-copy').addEventListener('click', function () {
      var text = recap(res);
      var done = function () { document.getElementById('quiz-copied').textContent = 'Récapitulatif copié.'; };
      var fail = function () { document.getElementById('quiz-copied').textContent = 'Copie impossible : sélectionnez le texte manuellement.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fail);
      } else {
        try {
          var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); document.body.removeChild(ta); ok ? done() : fail();
        } catch (e) { fail(); }
      }
    });
  }

  render();
})();
