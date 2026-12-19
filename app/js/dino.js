/* ---------- Mon dino : Rex dessiné par l'app, aux couleurs et accessoires de chacun ----------
   Les animations (respiration, clignement, saut de joie) sont pour tout le monde ; Premium débloque
   les couleurs et accessoires en plus. Les clés valides sont dans Calc.DINO (contrôlées à la sauvegarde). */
const DINO_COL = { // corps, contour, ventre
  vert: ['Vert', '#2f9e63', '#1f7a4a', '#d9f2c4'], bleu: ['Bleu', '#3b82c4', '#285f94', '#d6e8f7'], orange: ['Orange', '#e8873a', '#b8641f', '#fbe3cc'],
  violet: ['Violet', '#7d5bc9', '#5a3e9a', '#e6dcf7'], rose: ['Rose', '#e0709a', '#b24f76', '#fbdde8'], rouge: ['Rouge', '#d94a4a', '#a83434', '#fadcd6'],
  jaune: ['Jaune', '#e8b93a', '#b88d1f', '#fbf0cc'], turquoise: ['Turquoise', '#2aa7a0', '#1c7c77', '#d2f1ee'], chocolat: ['Chocolat', '#8a5a3c', '#633f29', '#f0dcc8'],
  gris: ['Gris acier', '#6f7c86', '#4f5a62', '#e3e8eb'], nuit: ['Noir et or', '#2b2f36', '#15181c', '#e9c46a'], neige: ['Blanc neige', '#eef1f2', '#b9c3c8', '#cfe6f2']
};
const DINO_ACC = {
  h: { '': 'Rien', bandeau: 'Bandeau', casquette: 'Casquette', envers: 'Casquette à l’envers', bonnet: 'Bonnet', couronne: 'Couronne', cowboy: 'Chapeau de cowboy', casque: 'Casque audio', aureole: 'Auréole' },
  y: { '': 'Rien', soleil: 'Lunettes de soleil', rondes: 'Lunettes rondes', coeur: 'Lunettes cœur' },
  m: { '': 'Rien', haltere: 'Haltère', eau: 'Bouteille d’eau', pomme: 'Pomme', kettle: 'Kettlebell', shaker: 'Shaker de protéines', banane: 'Banane', ballon: 'Ballon de basket', or: 'Haltère en or' },
  k: { '': 'Rien', medaille: 'Médaille d’or', chaine: 'Chaîne en or', noeud: 'Nœud papillon', echarpe: 'Écharpe', ceinture: 'Ceinture de champion' }
};
const DINO_DEF = { c: 'vert', h: 'bandeau', y: '', k: '', m: 'haltere' }; // comme Calc
/* Le dino affiché : sans Premium, un choix Premium redevient celui de base. vip = l'abonnement du propriétaire. */
const dinoOf = (d, vip) => ({ ...DINO_DEF, ...Calc.cleanDino(d, vip) });
const myDino = () => dinoOf(state?.dino, premium);
const HEAD = 'M62 62c0-28 20-44 46-44 20 0 32 8 38 20h14c20 0 30 10 30 26 0 20-12 32-34 32H98C74 96 62 82 62 62z';
let dinoN = 0;
const bell = (p, e, bar) => `<path d="M145 118h34" stroke="${bar}" stroke-width="6" stroke-linecap="round"/><g fill="${p}" stroke="${e}" stroke-width="2"><rect x="135" y="102" width="12" height="32" rx="5"/><rect x="177" y="102" width="12" height="32" rx="5"/></g>`;
const HAND = { // centré sur les poings (154 et 168, 118)
  haltere: bell('#f5a332', '#d6861c', '#55625d'), or: bell('#f5c542', '#b8860b', '#c99a1c') + '<path d="M138 106v8M180 106v8" stroke="#fff6c9" stroke-width="2.5" stroke-linecap="round"/>',
  eau: '<rect x="152" y="90" width="18" height="46" rx="6" fill="#bfe3f7" stroke="#5aa6d6" stroke-width="2"/><rect x="155" y="83" width="12" height="9" rx="2" fill="#3d6fb6"/><path d="M152 104h18" stroke="#5aa6d6" stroke-width="2"/><path d="M157 110v18" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>',
  pomme: '<path d="M161 100c-4-6-16-6-19 4-3 12 6 26 13 26 3 0 4-2 6-2s3 2 6 2c7 0 16-14 13-26-3-10-15-10-19-4z" fill="#e5484d" stroke="#b8333a" stroke-width="2"/><path d="M161 100c0-5 2-9 5-11" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M164 94c4-5 10-5 12-2-3 4-8 4-12 2z" fill="#2f9e63"/>',
  kettle: '<path d="M148 128v-12a13 13 0 0 1 26 0v12" fill="none" stroke="#4f5a62" stroke-width="7"/><circle cx="161" cy="138" r="17" fill="#5d6a74" stroke="#3a3f46" stroke-width="2"/><path d="M151 134a11 11 0 0 1 6-8" stroke="#a9b4bc" stroke-width="3" stroke-linecap="round" fill="none"/>',
  shaker: '<rect x="151" y="96" width="20" height="42" rx="5" fill="#f4f1ea" stroke="#c9d4cf" stroke-width="2"/><rect x="149" y="88" width="24" height="10" rx="3" fill="#e5484d"/><rect x="157" y="82" width="8" height="7" rx="2" fill="#b8333a"/><path d="M151 118h20v15a5 5 0 0 1-5 5h-10a5 5 0 0 1-5-5z" fill="#8a5a3c" opacity=".8"/>',
  banane: '<path d="M140 112c8 22 34 26 48 6-2-2-4-2-6-1-12 12-30 8-38-7z" fill="#f5d142" stroke="#c9a21c" stroke-width="2" stroke-linejoin="round"/><path d="M138 110l3 3M188 116l-4 2" stroke="#6b4a2b" stroke-width="3" stroke-linecap="round"/>',
  ballon: '<circle cx="161" cy="126" r="18" fill="#e8873a" stroke="#9c5320" stroke-width="2"/><path d="M143 126h36M161 108v36M148 113c8 8 8 18 0 26M174 113c-8 8-8 18 0 26" fill="none" stroke="#9c5320" stroke-width="2"/>'
};
/* Vues rapprochées pour les vignettes de l'écran Mon dino. */
const DINO_VB = { h: '36 -18 160 86', y: '80 30 84 44', k: '62 88 84 76', m: '126 78 70 82' };
const NONE = '<svg class="none" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#9ba7a2" stroke-width="2"/><path d="M6.5 17.5l11-11" stroke="#9ba7a2" stroke-width="2" stroke-linecap="round"/></svg>';
/* Petits effets autour du dino pendant une réaction (étoiles, notes, miettes, effort). */
const DINO_FX = {
  joy: '<path d="M28 22l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#f5c542"/><path d="M178 6a5 5 0 0 1 10 0 5 5 0 0 1 10 0c0 7-10 12-10 12s-10-5-10-12z" fill="#e5484d"/><path d="M190 96l2 5 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1z" fill="#f5c542"/><path d="M14 64a4 4 0 0 1 8 0 4 4 0 0 1 8 0c0 6-8 10-8 10s-8-4-8-10z" fill="#e5484d"/>',
  dance: '<text x="18" y="46" font-size="30" font-weight="700" fill="#3d6fb6">♪</text><text x="176" y="22" font-size="28" font-weight="700" fill="#9b5de5">♫</text><text x="186" y="104" font-size="22" font-weight="700" fill="#e8873a">♪</text>',
  eat: '<circle cx="172" cy="92" r="3" fill="#c93a3f"/><circle cx="182" cy="86" r="2.5" fill="#f5c542"/><circle cx="166" cy="100" r="2.5" fill="#c93a3f"/>',
  lift: '<path d="M186 60l8-6M190 74h10M184 88l8 6" stroke="#f5c542" stroke-width="4" stroke-linecap="round"/>',
  wave: '<path d="M184 86q7 9 0 18" fill="none" stroke="#f5c542" stroke-width="3.5" stroke-linecap="round"/><path d="M193 80q11 15 0 30" fill="none" stroke="#f5c542" stroke-width="3.5" stroke-linecap="round"/>',
};
function dinoSvg(d = myDino(), { dodo = false, xmas = noel, cls = '', vb = '-7 -14 214 214', only = '', act = '' } = {}) {
  const [, B, D, L] = DINO_COL[d.c] || DINO_COL.vert, id = 'hd' + (++dinoN), ink = { neige: '#4f5a62', nuit: '#f4f1ea' }[d.c] || '#123524', glint = d.c === 'nuit' ? '#2b2f36' : '#fff';
  const h = xmas ? '' : d.h, k = xmas ? 'noel' : d.k;
  const arm = (x, w) => `<path d="M121 108C133 104 145 107 152 115" fill="none" stroke="${x}" stroke-width="${w}" stroke-linecap="round"/>`;
  const scarf = (a, b) => `<path d="M66 100C84 112 112 112 134 98" fill="none" stroke="${a}" stroke-width="15" stroke-linecap="round"/><path d="M66 100C84 112 112 112 134 98" fill="none" stroke="${b}" stroke-width="11" stroke-linecap="round"/><path d="M84 106l-6 30" stroke="${a}" stroke-width="13" stroke-linecap="round"/><path d="M84 106l-6 30" stroke="${b}" stroke-width="9" stroke-linecap="round"/><path d="M82 118l-1.5 7M79.5 129l-1 4M96 106v8M112 104v8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>`;
  let s = `<svg class="rex ${cls}${dodo ? ' dodo' : ''}${xmas ? ' xmas' : ''}" viewBox="${vb}" width="200" height="200" aria-hidden="true" focusable="false"><g class="dz">`;
  const add = (slot, x) => { if (!only || only === slot) s += x; }; // only : l'accessoire seul, pour les vignettes
  add('_', ``
    + `<g fill="${B}"><path d="M60 60l-12-4 8 18zM62 84l-14 0 12 14zM58 106l-14 4 14 10z" stroke="${D}" fill="${D}" stroke-width="5" stroke-linejoin="round"/><path d="M10 104c-3 34 16 56 44 60 18 14 60 14 78-4 16-18 14-48 2-72H84c-18 4-24 18-28 34-16 10-34 4-46-18z"/><rect x="64" y="146" width="30" height="42" rx="13"/><rect x="104" y="146" width="30" height="42" rx="13"/><path d="${HEAD}"/></g>`
    + `<path d="M130 126C144 126 156 123 166 119" fill="none" stroke="${D}" stroke-width="14" stroke-linecap="round"/><path d="M130 126C144 126 156 123 166 119" fill="none" stroke="${B}" stroke-width="10" stroke-linecap="round"/><ellipse cx="114" cy="134" rx="20" ry="27" fill="${L}"/>`);
  // Cou et ventre
  if (k === 'noel') add('_', scarf('#a8222b', '#d6303a'));
  if (k === 'echarpe') add('k', scarf('#2c5592', '#3d6fb6'));
  if (k === 'ceinture') add('k', `<clipPath id="${id}b"><path d="M10 104c-3 34 16 56 44 60 18 14 60 14 78-4 16-18 14-48 2-72H84c-18 4-24 18-28 34-16 10-34 4-46-18z"/></clipPath><g clip-path="url(#${id}b)"><path d="M54 144C76 156 112 158 146 146" fill="none" stroke="#8e2430" stroke-width="13"/><path d="M54 140C76 152 112 154 146 142" fill="none" stroke="#c0414d" stroke-width="2"/></g><ellipse cx="110" cy="154" rx="13" ry="10" fill="#f5c542" stroke="#c99a1c" stroke-width="3"/><circle cx="110" cy="154" r="4" fill="#e5484d"/>`);
  if (k === 'chaine') add('k', `<path d="M86 98c4 18 14 26 20 26s12-8 16-20" fill="none" stroke="#9c7310" stroke-width="7" stroke-linecap="round" stroke-dasharray=".1 7"/><path d="M106 124l-8 6 8 8 8-8z" fill="#f5c542" stroke="#c99a1c" stroke-width="2.5" stroke-linejoin="round"/>`);
  if (k === 'medaille') add('k', `<path d="M88 98l16 30 16-28" fill="none" stroke="#3d6fb6" stroke-width="7" stroke-linejoin="round"/><circle cx="104" cy="134" r="11" fill="#f5c542" stroke="#c99a1c" stroke-width="3"/><path d="M104 128v12" stroke="#c99a1c" stroke-width="2.5"/>`);
  if (k === 'noeud') add('k', `<path d="M100 104l-14-9v18zM100 104l14-9v18z" fill="#e5484d" stroke="#b8333a" stroke-width="2" stroke-linejoin="round"/><circle cx="100" cy="104" r="4.5" fill="#b8333a"/>`);
  // Bandeau (sous le visage, comme avant)
  if (h === 'bandeau') add('h', `<clipPath id="${id}"><path d="${HEAD}"/></clipPath><g clip-path="url(#${id})"><path d="M52 54C76 32 112 22 147 31" fill="none" stroke="#e5484d" stroke-width="15"/><path d="M52 54C76 32 112 22 147 31" fill="none" stroke="#fff" stroke-width="2.5" opacity=".9"/></g><path d="M66 44c-8-2-16 2-22 10M67 46c-6 4-10 12-10 20" fill="none" stroke="#e5484d" stroke-width="7" stroke-linecap="round"/><circle cx="66" cy="45" r="5.5" fill="#c93a3f"/>`);
  // Visage
  add('_', `<path d="M134 72c16 8 36 6 52-4" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/><path d="M148 77l5 9 6-8zM166 77l5 7 5-10z" fill="#fff"/><circle cx="176" cy="52" r="3" fill="${ink}"/><circle cx="112" cy="72" r="7" fill="#f59a8b" opacity=".75"/>`
    + (dodo ? `<path d="M108 52c5 7 15 7 20 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/><path class="zz" d="M150 6h12l-12 14h12M174 -8h9l-9 11h9" fill="none" stroke="#8a9691" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<g class="eye"><circle cx="118" cy="52" r="9" fill="${ink}"/><circle cx="121" cy="48.5" r="3" fill="${glint}"/></g>`));
  // Yeux
  if (d.y === 'soleil') add('y', `<path d="M86 52l18-3M134 48l7-1" stroke="#123524" stroke-width="4" stroke-linecap="round"/><rect x="102" y="41" width="33" height="21" rx="9" fill="#123524"/><path d="M108 46h8" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`);
  if (d.y === 'rondes') add('y', `<path d="M86 53l19-3M131 49l7-1" stroke="#5a3a1c" stroke-width="3.5" stroke-linecap="round"/><circle cx="118" cy="52" r="13" fill="#fff" fill-opacity=".25" stroke="#5a3a1c" stroke-width="3.5"/>`);
  if (d.y === 'coeur') add('y', `<path d="M86 53l18-3M132 49l7-1" stroke="#b8333a" stroke-width="4" stroke-linecap="round"/><path d="M118 67l-15-14a8.5 8.5 0 0 1 15-11 8.5 8.5 0 0 1 15 11z" fill="#e5484d" stroke="#b8333a" stroke-width="2.5" stroke-linejoin="round"/>`);
  // Tête
  if (xmas) add('_', `<path d="M54 52C70 22 104 10 140 24C128 4 100-8 72-4C50 0 30 12 16 32C26 34 40 40 54 52z" fill="#d6303a" stroke="#a8222b" stroke-width="2.5" stroke-linejoin="round"/><path d="M92 8C84 10 72 16 62 26" fill="none" stroke="#ef6a70" stroke-width="4" stroke-linecap="round" opacity=".8"/><path d="M52 54C76 32 112 22 148 30" fill="none" stroke="#c9d4cf" stroke-width="19" stroke-linecap="round"/><path d="M52 54C76 32 112 22 148 30" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/><circle cx="15" cy="33" r="10" fill="#fff" stroke="#c9d4cf" stroke-width="2"/>`);
  if (h === 'casquette') add('h', `<path d="M63 49C61 20 90 2 117 4c17 1 27 12 25 27z" fill="#e5484d"/><path d="M128 29c14-3 30-2 42 1l-1 6c-13-2-27-3-40-1z" fill="#b8333a"/><circle cx="104" cy="6" r="4" fill="#b8333a"/>`);
  if (h === 'envers') add('h', `<path d="M63 49C61 20 90 2 117 4c17 1 27 12 25 27z" fill="#3d6fb6"/><path d="M72 45c-14-6-29-4-40 4l4 7c10-6 22-8 34-6z" fill="#2c5592"/><circle cx="112" cy="6" r="4" fill="#2c5592"/>`);
  if (h === 'bonnet') add('h', `<path d="M63 49C60 16 90 0 117 2c18 1 28 14 25 29z" fill="#3d6fb6"/><path d="M64 50L143 32l-2-9L62 41z" fill="#f4f1ea"/><circle cx="100" cy="1" r="9" fill="#f4f1ea"/>`);
  if (h === 'couronne') add('h', `<g transform="translate(-4 4) rotate(7 114 28)"><path d="M86 28L90 2l14 14 10-18 10 18 14-14 2 26z" fill="#f5c542" stroke="#c99a1c" stroke-width="3" stroke-linejoin="round"/><circle cx="114" cy="20" r="3.5" fill="#e5484d"/></g>`);
  if (h === 'cowboy') add('h', `<path d="M64 47C61 14 90 0 112 0c20 0 33 13 33 33z" fill="#a0683a"/><path d="M110 4c-6 8-6 18-2 27" fill="none" stroke="#7d4f28" stroke-width="3" stroke-linecap="round"/><path d="M68 41Q108 26 143 29" fill="none" stroke="#5a3a1c" stroke-width="5"/><path d="M67 46Q110 30 158 33" fill="none" stroke="#6b4321" stroke-width="9" stroke-linecap="round"/><path d="M67 46Q110 30 158 33" fill="none" stroke="#8a5a2b" stroke-width="5.5" stroke-linecap="round"/>`);
  if (h === 'casque') add('h', `<path d="M84 50C84 16 136 8 146 36" fill="none" stroke="#2b2f36" stroke-width="8" stroke-linecap="round"/><ellipse cx="88" cy="58" rx="11" ry="15" fill="#e5484d" stroke="#2b2f36" stroke-width="4"/>`);
  if (h === 'aureole') add('h', `<ellipse class="halo" cx="110" cy="0" rx="28" ry="8" fill="none" stroke="#f5c542" stroke-width="5"/>`);
  // Objet dans les mains, puis bras et poings devant
  const bar = d.m === 'haltere' || d.m === 'or'; // l'haltère passe derrière le bras, le reste devant, sous les poings
  if (!only) s += '<g class="dh">'; // bras, objet et poings bougent ensemble (manger, soulever)
  if (bar) add('m', HAND[d.m]);
  add('_', arm(D, 15) + arm(B, 11));
  if (!bar) add('m', HAND[d.m] || '');
  add('_', ``
    + `<ellipse cx="154" cy="118" rx="7" ry="8" fill="${B}" stroke="${D}" stroke-width="2.5"/><path d="M156.5 111.5v3M159.5 113.5v3" stroke="${L}" stroke-width="2" stroke-linecap="round"/><ellipse cx="168" cy="118" rx="7" ry="8" fill="${B}" stroke="${D}" stroke-width="2.5"/><path d="M170.5 111.5v3M173.5 113.5v3" stroke="${L}" stroke-width="2" stroke-linecap="round"/><path d="M72 186v-5M81 186v-5M112 186v-5M121 186v-5" stroke="${L}" stroke-width="4" stroke-linecap="round"/>`);
  if (!only) s += '</g>';
  s += '</g>';
  if (act && DINO_FX[act]) s += `<g class="fx">${DINO_FX[act]}</g>`;
  if (xmas) add('_', `<g fill="#1d7a4a" stroke="#125234" stroke-width="2.2" stroke-linejoin="round"><path d="M176 148.4Q184.6 153.2 193.1 160.4H158.9Q167.4 153.2 176 148.4ZM176 160.4Q188.8 167.6 201.7 174.8H150.3Q163.2 167.6 176 160.4ZM176 172.4Q193.1 182 210.2 189.2H141.8Q158.9 182 176 172.4Z"/><path d="M16 165.6Q21.7 168.8 27.4 173.6H4.6Q10.3 168.8 16 165.6ZM16 173.6Q24.6 178.4 33.1 183.2H-1.1Q7.4 178.4 16 173.6ZM16 181.6Q27.4 188 38.8 192.8H-6.8Q4.6 188 16 181.6Z"/></g><rect x="170.9" y="189.2" width="10.2" height="10.8" rx="2" fill="#8a5a2b"/><rect x="12.6" y="192.8" width="6.8" height="7.2" rx="2" fill="#8a5a2b"/><g fill="#f2b93b"><circle cx="165.7" cy="171.8" r="3"/><circle cx="195.4" cy="188" r="3"/><circle cx="9.2" cy="181.2" r="2"/><circle cx="28.9" cy="192" r="2"/><path d="M176 142.4l2.1 4.2 4.5.3-3.6 2.7 1.2 4.5-4.2-2.4-4.2 2.4 1.2-4.5-3.6-2.7 4.5-.3zM16 161.6l1.4 2.8 3 .2-2.4 1.8.8 3-2.8-1.6-2.8 1.6.8-3-2.4-1.8 3-.2z"/></g><g fill="#d6303a"><circle cx="187.4" cy="179.6" r="3"/><circle cx="158.9" cy="185" r="3"/><circle cx="23.6" cy="186.4" r="2"/><circle cx="4.6" cy="190" r="2"/></g><circle cx="178.8" cy="162.8" r="3" fill="#fff"/><circle cx="17.9" cy="175.2" r="2" fill="#fff"/>`);
  return s + '</svg>';
}
/* Rex partout dans l'app : le dino de l'utilisateur, animé. */
const rex = (cls = '', dodo = false) => dinoSvg(myDino(), { cls, dodo });
/* Saut de joie (objectif atteint, nouveau look) : sur le dino visible à l'écran. */
function dinoHop(el = view.querySelector('.rex')) { if (!el) return; el.classList.remove('hop'); void el.getBoundingClientRect(); el.classList.add('hop'); }
/* Le dino entre en marchant en bas de l'écran, fait son geste (manger, soulever, sauter de joie,
   danser, coucou), puis repart. Jamais devant une saisie : il est sous le message et ne capte aucun toucher. */
