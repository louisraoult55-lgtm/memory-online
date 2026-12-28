// Rappel quotidien des objectifs (lancé par .github/workflows/objectifs-rappel.yml).
// Envoie une notification avec le logo de l'appli, une fois par jour après 12h (heure de Paris).
const webpush = require('web-push');
const BASE = 'https://duo-sport-default-rtdb.europe-west1.firebasedatabase.app/duo/j8f0bmbjlprst01ws22lf6/obj/';
const PUB = 'BIHPqHhZ28COwfj2o6WDTjSF0zyOEUWWhVblPONC1fx32CyDqKts6eMY7Z05jjIKPUOWRTG0hapa2xyNXjQslKM';
const FORCE = process.env.FORCE === 'true';
const get = async p => (await fetch(BASE + p + '.json')).json();
const put = (p, v) => fetch(BASE + p + '.json', { method: 'PUT', body: JSON.stringify(v) });

const pad = n => String(n).padStart(2, '0');
const key = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());

(async () => {
  if (!process.env.VAPID_PRIVATE) { console.error('Secret VAPID_PRIVATE manquant'); process.exit(1); }
  webpush.setVapidDetails('mailto:louisraoult55@gmail.com', PUB, process.env.VAPID_PRIVATE);

  // Date et heure à Paris
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const o = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  const today = `${o.year}-${o.month}-${o.day}`;
  const push = (await get('louis_push')) || {};
  if (!FORCE && (+o.hour < 12 || push.last === today)) { console.log('Pas maintenant', today, o.hour, push.last); return; }

  const d = new Date(Date.UTC(+o.year, +o.month - 1, +o.day));
  const dow = d.getUTCDay();
  const sun = new Date(d); sun.setUTCDate(d.getUTCDate() - dow);
  const W = key(sun), prevW = key(new Date(sun.getTime() - 7 * 864e5));

  const S = (await get('louis')) || {};
  const weeks = S.weeks || {}, wk = weeks[W] || {}, skip = wk.skip || [];
  const L = (wk.items || []).map(x => ({ t: x.t, done: !!x.done }));
  for (const t of S.rec || []) if (!skip.includes(t) && !L.some(x => x.t === t)) L.push({ t, done: false });
  for (const x of (weeks[prevW] || {}).items || [])
    if (!x.done && !x.rec && !x.moved && !L.some(y => y.t === x.t)) L.push({ t: x.t, done: false });

  const left = L.filter(x => !x.done), days = 7 - dow;
  let title, body;
  if (!L.length) { title = 'Pas encore d’objectifs'; body = 'Tu n’as pas encore d’objectifs pour cette semaine. Prépare-les avec Claude.'; }
  else if (!left.length) { title = 'Tout est fait 🎉'; body = 'Bravo, tu as coché tous tes objectifs de la semaine !'; }
  else {
    title = `Il te reste ${left.length} objectif${left.length > 1 ? 's' : ''}`;
    body = (days === 1 ? 'Dernier jour, jusqu’à ce soir : ' : `${days} jours jusqu’à samedi soir : `) + left.map(x => x.t).join(' · ');
  }

  const subs = push.subs || {};
  let ok = 0;
  for (const [id, s] of Object.entries(subs)) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title, body }), { TTL: 6 * 3600 }); ok++; }
    catch (e) {
      console.error('Échec', id, e.statusCode);
      if (e.statusCode === 404 || e.statusCode === 410) await fetch(BASE + 'louis_push/subs/' + id + '.json', { method: 'DELETE' });
    }
  }
  console.log(`Envoyé à ${ok}/${Object.keys(subs).length} appareil(s) :`, title, '—', body);
  if (ok) await put('louis_push/last', today);
})();
