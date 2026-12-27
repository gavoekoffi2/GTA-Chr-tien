// Qualité de départ selon l'appareil : un téléphone modeste part en « basse », un téléphone récent en « moyenne », un ordinateur en « haute ».
// Si le jeu a dû s'alléger au maximum la dernière fois, il repart directement un cran plus bas. Le joueur peut toujours choisir dans les réglages.
const CLE = 'zion-rendu', ORDRE = ['low', 'medium', 'high'];
const carte = () => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return ''; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)), l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return n; } catch (e) { return ''; } };
// carte graphique, mémoire (Go), nombre de cœurs, écran tactile, appareil Apple → qualité
export function choix(gpu, mem, coeurs, tactile, apple) {
  if (/SwiftShader|llvmpipe|Basic Render/i.test(gpu)) return 'low';
  if (tactile) { if (apple) return 'medium'; return mem <= 3 || coeurs <= 4 || /PowerVR|Mali-(4|T|G3|G5[0-2])|Adreno\D*([2-5]\d\d|6[01]\d)\b/i.test(gpu) || (mem <= 4 && /Mali-G57/i.test(gpu)) ? 'low' : 'medium'; }
  return !apple && (mem <= 4 || /Intel.*\bU?HD\b|Mali|Adreno|PowerVR/i.test(gpu)) ? 'medium' : 'high';
}
let auto = null;
export function qualiteAuto() {
  if (auto) return auto; auto = choix(carte(), navigator.deviceMemory || 8, navigator.hardwareConcurrency || 8, matchMedia('(pointer: coarse)').matches, /iPhone|iPad|Macintosh/.test(navigator.userAgent));
  try { const v = localStorage.getItem(CLE), i = ORDRE.indexOf(v); if (i >= 0 && i < ORDRE.indexOf(auto)) auto = v; } catch (e) { /* stockage fermé */ } return auto;
}
// trop lent malgré tous les allègements : un cran de moins au prochain lancement
export const plusLeger = q => { const i = ORDRE.indexOf(q); try { if (i > 0) localStorage.setItem(CLE, ORDRE[i - 1]); } catch (e) { /* stockage fermé */ } };