/* Ce que Rex dit pendant ses réactions : une phrase au hasard, jamais deux fois la même d'affilée. */
const SAY = {
  wave: ['Salut ! Content de te revoir 🦖', 'Coucou ! On attaque ?', 'Te revoilà ! On fait quoi aujourd’hui ?'],
  joy: ['Pesée notée, bravo !', 'C’est noté ! La régularité paie.', 'Une pesée de plus dans la courbe 📈', 'Top, à demain sur la balance !'],
  eat: ['Miam, noté !', 'Bien vu, c’est dans le carnet.', 'Noté ! Bon appétit 😋', 'Et hop, repas noté !'],
  lift: ['Encore une de faite 💪', 'Séance notée, quelle machine !', 'Tes muscles te disent merci.', 'Quelle séance, bravo !'],
  dance: ['Objectif atteint, on danse !', 'Trop fort ! 🎉', 'Ça, c’est une belle journée !']
};
function pickSay(act) {
  const L = SAY[act]; if (!L) return '';
  let i = Math.floor(Math.random() * L.length);
  if (L.length > 1 && i === pickSay[act]) i = (i + 1) % L.length;
  pickSay[act] = i; return tx(L[i]);
}
/* Petite vibration dans l'appli iPhone / Android : légère pour un geste, « réussite » pour une fête. Rien sur le web. */
function buzz(kind = 'light') {
  if (!NATIF) return;
  (kind === 'success' ? nat('Haptics', 'notification', { type: 'SUCCESS' }) : nat('Haptics', 'impact', { style: 'LIGHT' })).catch(() => {});
}
function dinoReact(act, say) {
  const d = myDino(), m = { eat: 'pomme', lift: d.m === 'or' ? 'or' : 'haltere', wave: '' }[act] ?? d.m;
  let el = $('#dreact');
  if (!el) { el = document.createElement('div'); el.id = 'dreact'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  clearTimeout(dinoReact.t); clearTimeout(dinoReact.g);
  const words = say ?? pickSay(act);
  el.innerHTML = `<span class="dw">${dinoSvg({ ...d, m }, { cls: 'act', act })}</span>${words ? `<b class="dsay">${esc(words)}</b>` : ''}`;
  el.className = ''; void el.offsetWidth; el.className = 'in';
  const r = el.querySelector('.rex');
  dinoReact.g = setTimeout(() => { r.classList.add(act, 'go'); el.classList.add('talk'); if (act !== 'wave') buzz(); }, 650); // le geste, une fois arrivé
  dinoReact.t = setTimeout(() => { el.className = 'out'; dinoReact.t = setTimeout(() => { el.className = ''; el.innerHTML = ''; }, 900); }, words ? 4200 : 3600);
}

/* ---------- Les fêtes : trophée, record, objectif atteint ----------
   Une carte au centre, des confettis, Rex qui danse. Une à la fois : les suivantes attendent leur tour. */
const FETE_COLS = ['#2fa865', '#f5c542', '#e2689a', '#4f9cf0', '#ff8a3d'];
const feteQ = [];
function fete(o) { feteQ.push(o); if (feteQ.length === 1) feteShow(); }
function feteShow() {
  const o = feteQ[0]; if (!o) return;
  const el = document.createElement('div'); el.id = 'fete';
  const conf = Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37 + 7) % 100}%;background:${FETE_COLS[i % 5]};animation-delay:${(i % 9) * 0.07}s;--r:${(i * 53) % 360}deg"></i>`).join('');
  el.innerHTML = `<div class="fconf" aria-hidden="true">${conf}</div><div class="fcard" role="dialog" aria-modal="true" aria-labelledby="ftitle">
    <div class="ftop">${dinoSvg({ ...myDino(), m: '' }, { cls: 'act dance go fdino', act: 'dance' })}<span class="ficon" aria-hidden="true">${o.icon}</span></div>
    <h2 id="ftitle">${esc(o.title)}</h2>${o.text ? `<p>${esc(o.text)}</p>` : ''}
    <button class="btn" id="fok">${esc(o.btn || tx('Super !'))}</button>${o.alt ? `<button class="btn ghost" id="falt">${esc(o.alt)}</button>` : ''}</div>`;
  document.body.appendChild(el);
  const close = then => { el.classList.add('out'); setTimeout(() => { el.remove(); feteQ.shift(); then?.(); feteShow(); }, 250); };
  el.querySelector('#fok').onclick = () => close(o.onOk);
  if (o.alt) el.querySelector('#falt').onclick = () => close(o.onAlt);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('#fok').focus({ preventScroll: true });
  buzz('success');
}

