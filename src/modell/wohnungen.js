/* Wohnungsmix und Wohnungsspiegel: reine Funktionen ohne Bildschirm, laufen auch in Node (tests/wohnungen.test.js).
   Mix    [{zi: 3.5, n: 2}, …]   Wohnungen je Geschoss nach Typ (Zimmerzahl)
   Liste  [4.5, 3.5, 3.5, 2.5]   dieselbe Angabe ausgeschrieben, grösste zuerst */
(function (root) {
  const TYPEN = [1.5, 2.5, 3.5, 4.5, 5.5];
  /* Richtwert der Wohnungsfläche innerhalb der Wohnungstrennwände, m² */
  const ZIEL = {1.5: 42, 2.5: 62, 3.5: 82, 4.5: 102, 5.5: 125};
  const ziel = zi => ZIEL[zi] || 82;
  const typNachFlaeche = A => A < 52 ? 1.5 : A < 72 ? 2.5 : A < 92 ? 3.5 : A < 113.5 ? 4.5 : 5.5;
  function mixListe(mix) {
    const out = [];
    for (const m of mix || []) { const zi = +m.zi, n = Math.max(0, Math.min(40, Math.round(+m.n || 0))); if (TYPEN.includes(zi)) for (let i = 0; i < n; i++) out.push(zi); }
    return out.sort((a, b) => b - a);
  }
  const mixAusListe = l => TYPEN.map(zi => ({zi, n: l.filter(x => x === zi).length})).filter(m => m.n);
  const mixText = l => mixAusListe(l).map(m => `${m.n} × ${m.zi.toFixed(1)}`).join(', ') || 'keine Wohnungen';
  /* Vorschlag, wenn noch kein Mix gesetzt ist: gleich grosse Wohnungen um die Zielgrösse */
  function autoListe(A, zielGr) {
    const n = Math.max(1, Math.round(A * 0.9 / (zielGr || 90)));
    return Array(n).fill(typNachFlaeche(A * 0.9 / n));
  }
  /* Wohnungen auf Treppenhäuser verteilen: reihum im Zickzack, damit jedes Haus gross und klein bekommt; höchstens 5 je Treppenhaus */
  function verteilen(liste, nSeg) {
    const g = [...Array(Math.max(1, nSeg))].map(() => []), l = liste.slice().sort((a, b) => b - a);
    l.forEach((zi, i) => { const r = Math.floor(i / g.length), j = i % g.length; g[r % 2 ? g.length - 1 - j : j].push(zi); });
    return g;
  }
  const kerneMin = n => Math.max(1, Math.ceil(n / 5));
  /* Anteil jedes Treppenhauses an der Gebäudelänge, nach der Summe der Richtflächen seiner Wohnungen */
  function anteile(gruppen) {
    const s = gruppen.map(g => g.reduce((a, zi) => a + ziel(zi), 0)), t = s.reduce((a, b) => a + b, 0);
    return s.map(x => t ? x / t : 1 / gruppen.length);
  }
  /* Typen den entstandenen Wohnungen zuordnen: grösste Fläche bekommt den grössten Typ. Liefert je Fläche den Typ (oder null) */
  function zuordnen(flaechen, liste) {
    const l = liste.slice().sort((a, b) => b - a), idx = flaechen.map((A, i) => i).sort((a, b) => flaechen[b] - flaechen[a]), out = flaechen.map(() => null);
    idx.forEach((i, r) => { out[i] = r < l.length ? l[r] : null; });
    return out;
  }
  /* Wie gut passen die Flächen zum Mix (0 … 1)? Verglichen werden die Verhältnisse, nicht die absoluten Grössen */
  function mixGuete(flaechen, typen) {
    const p = flaechen.map((A, i) => [A, typen[i]]).filter(x => x[1]); if (!p.length) return 0;
    const sA = p.reduce((a, x) => a + x[0], 0), sZ = p.reduce((a, x) => a + ziel(x[1]), 0), k = sA / sZ;
    const abw = p.reduce((a, x) => a + Math.abs(x[0] - ziel(x[1]) * k) / (ziel(x[1]) * k), 0) / p.length;
    return Math.max(0, 1 - abw * 2);
  }
  /* Hinweis zur Grösse einer Wohnung gegenüber dem Richtwert ihres Typs */
  function groesse(A, zi) { const z = ziel(zi); return A < z * 0.85 ? `knapp für ${zi.toFixed(1)} Zimmer (Richtwert ${z} m²)` : A > z * 1.35 ? `gross für ${zi.toFixed(1)} Zimmer (Richtwert ${z} m²)` : ''; }
  /* Wohnungsspiegel aus allen Wohnungen [{zi, A}] */
  function spiegel(whg) {
    const n = whg.length, A = whg.reduce((a, w) => a + w.A, 0);
    const typen = TYPEN.map(zi => { const l = whg.filter(w => w.zi === zi), s = l.reduce((a, w) => a + w.A, 0); return {zi, n: l.length, anteil: n ? l.length / n : 0, A: s, mittel: l.length ? s / l.length : 0, min: l.length ? Math.min(...l.map(w => w.A)) : 0, max: l.length ? Math.max(...l.map(w => w.A)) : 0}; }).filter(t => t.n);
    return {n, A, mittel: n ? A / n : 0, zimmer: whg.reduce((a, w) => a + w.zi, 0), typen};
  }
  const api = {TYPEN, ZIEL, ziel, typNachFlaeche, mixListe, mixAusListe, mixText, autoListe, verteilen, kerneMin, anteile, zuordnen, mixGuete, groesse, spiegel};
  root.VS_WOHNUNGEN = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
