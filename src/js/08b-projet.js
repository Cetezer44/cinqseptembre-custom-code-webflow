/* ===== Page projet =====
   La structure est dans le Designer : .cs-projet-hero (image, titre, credits),
   puis la description et le Rich Text des photos. Ce module ajoute :

   1. l'entree du haut de page — l'image principale se devoile en masque, le
      titre et les credits montent ensuite, puis l'image d'introduction se
      devoile a son tour (08b-projet.css) ;
   2. le devoilement des blocs de photos du Rich Text, au defilement ;
   3. un leger glissement des images dans leur cadre pendant le defilement ;
   4. le curseur « Projet suivant » sur le lien de bas de page.

   Il remplace le script qui vivait dans le code personnalise de la page :
   avec Barba, un script de page n'est pas execute quand on arrive par une
   transition. Reglages : CS.config.projet (01-core.js). */
CS.module('projet', CS.config.projet.pages, function (ctx) {
  var P = CS.config.projet, page = ctx.conteneur, reduit = CS.reduit();

  if (reduit) return;
  page.classList.add('cs-projet-anime');
  var vivant = true;
  ctx.aLaSortie(function () { vivant = false; });

  /* Une image n'entre en scene qu'une fois decodee (dans la limite de `max`) :
     sinon le masque s'ouvre sur un cadre vide et l'image surgit d'un coup. */
  function prete(img, max) {
    if (!img) return Promise.resolve();
    img.loading = 'eager';
    var p = img.decode ? img.decode().catch(function () {}) :
      new Promise(function (r) {
        if (img.complete) return r();
        img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true });
      });
    return Promise.race([p, CS.attendre(max)]);
  }

  /* ---- 1. Haut de page ----
     Dans l'ordre : l'image principale se devoile de haut en bas ; le titre
     apparait lettre par lettre, comme au survol des liens du menu ; les autres textes suivent, ligne par
     ligne et colonne apres colonne ; l'image d'introduction se devoile enfin,
     dans la continuite de l'image principale. Reglages : CS.config.projet. */
  var hero = page.querySelector(P.hero), intro = page.querySelector(P.intro);
  if (hero) hero.setAttribute('data-entree', 'masque');
  if (intro) intro.setAttribute('data-entree', 'masque');
  void page.offsetWidth;                        // fige l'etat masque avant de lancer

  /* Decoupe un texte simple en lignes, telles qu'elles sont affichees a cet
     instant : chaque ligne devient un masque (.cs-ligne) dont le contenu
     (.cs-ligne__int) monte. `base` et `pas` (ms) reglent le depart de la
     premiere ligne et l'ecart entre deux lignes. Rend l'instant de fin (ms). */
  var decoupes = [];
  function decouper(el, base, pas) {
    var brut = el.textContent;
    /* texte simple uniquement : sinon l'element est affiche tel quel */
    if (el.children.length || !brut.trim()) { el.classList.add('cs-lignes'); return 0; }
    var pre = /pre/.test(getComputedStyle(el).whiteSpace);
    var dures = pre ? brut.replace(/\r/g, '').split('\n') : [brut];
    el.textContent = '';
    var mots = [];
    dures.forEach(function (d, n) {
      var ws = d.trim().split(/\s+/).filter(Boolean);
      if (!ws.length) { mots.push({ vide: true }); el.appendChild(document.createElement('br')); return; }
      ws.forEach(function (w) {
        var s = document.createElement('span');
        s.style.display = 'inline-block';
        s.textContent = w;
        el.appendChild(s); el.appendChild(document.createTextNode(' '));
        mots.push({ s: s, dure: n });
      });
      if (n < dures.length - 1) el.appendChild(document.createElement('br'));
    });
    /* regroupe les mots par ligne affichee */
    var lignes = [], cour = null;
    mots.forEach(function (m) {
      if (m.vide) { lignes.push(null); cour = null; return; }
      var y = m.s.offsetTop;
      if (!cour || cour.dure !== m.dure || Math.abs(cour.y - y) > 2) { cour = { dure: m.dure, y: y, mots: [] }; lignes.push(cour); }
      cour.mots.push(m.s.textContent);
    });
    el.textContent = '';
    var rang = 0;
    lignes.forEach(function (l) {
      var masque = document.createElement('span');
      masque.className = 'cs-ligne';
      if (!l) { masque.textContent = '\u00a0'; el.appendChild(masque); return; }
      var int = document.createElement('span');
      int.className = 'cs-ligne__int';
      int.textContent = l.mots.join(' ');
      int.style.transitionDelay = (base + rang * pas) + 'ms';
      rang++;
      masque.appendChild(int); el.appendChild(masque);
    });
    el.classList.add('cs-lignes');
    decoupes.push({ el: el, brut: brut });
    return base + Math.max(0, rang - 1) * pas + P.texte.duree;
  }
  /* Decoupe un titre en lettres : chacune entre par le haut de son masque,
     l'une apres l'autre, comme au survol des liens du menu. Les lettres sont
     groupees par mot, pour qu'un retour a la ligne ne coupe jamais un mot. */
  function decouperLettres(el, base, pas) {
    var brut = el.textContent, texte = brut.replace(/\s+/g, ' ').trim();
    if (el.children.length || !texte) { el.classList.add('cs-lignes'); return 0; }
    el.textContent = '';
    var n = 0;
    texte.split(' ').forEach(function (mot, i) {
      if (i) el.appendChild(document.createTextNode(' '));
      var m = document.createElement('span');
      m.className = 'cs-mot';
      Array.from(mot).forEach(function (c) {
        var masque = document.createElement('span'), a = document.createElement('span');
        masque.className = 'cs-lettre';
        a.className = 'cs-lettre__int';
        a.textContent = c;
        a.style.transitionDelay = (base + n * pas) + 'ms';
        n++;
        masque.appendChild(a); m.appendChild(masque);
      });
      el.appendChild(m);
    });
    el.classList.add('cs-lignes');
    el.setAttribute('aria-label', texte);
    decoupes.push({ el: el, brut: brut });
    return base + Math.max(0, n - 1) * pas + P.texte.duree;
  }
  /* Une fois tout entre, le texte d'origine reprend sa place : il se remet a
     passer a la ligne librement si la fenetre change de taille. */
  function recoudre() {
    decoupes.forEach(function (d) { d.el.textContent = d.brut; d.el.classList.remove('cs-lignes'); });
    decoupes = [];
    if (hero) hero.classList.add('est-pose');
  }

  var imgIntro = intro && intro.querySelector('img');
  var introPrete = prete(imgIntro, P.attenteImage + P.suite);
  /* les lignes se mesurent avec la bonne police : on attend qu'elle soit la (0,7 s au plus) */
  var polices = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, CS.attendre(700)]) : Promise.resolve();
  var tFin;
  Promise.all([prete(hero && hero.querySelector('img'), P.attenteImage), polices]).then(function () {
    if (!vivant) return;
    if (hero) {
      var X = P.texte, fin = 0;
      var titre = hero.querySelector(X.titre);
      if (titre) fin = Math.max(fin, decouperLettres(titre, X.departTitre, X.pasTitre));
      Array.prototype.forEach.call(hero.querySelectorAll(X.colonnes), function (col, c) {
        fin = Math.max(fin, decouper(col, X.departColonnes + c * X.pasColonne, X.pasLigne));
      });
      void hero.offsetWidth;                    // fige les lignes en bas de leur masque
      hero.classList.add('est-entre');
      tFin = setTimeout(function () { if (vivant) recoudre(); }, fin + 250);
    }
    return Promise.all([CS.attendre(hero ? P.suite : 0), introPrete]);
  }).then(function () {
    if (vivant && intro) intro.classList.add('est-entre');
  });
  ctx.aLaSortie(function () { clearTimeout(tFin); });

  /* ---- 1 bis. Sections en fondu au defilement ----
     Chaque section (haut de page, introduction, composants du Rich Text,
     projet suivant) apparait en opacite quand son contenu depasse de 15 % le
     bas de l'ecran, et disparait de la meme facon par le haut (et inversement
     en remontant). La mesure se fait sur le contenu : les marges interieures
     de la section sont deduites. L'opacite n'est pas liee au defilement, c'est
     une transition. Le haut de page et l'introduction sont visibles d'emblee :
     leur entree est jouee par les masques ci-dessus.
     Tout est pose ici, de facon synchrone a l'arrivee sur la page : aucune
     section n'a le temps d'etre affichee avant d'etre masquee. */
  if ('IntersectionObserver' in window) {
    var F = P.fondu, sections = Array.prototype.slice.call(page.querySelectorAll(F.sections)), observateurs = [], tf;
    var basculer = function (entrees) {
      entrees.forEach(function (e) { e.target.classList.toggle('est-visible', e.isIntersecting); });
    };
    var observer = function () {
      observateurs.forEach(function (o) { o.disconnect(); });
      observateurs = [];
      var h = window.innerHeight, m = Math.round(h * F.marge), max = Math.round(h * 0.4);
      sections.forEach(function (el) {
        var st = getComputedStyle(el);
        var haut = Math.min(max, m + (parseFloat(st.paddingBottom) || 0));
        var bas = Math.min(max, m + (parseFloat(st.paddingTop) || 0));
        /* haut de page et introduction : jamais masques par le bas (ils sont la
           des l'arrivee, l'introduction depasse a peine en bas d'ecran) ; ils
           ne font que disparaitre et revenir par le haut */
        var marges = el.matches(F.dEmblee) ? '-' + haut + 'px 0px 100000px 0px' : '-' + haut + 'px 0px -' + bas + 'px 0px';
        var o = new IntersectionObserver(basculer, { rootMargin: marges });
        o.observe(el); observateurs.push(o);
      });
    };
    sections.forEach(function (el) {
      el.classList.add('cs-fondu');
      if (el.matches(F.dEmblee)) el.classList.add('est-visible');
    });
    observer();
    ctx.ecoute(window, 'resize', function () { clearTimeout(tf); tf = setTimeout(observer, 200); }, { passive: true });
    ctx.aLaSortie(function () { clearTimeout(tf); observateurs.forEach(function (o) { o.disconnect(); }); });
  }

  /* ---- 1 ter. Projet suivant ----
     Au survol du lien, le curseur devient « -> Projet suivant » (fleche animee
     en boucle). Le libelle ecrit dans la page ne sert alors plus : il est
     masque (classe a-curseur), et reste affiche au tactile. L'apparition de la
     section (zoom de l'image, titre en masque) est en CSS, sur est-visible. */
  var suivant = page.querySelector(P.suivant);
  if (suivant && CS.curseur(ctx, suivant, P.libelleSuivant, 'fleche', function () { return true; })) {
    suivant.classList.add('a-curseur');
  }

  /* ---- 2. Blocs de photos : devoiles quand ils entrent a l'ecran ---- */
  var blocs = Array.prototype.slice.call(page.querySelectorAll(P.blocs));
  if (blocs.length && 'IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        /* decalage entre les images d'un meme bloc, dans l'ordre de lecture */
        var enfants = Array.prototype.slice.call(e.target.children);
        enfants.sort(function (a, b) {
          var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          return (ra.top - rb.top) || (ra.left - rb.left);
        });
        enfants.forEach(function (k, i) { k.style.setProperty('--cs-d', (i * P.decalage) + 'ms'); });
        e.target.classList.add('est-devoile');
        obs.unobserve(e.target);
      });
    }, { threshold: P.seuil });
    blocs.forEach(function (b) { obs.observe(b); });
    ctx.aLaSortie(function () { obs.disconnect(); });
  } else {
    blocs.forEach(function (b) { b.classList.add('est-devoile'); });
  }

  /* ---- 3. Glissement des images dans leur cadre ----
     Le cadre ne bouge pas ; l'image, legerement agrandie, se deplace dedans
     selon la position du cadre a l'ecran. */
  var cadres = Array.prototype.slice.call(page.querySelectorAll(P.cadre))
    .filter(function (el) { var c = el.firstElementChild; return c && c.tagName === 'IMG'; });
  if (cadres.length) {
    page.style.setProperty('--cs-zoom', (1 + 2 * P.amplitude + 0.012).toFixed(3));
    page.classList.add('cs-projet-parallaxe');
    var enAttente = false;
    var image = function () {
      enAttente = false;
      var h = window.innerHeight;
      for (var i = 0; i < cadres.length; i++) {
        var r = cadres[i].getBoundingClientRect();
        if (r.bottom < -200 || r.top > h + 200) continue;
        /* +1 quand le cadre arrive par le bas, -1 quand il sort par le haut */
        var p = ((r.top + r.height / 2) - h / 2) / ((h + r.height) / 2);
        p = Math.max(-1, Math.min(1, p));
        cadres[i].firstElementChild.style.transform =
          'translate3d(0,' + (-p * P.amplitude * r.height).toFixed(1) + 'px,0) scale(var(--cs-zoom))';
      }
    };
    var demander = function () { if (!enAttente) { enAttente = true; requestAnimationFrame(image); } };
    ctx.ecoute(window, 'scroll', demander, { passive: true });
    ctx.ecoute(window, 'resize', demander, { passive: true });
    image();
    var t = setTimeout(image, 400);       // la mise en page bouge encore pendant le chargement des images
    ctx.aLaSortie(function () { clearTimeout(t); });
  }
});
