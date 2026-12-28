/* ===== Pointeur =====
   Un rond de 8 px en mode difference suit la souris et remplace le curseur
   natif sur tout le site. Au survol d'un element cliquable, un cercle de 1 px
   de contour grandit autour du rond (transition CSS, voir 09-pointeur.css).

   Le pointeur vit dans <body>, hors des conteneurs Barba : il est cree une
   seule fois et traverse les changements de page. Le curseur natif n'est
   masque qu'au premier mouvement de souris (classe cs-a-pointeur sur <html>) :
   au tactile, ou si ce script ne demarre pas, rien ne change.

   La ou un curseur a libelle est affiche (« Decouvrir », « Fermer »), il porte
   deja son propre cercle anime : le rond s'efface et le cercle de survol ne
   s'ajoute pas. */
(function () {
  var P = CS.config.pointeur;
  if (!P || !P.actif) return;

  function demarrer() {
    if (!CS.sourisFine() || document.querySelector('.cs-pointeur')) return;

    var el = document.createElement('div');
    el.className = 'cs-pointeur';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="cs-pointeur__cercle"></span><span class="cs-pointeur__rond"></span>';
    document.body.appendChild(el);

    var racine = document.documentElement, x = -100, y = -100, vu = false;

    function evaluer(cible) {
      /* un curseur a libelle est affiche : il prend toute la place, le rond s'efface */
      var libelle = !!document.querySelector('.cs-curseur.is-visible');
      el.classList.toggle('a-libelle', libelle);
      el.classList.toggle('est-survol', !libelle && !!(cible && cible.closest && cible.closest(P.survol)));
    }

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      if (!vu) { vu = true; racine.classList.add('cs-a-pointeur'); }
      /* dans une iframe (video), la souris nous echappe : on rend la main au curseur natif */
      el.classList.toggle('est-visible', e.target.tagName !== 'IFRAME');
      evaluer(e.target);
    }, { passive: true });

    /* la souris quitte la fenetre */
    racine.addEventListener('pointerleave', function () { el.classList.remove('est-visible', 'est-survol'); });

    /* au toucher (ecrans hybrides), le rond n'a rien a faire a l'ecran */
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') el.classList.remove('est-visible', 'est-survol');
    }, { passive: true });

    /* apres un clic, la page peut changer sous une souris immobile :
       on regarde a nouveau ce qu'il y a sous le rond */
    function revoir() { if (vu) evaluer(document.elementFromPoint(x, y)); }
    document.addEventListener('click', function () {
      setTimeout(revoir, 400); setTimeout(revoir, 1300);
    }, true);
  }

  CS.pret(demarrer);
})();
