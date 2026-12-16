/* Projekte im Browser (IndexedDB), Export und Import als JSON-Datei. Ein Projekt gehört zu einer Parzellenauswahl
   (key) und trägt seine Versionen; siehe src/modell/modell.js. */
const Speicher = (() => {
  const DB = 'volumenstudie', STORE = 'projekte';
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore(STORE, {keyPath: 'id'}); s.createIndex('key', 'key'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('Speicher im Browser nicht verfügbar'));
  }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE); const q = fn(s); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Speichern abgebrochen')); }); };
  return {
    alle: () => tx('readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => (y.geaendert || '').localeCompare(x.geaendert || ''))),
    fuerKey: key => tx('readonly', s => s.index('key').getAll(key)).then(a => (a || []).sort((x, y) => (y.geaendert || '').localeCompare(x.geaendert || ''))),
    laden: id => tx('readonly', s => s.get(id)),
    speichern: prj => tx('readwrite', s => s.put(prj)),
    loeschen: id => tx('readwrite', s => s.delete(id)),
    exportieren(prj) {
      const blob = new Blob([JSON.stringify(VS_MODELL.projektExport(prj), null, 1)], {type: 'application/json'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = (prj.name || 'projekt').replace(/[^\wäöüÄÖÜ .,-]+/g, '').trim().replace(/\s+/g, '-') + '.volumenstudie.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    async importieren(file) { return VS_MODELL.projektPruefen(JSON.parse(await file.text())); },
    async versionLesen(file) { return VS_MODELL.versionPruefen(JSON.parse(await file.text())); }
  };
})();
