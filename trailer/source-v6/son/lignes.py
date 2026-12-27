# voix : (prise, début, fin dans la prise, instant dans la vidéo, mots [(texte, instant dans la prise)])
B = 'b'
LIGNES = [
 ('vie',      B, 0.12, 1.62, 0.62, [('Toute', .16), ('ta', .48), ('vie…', .64)]),
 ('autres',   B, 1.94, 4.50, 3.95, [('tu', 2.0), ('as', 2.16), ('joué', 2.32), ('dans', 2.6), ('les', 2.76), ('villes', 2.88), ('des', 3.12), ('autres.', 3.28)]),
 ('auj',      B, 4.90, 6.12, 7.18, [("Aujourd'hui…", 4.96)]),
 ('cheztoi',  B, 6.32, 8.35, 8.28, [('tu', 6.37), ('joues', 6.48), ('chez', 7.04), ('toi.', 7.28)]),
 ('rue',      B, 8.74, 9.90, 14.06, [('Ta', 8.8), ('rue.', 9.04)]),
 ('marche',   B, 10.08, 11.34, 15.56, [('Ton', 10.13), ('marché.', 10.24)]),
 ('mer',      B, 11.52, 13.05, 17.06, [('Ta', 11.57), ('mer.', 11.68)]),
 ('ailleurs', B, 13.52, 15.74, 23.98, [('Ailleurs,', 13.58), ('on', 14.32), ('prend', 14.48), ('la', 14.72), ('ville.', 14.88)]),
 ('ici',      B, 15.92, 16.80, 26.62, [('Ici…', 15.97)]),
 ('releve',   B, 16.90, 18.80, 27.50, [('on', 16.94), ('la', 17.04), ('relève.', 17.2)]),
 ('tempetes', B, 19.24, 21.10, 36.30, [('Il', 19.28), ('y', 19.39), ('aura', 19.44), ('des', 19.68), ('tempêtes.', 19.92)]),
 ('seul',     B, 21.46, 23.90, 47.30, [('Mais', 21.5), ('tu', 21.56), ('ne', 21.68), ('seras', 21.88), ('jamais', 22.24), ('seul.', 22.64)]),
 ('chante',   B, 24.42, 25.36, 50.10, [('Chante.', 24.47)]),
 ('partage',  B, 25.56, 26.46, 53.10, [('Partage.', 25.62)]),
 ('leve',     B, 26.50, 27.96, 55.12, [('Relève-toi.', 26.56)]),
 ('lumiere',  B, 28.24, 29.46, 64.30, [('Sois', 28.3), ('la', 28.44), ('lumière…', 28.56)]),
 ('taville',  B, 29.46, 31.25, 66.05, [('de', 29.5), ('ta', 29.76), ('ville.', 30.0)]),
 ('zion',     B, 31.68, 32.92, 70.30, [('Zion', 31.74), ('City.', 32.08)]),
 ('dispo',    B, 33.10, 34.55, 71.95, [('Disponible', 33.15), ('maintenant.', 33.68)]),
 ('gratuit',  B, 34.58, 35.44, 73.40, [('Gratuit.', 34.62)]),
 ('tel',      B, 35.52, 36.92, 74.22, [('Sur', 35.57), ('ton', 35.68), ('téléphone.', 35.84)]),
 ('cent',     B, 37.08, 38.16, 77.35, [('Et', 37.12), ('de', 37.36), ('cent.', 37.6)]),
]
MOTS = {n: [(m, round(t + u - a, 3)) for m, u in w] for n, p, a, z, t, w in LIGNES}
FIN = {n: round(t + z - a, 3) for n, p, a, z, t, w in LIGNES}
if __name__ == '__main__':
    for n in MOTS: print(n, MOTS[n], FIN[n])