/* Pastille d'un ami : son dino dans un rond, contour doré si VIP. */
const dinoAvatar = (d, vip) => `<span class="dav${vip ? ' vip' : ''}">${dinoSvg(dinoOf(d, vip), { xmas: false })}${vip ? `<i>${tx('VIP')}</i>` : ''}</span>`;

/* Profil → Mon dino : aperçu en direct, couleurs et accessoires. */
const CROWN = `<svg class="crown" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16 4 4l5 5 3-7 3 7 5-5 2 12z" fill="#f5c542" stroke="#b8860b" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.8" fill="#e5484d"/></svg>`;
function dinoView() {
  const d = myDino(), lock = (s, v) => !premium && !Calc.DINO_FREE[s].includes(v);
  const tile = (s, v, l, pic) => { const p = !Calc.DINO_FREE[s].includes(v); return `<button type="button" class="dtile${p && !premium ? ' locked' : ''}" data-ds="${s}" data-dv="${v}" aria-pressed="${d[s] === v}" aria-label="${tx(l)}${p ? `, ${tx('Premium')}` : ''}">${pic}<small>${tx(l)}</small>${p ? CROWN : ''}</button>`; };
  const group = (s, title) => `<h2>${tx(title)}</h2><div class="dtiles" role="group" aria-label="${tx(title)}">${Object.entries(DINO_ACC[s]).map(([v, l]) => tile(s, v, l, `<span class="dpic">${v ? dinoSvg({ ...d, [s]: v }, { xmas: false, vb: DINO_VB[s], only: s }) : NONE}</span>`)).join('')}</div>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:12px"><button id="db" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Mon dino')}</h1></div>
    <div class="dstage">${dinoSvg(d, { xmas: false, cls: 'big' })}</div>
    <p class="mut small" style="text-align:center;margin-top:8px">${tx('Tes amis le voient à côté de ton prénom dans le défi de pas.')}</p>
    <h2>${tx('Couleur')}</h2><div class="dtiles dcols" role="group" aria-label="${tx('Couleur')}">${Object.entries(DINO_COL).map(([v, [l, b, , e]]) => tile('c', v, l, `<i class="dsw" style="background:${b};box-shadow:inset 0 -6px 0 ${e}"></i>`)).join('')}</div>
    ${group('h', 'Sur la tête')}${group('y', 'Sur les yeux')}${group('k', 'Au cou')}${group('m', 'Dans les mains')}
    ${premium ? '' : `<p class="mut small dnote">${CROWN} ${tx('La couronne marque les couleurs et accessoires Premium.')}</p>`}`;
  $('#db').onclick = () => { pview = null; render(); };
  view.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => {
    const s = b.dataset.ds, v = b.dataset.dv;
    if (lock(s, v)) return ABO ? aboOpen() : toast(tx('Réservé à Premium'));
    state.dino = { ...myDino(), [s]: v }; save();
    pushStats().catch(() => {}); // tes amis voient le nouveau look
    dinoView(); dinoHop();
  });
}
