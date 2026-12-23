// Tous les textes du jeu. Attention : ce fichier dévoile l'histoire.
'use strict';
const TXT = {
  // {marche}, {courir}, {agir} : remplacés par les touches choisies dans les réglages
  aide: {
    souris: 'Souris pour regarder, {marche} pour marcher, {courir} pour courir, {agir} pour agir.',
    glisser: 'Glissez la souris en maintenant le clic pour regarder. {marche} pour marcher, {agir} pour agir.',
    manette: 'Stick {regard} pour regarder, stick {pas} pour marcher, {courir} pour courir, {agir} pour agir.',
    doigt: 'Pouce gauche pour marcher, glissez à droite pour regarder.',
  },
  // ouverture : uniquement des faits établis
  faits: {
    // e : ce que l'image est vraiment ; t : le texte ; o : la phrase d'origine, mot pour mot ; s : d'où elle vient
    avant: ['Ce qui suit est réellement arrivé.', 'Les photos, les documents et les citations sont authentiques.'],
    photo: { e: 'Photo réelle', t: '« C’est aussi le lieu d’une disparition mystérieuse, celle des trois gardiens du phare en 1900 »', s: 'Wikipédia, page « Phare des îles Flannan ».\nPhoto : Chris Downer, 2012, CC BY-SA 2.0' },
    carte: { e: 'Document d’époque', t: 'Les îles Flannan, au large de l’Écosse.\nOn les surnomme les Sept Chasseurs.', s: 'Carte marine de l’Amirauté britannique, publiée en 1903' },
    nuit: { e: 'Reconstitution (image du jeu)', t: 'Nuit du 15 décembre. Un vapeur passe au large.\nLe phare est éteint.', s: 'D’après le rapport d’enquête du 8 janvier 1901' },
    couloir: { e: 'Reconstitution (image du jeu)', t: 'Le 26 décembre, la relève débarque.\nIl n’y a plus personne.', s: 'D’après la lettre de Joseph Moore, gardien de relève' },
    telegramme: { e: 'Citation réelle (image du jeu)', t: '« Un terrible accident est arrivé aux Flannan. Les trois gardiens […] ont disparu de l’île. »', o: 'A dreadful accident has happened at Flannans. The three Keepers […] have disappeared from the island.', s: 'Télégramme du capitaine du Hesperus, 26 décembre 1900' },
    journal: { e: 'Document d’époque', t: 'Trois jours plus tard, la nouvelle est imprimée\njusqu’en Nouvelle-Zélande : « Gardiens de phare noyés ».', s: 'Hawke’s Bay Herald, 29 décembre 1900, page 3' },
    horloge: { e: 'Citation réelle (image du jeu)', t: '« Les horloges étaient arrêtées »', o: 'The clocks were stopped', s: 'Télégramme du 26 décembre 1900' },
    manteau: { e: 'Citation réelle (image du jeu)', t: '« Donald McArthur a laissé son manteau derrière lui »', o: 'Donald McArthur has his wearing coat left behind him', s: 'Lettre de Joseph Moore, 28 décembre 1900' },
    vague: { e: 'Citation réelle (image du jeu)', t: '« Une vague d’une taille inattendue est montée sur l’île, et une grande masse d’eau […] les a emportés »', o: 'an unexpectedly large roller had come up on the Island, and a large body of water […] had swept them away', s: 'Rapport de Robert Muirhead, 8 janvier 1901.\nPour lui, « l’explication la plus probable », pas une certitude.' },
    disparus: { e: 'Photo réelle', t: 'Leurs corps n’ont jamais été retrouvés.', o: 'No bodies were ever found', s: 'Wikipédia en anglais, page « Flannan Isles Lighthouse ».\nPhoto : Chris Downer, 2012, CC BY-SA 2.0' },
  },
  avertissement: ['Ceci est un jeu d’horreur.\nL’histoire est réinventée, mais certains faits sont tirés du réel.', 'Toutes les preuves, avec leurs liens, restent dans le menu.'],
  debut: '26 décembre 1900. Les marins appellent ces îles les Sept Chasseurs.\nVous êtes Joseph Moore, gardien de relève.',
  obj: {
    monter: 'Monter jusqu’au phare', entrer: 'Entrer et appeler les gardiens', fouiller: 'Chercher ce qui s’est passé dans la maison',
    lanterne: 'Prendre la lanterne dans la réserve', allumettes: 'Trouver des allumettes à la cuisine', tour: 'Monter à la lampe du phare',
    cire: 'Fouiller le ciré de McArthur, dans le couloir', chapelle: 'Entrer dans la chapelle selon le rite (à gauche en sortant)', manivelle: 'Trouver la manivelle au débarcadère ouest (à droite en sortant)',
    remonter: 'Remonter. Ne pas se retourner.', retour: 'Rallumer la lampe du phare', poser: 'Poser la manivelle sur le mécanisme', tourner: 'Remonter le mécanisme', allumer: 'Allumer la lampe',
    compter: 'Sortir sur la galerie et compter les îles', vite: 'Remonter le mécanisme. Vite.', regarder: '', aube: 'Compter les îles depuis le mât',
  },
  docs: {
    registre: { titre: 'Registre du phare', main: true, corps: ['Décembre 1900', 'Les jours se suivent, de la même écriture appliquée : l’heure d’allumage, l’heure d’extinction, le vent, la pression.', 'La dernière page remplie est celle du 13 décembre.', 'Après, les lignes sont tracées, mais vides.'] },
    ardoise: { titre: 'Ardoise du bureau', corps: ['Notes à recopier au registre', '14 décembre : relevés du jour.', '15 décembre : lampe éteinte au matin. Baromètre, thermomètre. Vent relevé à 9 heures.', 'Lampe nettoyée et garnie. Réservoir plein. Stores baissés.', 'Rien après 9 heures.'] },
    trappe: { titre: 'Billet coincé dans le cadenas', main: true, corps: ['Que personne n’allume.', 'J’ai ôté la manivelle du mécanisme. Je la descends au débarcadère ouest, dans la caisse aux cordages. McArthur garde la clef de la trappe.', 'Nous éteignons ce soir. Il faut savoir si c’est l’île qu’elle cherche, ou la lampe.', 'James Ducat, le 15 décembre'] },
    lettre: { titre: 'Lettre pliée dans la poche', main: true, corps: ['À celui qui viendra,', 'La clef est chez le saint, dans la chapelle. Les anciens savaient comment y entrer : on ôte son chapeau, puis on fait le tour des murs dans le sens du soleil, comme les aiguilles d’une montre. Jamais dans l’autre sens.', 'Ils disaient aussi : si la mer dit ton nom, ne te retourne pas. Tant que tu ne l’as pas regardée, elle ne sait pas où tu es.', 'Les deux autres m’appellent depuis le quai. Ce sont bien leurs voix. J’y vais comme je suis.', 'D. McArthur'] },
    ducat: { titre: 'Page arrachée, dans la caisse', main: true, corps: ['14 décembre', 'Marshall a recompté ce soir. Elle n’est plus qu’à un quart de mille.', 'Il y a un an que la lampe brûle, et un an qu’elle approche. Chaque nuit, un peu. Le jour, il n’y a rien que la mer.', 'Elle ne vient pas vers l’île. Elle vient vers la lumière.'] },
    carnet: { titre: 'Carnet de Marshall', main: true, corps: ['Compté les îles ce matin avec Ducat. Six au large, plus la nôtre. Sept. Le compte est bon.', 'Recompté à la nuit, de la galerie.', 'Huit.', 'Ducat dit que je suis fatigué. Il a recompté après moi. Il n’a plus rien dit.'] },
  },
  dit: {
    quai: ['Personne sur le quai.', 'D’habitude, ils descendent nous aider.'], quai2: 'Aucune caisse vide à rembarquer non plus.', plateau: 'Pas de fumée. Pas de lumière.', mat: 'Le mât est nu. Ils n’ont pas hissé le drapeau.',
    panneau: '« Clapham Junction », comme la grande gare de Londres. Une plaisanterie des gardiens.', iles_jour: ['Un, deux, trois, quatre, cinq, six au large.', 'Et la nôtre. Sept. Le compte est bon.'], iles_nuit: ['Un, deux, trois, quatre, cinq, six…', 'Sept. Au large.', 'Non. J’ai dû mal compter.'],
    appel: ['Ducat ?', 'Marshall ? McArthur ?', 'Rien.'], horloge: 'Arrêtée. Personne ne l’a remontée.', cendres: 'Froides. Le fourneau est éteint depuis des jours.', lits: 'Trois lits défaits. Comme s’ils venaient de se lever.',
    cire: 'Le ciré de McArthur. Il est sorti sans manteau, en plein mois de décembre.', cire2: 'Il manque les deux autres.', casseroles: 'Tout est lavé et rangé. Ils sont partis après le repas.',
    sirene: ['Trois coups de sirène. Le Hesperus s’écarte.', 'La brume monte. Il ne reviendra pas avant l’aube.', 'Et sans la lampe du phare, il ne verra pas les rochers.'], noir: 'Il me faut de la lumière.', chaise: '… Il y a quelqu’un ?',
    couverts: 'Trois couverts. Il n’y avait rien sur cette table.', formes: 'Quelqu’un dort dans les lits.', forme2: 'De l’eau de mer. Rien d’autre.', lueur: 'Bien. À la lampe, maintenant.', verrou: 'Fermée au cadenas.',
    sans: ['Pas de manivelle, pas de lampe.', 'Pas de lampe, et le Hesperus se brise ici cette nuit.'], tour_ferme: 'D’abord la clef et la manivelle.', casquette: 'Je suis bête. … J’ôte ma casquette.', autel_vide: 'L’autel est vide.', mauvais: 'Pas dans ce sens.', rite: 'Il fait plus chaud, d’un coup.',
    clef: 'La clef de McArthur.', bloc: 'Ce bloc pèse plus d’une tonne. C’est la mer qui l’a posé là.', rails: 'La rambarde est tordue comme du fil.', prise: 'Ne te retourne pas.', manivelle: 'La manivelle. Ducat l’a bien descendue ici.', mer: 'La mer s’est tue.',
    vague: 'Remonte. Remonte !', recrache: 'La vague m’a jeté sur les marches.', sauf: 'Il n’y a plus personne derrière moi.', manteaux: ['Trois cirés.', 'Il n’y en avait qu’un.'], ouvre: 'La clef tourne.', posee: 'Elle s’emboîte.', prete: 'Le mécanisme est remonté.',
    allumee: ['Ça y est.', 'Le Hesperus nous voit.'], sept: 'Et la nôtre. Sept.', huit: ['Et la nôtre.', 'Huit.'], proche: 'Elle est plus près.', ralentit: 'La lampe ralentit !', dehors: 'Il faut remonter le mécanisme.',
    fini: ['Elle ne bouge plus.', 'Elle ne me regarde pas.', 'Elle regarde la lampe.', 'Le 15, ils ont éteint. Elle est venue voir pourquoi.'], aube: ['Le jour.', 'Le Hesperus est là.'], compte: ['Un. Deux. Trois.', 'Quatre. Cinq. Six.', 'Et la nôtre.', 'Sept.'],
  },
  fin: [
    'J’ai écrit que la mer les avait emportés.\nCe n’est pas un mensonge.',
    'Depuis, chaque soir, on allume la lampe.\nEt chaque soir, quelqu’un compte.',
    'Le 28 septembre 1971, le phare est devenu automatique.\nPlus personne ne vit sur l’île.',
    'Plus personne ne compte.',
  ],
};
