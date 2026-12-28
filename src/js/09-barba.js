/* ===== Demarrage et transitions de page (Barba) =====
   Barba remplace le contenu de la page sans recharger : la barre de
   navigation (hors du conteneur) reste en place, et le code n'est telecharge
   qu'une fois. A chaque changement de page :

     1. la page qui part s'efface (fondu)            -> CS.sortir()
     2. Barba echange les conteneurs
     3. la nouvelle page s'installe                  -> CS.entrer(conteneur)
     4. elle apparait (fondu)

   Dans Webflow, chaque page a un element [data-barba="container"] avec un
   data-barba-namespace. Sans cet element — ou si Barba est desactive dans
   CS.config.transitions — le site fonctionne en chargement classique.

   Bibliotheque : @barba/core 2.10.3 (MIT), embarquee dans ce fichier. */
(function () {
  var T = CS.config.transitions;

  /* Navigation programmee : par Barba s'il tourne, sinon classique */
  CS.aller = function (url) {
    if (CS.barbaActif && window.barba) window.barba.go(url);
    else location.href = url;
  };

  function fondre(el, de, vers, duree) {
    if (!el.animate) { el.style.opacity = vers; return Promise.resolve(); }
    var d = CS.reduit() ? Math.min(duree, 150) : duree;
    var a = el.animate([{ opacity: de }, { opacity: vers }],
      { duration: d, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
    /* Garde-fou : dans un onglet en arriere-plan les animations sont en pause
       et « finished » n'arriverait jamais — la navigation ne doit pas en dependre. */
    return Promise.race([a.finished.catch(function () {}), CS.attendre(d + 150)])
      .then(function () { el.style.opacity = vers; a.cancel(); });
  }

  /* Rideau : le panneau se devoile ou se referme par le haut. clip-path ne
     touche ni a la mise en page ni au contenu, qui reste immobile dessous. */
  var FERME = 'inset(0 0 100% 0)', OUVERT = 'inset(0 0 0% 0)';
  function rideau(el, de, vers) {
    if (CS.reduit() || !el.animate) return fondre(el, de === FERME ? 0 : 1, vers === FERME ? 0 : 1, 150);
    var a = el.animate([{ clipPath: de }, { clipPath: vers }],
      { duration: T.rideau, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
    return Promise.race([a.finished.catch(function () {}), CS.attendre(T.rideau + 150)])
      .then(function () { el.style.clipPath = vers === OUVERT ? '' : vers; a.cancel(); });
  }

  /* Panneau de Contact : il descend du haut de l'ecran a l'ouverture et y
     remonte a la fermeture, d'un bloc (transform). Pendant ces mouvements son
     contenu n'est pas encore — ou plus — affiche : faire glisser le panneau
     donne la meme image que le devoiler par un masque, mais le mouvement est
     pris en charge par le compositeur du navigateur. Il reste fluide pendant
     que la page s'installe, la ou un clip-path anime (redessine a chaque
     image) pouvait sauter des images ou faire clignoter le fond. */
  var HAUT = 'translate3d(0,-100%,0)', POSE = 'translate3d(0,0,0)';
  function glisser(el, de, vers) {
    if (CS.reduit() || !el.animate) return fondre(el, de === HAUT ? 0 : 1, vers === HAUT ? 0 : 1, 150);
    el.classList.add('en-rideau');
    var a = el.animate([{ transform: de }, { transform: vers }],
      { duration: T.rideau, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
    return Promise.race([a.finished.catch(function () {}), CS.attendre(T.rideau + 150)])
      .then(function () {
        el.style.transform = vers === POSE ? '' : vers;
        if (vers === POSE) { el.style.willChange = ''; el.classList.remove('en-rideau'); }
        a.cancel();
      });
  }

  /* ---- Sortie des images en masque (vers une page projet) ----
     Toutes les images visibles de la mosaique ou de la vue liste disparaissent
     sous un masque qui descend du haut vers le bas, l'une apres l'autre (de
     haut en bas, puis de gauche a droite). On masque le cadre et non l'image,
     pour que son fond disparaisse avec elle. En vue liste, le titre de chaque
     projet disparait de la meme facon, en meme temps que son image. Depuis une
     page projet (clic sur « Projet suivant »), ce sont l'image et le nom du
     projet suivant qui sortent ainsi. */
  function sortirImages(page) {
    if (CS.reduit() || !page.animate) return Promise.resolve();
    if (CS.collage && CS.collage.figer) CS.collage.figer();
    var M = T.masque, vw = window.innerWidth, vh = window.innerHeight;
    var cadres = Array.prototype.slice.call(page.querySelectorAll('.cs-collage__case, .cs-liste__cadre, .cs-projet-suivant__image, .cs-projet-suivant__nom'))
      .map(function (el) { return { el: el, r: el.getBoundingClientRect() }; })
      .filter(function (o) {
        if (o.r.bottom <= 0 || o.r.top >= vh || o.r.right <= 0 || o.r.left >= vw || !o.r.width) return false;
        return !o.el.checkVisibility || o.el.checkVisibility({ checkOpacity: true, opacityProperty: true, checkVisibilityCSS: true, visibilityProperty: true });
      })
      .sort(function (a, b) { return (a.r.top - b.r.top) || (a.r.left - b.r.left); });
    if (!cadres.length) return Promise.resolve();
    cadres.forEach(function (o, i) {
      var cibles = [o.el];
      /* vue liste : le titre du projet part avec son image, au meme instant */
      var carte = o.el.closest('.cs-liste__carte'), nom = carte && carte.querySelector('.cs-liste__nom');
      if (nom) cibles.push(nom);
      cibles.forEach(function (el) {
        el.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }],
          { duration: M.duree, delay: i * M.decalage, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' });
      });
    });
    return CS.attendre(M.duree + M.decalage * (cadres.length - 1) + 30);
  }

  /* Ce que Webflow fait a chaque chargement et qu'il faut refaire a la main */
  function majDocument(data) {
    /* identifiant de page, lu par les interactions Webflow */
    var m = data.next.html && data.next.html.match(/<html[^>]*\sdata-wf-page="([^"]+)"/);
    if (m) document.documentElement.setAttribute('data-wf-page', m[1]);
    /* lien courant dans la navigation */
    var ici = location.pathname.replace(/\/+$/, '') || '/';
    Array.prototype.forEach.call(document.querySelectorAll('.fixed-nav a[href]'), function (a) {
      var h = (a.getAttribute('href') || '').replace(/\/+$/, '') || '/';
      var courant = h === ici;
      a.classList.toggle('w--current', courant);
      if (courant) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  function relancerWebflow() {
    try {
      if (!window.Webflow) return;
      window.Webflow.destroy();
      window.Webflow.ready();
      var ix2 = window.Webflow.require && window.Webflow.require('ix2');
      if (ix2 && ix2.init) ix2.init();
    } catch (e) {}
  }

  function demarrer() {
    var conteneur = document.querySelector('[data-barba="container"]');
    CS.entrer(conteneur || document.body);

    if (!T.actif || !window.barba || !conteneur) return;
    if (T.exclure.some(function (r) { return r.test(location.pathname); })) return;

    document.body.setAttribute('data-barba', 'wrapper');
    try {
      window.barba.init({
        timeout: 8000,
        prevent: function (o) {
          var a = document.createElement('a'); a.href = o.href;
          return T.exclure.some(function (r) { return r.test(a.pathname); });
        },
        transitions: [{
          /* Vers une page projet : les images a l'ecran sortent en masque, le
             reste de la page s'efface, puis la page projet joue son entree
             (image principale, textes, image d'introduction : 08b-projet). */
          name: 'projet-ouvre',
          /* Pas depuis Contact : fermer Contact au-dessus d'une page projet doit
             jouer contact-ferme (le panneau noir remonte). Sans cette regle,
             c'est cette transition-ci, declaree en premier, qui l'emportait et
             le panneau s'effacait d'un coup. */
          from: { custom: function (data) { return !data.current || data.current.namespace !== 'contact'; } },
          to: { namespace: ['projet'] },
          leave: function (data) {
            var page = data.current.container;
            return sortirImages(page).then(function () { return fondre(page, 1, 0, T.sortie); });
          },
          afterLeave: function () { CS.sortir(); },
          beforeEnter: function (data) {
            CS.navigationInterne = true;
            majDocument(data);
            CS.entrer(data.next.container);
          },
          enter: function () {},
          after: function () { relancerWebflow(); }
        }, {
          /* Vers Contact : la page en place ne bouge pas, le noir descend dessus.
             sync = les deux pages coexistent le temps du mouvement. */
          name: 'contact-ouvre',
          sync: true,
          to: { namespace: ['contact'] },
          /* Avant que le rideau parte : la page en place est contenue sous lui
             (voir .cs-sous-rideau), et le logo central de l'accueil s'efface. */
          beforeLeave: function (data) {
            /* En mode sync, Barba a deja insere Contact dans le document : on
               le range tout de suite au-dessus de l'ecran, sinon le panneau
               noir s'afficherait en entier pendant que le logo s'efface. */
            var suivante = data.next && data.next.container;
            if (suivante) { if (CS.reduit()) suivante.style.opacity = 0; else { suivante.style.willChange = 'transform'; suivante.style.transform = HAUT; } }
            var page = data.current.container;
            page.classList.add('cs-sous-rideau');
            var logo = page.querySelector('.cs-collage-logo');
            if (logo) return fondre(logo, 1, 0, T.logo);
          },
          leave: function () {},
          beforeEnter: function (data) {
            CS.navigationInterne = true;
            if (!CS.reduit()) data.next.container.style.transform = HAUT;
            else data.next.container.style.opacity = 0;
            majDocument(data);
            CS.entrer(data.next.container);
          },
          enter: function (data) { return glisser(data.next.container, HAUT, POSE); },
          after: function (data) {
            CS.sortir();                               // la page restee dessous
            data.next.container.style.opacity = '';
            relancerWebflow();
          }
        }, {
          /* Depuis Contact : la page suivante s'installe dessous, le rideau remonte. */
          name: 'contact-ferme',
          sync: true,
          from: { namespace: ['contact'] },
          /* Sortie en deux temps : le contenu de Contact s'efface bloc apres
             bloc et le filet se retire (07-contact.css, classe est-sortie),
             puis le panneau noir remonte jusqu'en haut. La barre de navigation
             attend le panneau pour remonter avec lui (classe cs-contact-sortie sur <html>). */
          beforeEnter: function (data) {
            CS.navigationInterne = true;
            if (!CS.reduit()) {
              document.documentElement.classList.add('cs-contact-sortie');
              data.current.container.classList.add('est-sortie');
              data.current.container.style.willChange = 'transform';
            }
            data.next.container.classList.add('cs-sous-rideau');
            majDocument(data);
            CS.entrer(data.next.container);
          },
          leave: function (data) {
            return CS.attendre(CS.reduit() ? 0 : T.contactSortie)
              .then(function () { return glisser(data.current.container, POSE, HAUT); });
          },
          enter: function () {},
          after: function (data) {
            CS.sortir();                               // Contact
            document.documentElement.classList.remove('cs-contact-sortie');
            data.next.container.classList.remove('cs-sous-rideau');
            relancerWebflow();
          }
        }, {
          name: 'fondu',
          leave: function (data) { return fondre(data.current.container, 1, 0, T.sortie); },
          afterLeave: function () { CS.sortir(); },
          beforeEnter: function (data) {
            CS.navigationInterne = true;
            data.next.container.style.opacity = 0;
            majDocument(data);
            CS.entrer(data.next.container);
          },
          enter: function (data) { return fondre(data.next.container, 0, 1, T.entree); },
          after: function (data) {
            data.next.container.style.opacity = '';
            relancerWebflow();
          }
        }]
      });
      CS.barbaActif = true;

      /* Prechargement au survol (ou au toucher) d'un lien interne. Barba doit
         connaitre la page d'arrivee avant de choisir sa transition : sans cela
         la sortie attend la reponse du serveur, et le clic semble sans effet
         pendant un instant. */
      var precharger = function (e) {
        var a = e.target.closest ? e.target.closest('a[href]') : null;
        if (!a || a._csPre) return;
        a._csPre = true;
        if (a.origin !== location.origin || a.pathname === location.pathname || a.target === '_blank') return;
        if (T.exclure.some(function (r) { return r.test(a.pathname); })) return;
        try { window.barba.prefetch(a.href); } catch (err) {}
      };
      document.addEventListener('pointerover', precharger, { passive: true });
      document.addEventListener('touchstart', precharger, { passive: true });
    } catch (e) {
      if (window.console) console.error('[CS] barba', e);
    }
  }

  CS.pret(demarrer);
})();
