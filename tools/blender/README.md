# Monuments réels modélisés dans Blender (4.5 LTS)

Chaque monument est construit par un script Python (`bpy`) d'après des photos réelles (Wikimedia Commons) et les
plans OpenStreetMap / Wikidata, puis exporté en glTF (`assets/landmarks/`) avec les textures « cuites »
(couleur × occlusion ambiante) pour rester léger sur téléphone. `js/landmarks.js` les place aux coordonnées réelles.

| Monument | Script | Références |
|---|---|---|
| Monument de l'Indépendance (Lomé) | `monument.py` (+ `hole_m.json` : silhouette découpée relevée sur photo) | photos Commons « Monument de l'Indépendance, Lomé », Wikidata Q39048890 |
| Colombe de la Paix (Lomé, place de la Paix) | `colombe.py` | photos Commons « Peace dove statue in Lomé », position OSM (rond-point Place de la Paix) |
| Cathédrale du Sacré-Cœur (Lomé) | `cathedrale/tex.py` (façades peintes) + `cathedrale/cathedrale.py` | photos Commons « Sacred Heart Cathedral, Lomé », emprise OSM (40 × 15 m) |
| Palais des Congrès / Parlement (Lomé) | `palais/palais.py` (+ `pdc_geo.json` : emprise OSM en étoile) | photos Commons « Palais des congrès de Lomé », emprise OSM way 112412981 |
| Hôtel 2 Février (Lomé) | `hotel.py` (emprise du socle : `footprints.json`, OSM) | photos Commons « Hotel 2 Fevrier, Lomé », Wikidata Q1643159 |

Refaire : `GAME=1 blender -b --python monument.py` → `blender -b --python bake_export.py -- monument_jeu.blend sortie.glb "groupes"`
→ `npx @gltf-transform/cli quantize`. Contrôle visuel : `blender -b --python preview.py -- fichier.blend prefixe "vues" 32`.

La carte de Lomé a été agrandie vers le nord (bbox 6.107–6.153) en gardant le même centre, pour inclure la place de la Paix ;
seuls les bâtiments proches de l'axe menant au monument sont ajoutés (`extension` dans `tools/cities.json`).

## Végétation

`nature/plantes.py` modélise les plantes de la ville : cocotiers (chaque foliole est une vraie lame), bananiers, papayers,
buissons, maïs et herbes hautes, avec plusieurs niveaux de détail et l'ombre du ciel calculée par sommet.

```bash
cd tools/blender/nature && <python de Blender> plantes.py [dossier des images de contrôle]
```

Le script écrit `assets/veg/plantes.zv` (lu par `js/plantes.js`). La carte des sols (herbe, sable, terre battue, sentiers)
et le remplissage des terrains vagues sont calculés au chargement par `js/terrain.js`.
