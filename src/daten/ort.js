/* Daten zur Parzelle: Parzellengeometrie, ÖREB, Terrain, Baulinien, amtliche Vermessung, swissBUILDINGS3D.
   Alles landet im Ortszustand S. Lokale Koordinaten in m, Ursprung (ox, oy) in LV95, x = Ost, y = Nord. */
const S = {zoneSel: '', bzoStand: 'geltend', bauweise: 'regel', sel: [], parcel: null, terrain: null, ctx: null, b3d: null, oereb: null, neigh: [], streets: [], edgeType: [], bl: [], wl: [], lc: [], view: 'map'};

/* Parzelle an einem Punkt suchen. add: zur Auswahl hinzufügen bzw. wieder entfernen. Gibt false zurück, wenn nichts geändert wurde. */
async function parzelleSuchen(E, N, add = false) {
  const id = await getJSON(identify(E, N, 'ch.kantone.cadastralwebmap-farbe', '&returnGeometry=true&geometryFormat=geojson'));
  const f = (id.results || []).find(r => r.geometry);
  if (!f) throw new Error('An dieser Stelle wurde keine Parzelle gefunden.');
  const g = f.geometry, polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  const outer = polys.map(p => openRing(p[0])).sort((a, b) => area(b) - area(a))[0];
  const pr = f.properties || f.attributes || {};
  const item = {lv: outer, nr: pr.number, egrid: pr.egris_egrid, kanton: pr.ak, pt: [E, N]};
  if (add && S.sel && S.sel.length) {
    const i = S.sel.findIndex(q => q.egrid === item.egrid && q.nr === item.nr);
    if (i >= 0) { if (S.sel.length === 1) return false; S.sel.splice(i, 1); } else S.sel.push(item);
  } else S.sel = [item];
  let lvU = outer;
  S.warnTeile = false;
  if (S.sel.length > 1) {
    // Nachbarparzellen berühren sich in den Daten nicht immer exakt: je 5 cm aufweiten, vereinigen und wieder einziehen
    const ref = S.sel[0].lv[0], EPS = 0.05, off = (paths, d) => { const co = new CL.ClipperOffset(2, 0.01*SC); co.AddPaths(paths, CL.JoinType.jtMiter, CL.EndType.etClosedPolygon); const o = new CL.Paths(); co.Execute(o, d*SC); return o; };
    const c = new CL.Clipper();
    S.sel.forEach(q => { const r = q.lv.map(p => [p[0]-ref[0], p[1]-ref[1]]); c.AddPaths(off([toCP(sarea(r) < 0 ? r.slice().reverse() : r)], EPS), CL.PolyType.ptSubject, true); });
    const o = new CL.Paths(); c.Execute(CL.ClipType.ctUnion, o, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
    const rs = off(o, -EPS).map(fromCP).filter(r => sarea(r) > 0).sort((a, b) => area(b) - area(a));
    S.warnTeile = rs.length > 1;
    lvU = rs[0].map(p => [p[0]+ref[0], p[1]+ref[1]]);
  }
  const [ox, oy] = centroid(lvU).map(v => Math.round(v));
  let ring = lvU.map(p => [p[0]-ox, p[1]-oy]); if (sarea(ring) < 0) ring.reverse();
  S.parcel = {ring, lv: lvU, ox, oy, nr: S.sel.map(q => q.nr).join(' + '), egrid: S.sel[0].egrid, egrids: S.sel.map(q => q.egrid), kanton: S.sel[0].kanton, area: area(ring), n: S.sel.length};
  S.oereb = null; S.terrain = null; S.ctx = null; S.b3d = null; S.bl = []; S.wl = []; S.wg = []; S.wal = []; S.gwr = []; S.lc = []; S.neigh = []; S.streets = []; S.adresse = null;
  return true;
}
/* Schlüssel einer Parzellenauswahl: gleiche Parzellen ergeben gleiche Projekte */
const parzellenKey = () => S.parcel ? [...S.parcel.egrids].filter(Boolean).sort().join('+') || S.parcel.nr : null;
/* Adresse auf der Parzelle aus dem Gebäude- und Wohnungsregister (für den Projektnamen) */
async function adresseSuchen() {
  const {lv} = S.parcel, [x0, y0, x1, y1] = bbox(lv), env = [x0, y0, x1, y1].join(',');
  try {
    const g = await getJSON(`${API}/all/MapServer/identify?geometry=${env}&geometryType=esriGeometryEnvelope&layers=all:ch.bfs.gebaeude_wohnungs_register&mapExtent=${env}&imageDisplay=200,200,96&tolerance=0&sr=2056&returnGeometry=true&geometryFormat=geojson&limit=50`);
    for (const x of g.results || []) {
      const a = x.attributes || x.properties || {}, c = x.geometry && x.geometry.coordinates;
      if (c && !pip([c[0], c[1]], lv)) continue;
      const str = a.strname_deinr || [Array.isArray(a.strname) ? a.strname[0] : a.strname, Array.isArray(a.deinr) ? a.deinr[0] : a.deinr].filter(Boolean).join(' ');
      const ort = a.dplzname || a.ggdename || '';
      if (str) return str + (ort ? ', ' + ort : '');
    }
  } catch {}
  return null;
}

async function loadOereb(E, N, egrid) {
  const st = await getJSON(identify(E, N, 'ch.swisstopo-vd.stand-oerebkataster', '&returnGeometry=false'));
  const a = (st.results || [])[0]?.attributes || {};
  const o = {gemeinde: a.gemeindename, bfs: a.bfs_nr, kanton: a.kanton, pdf: a.oereb_extract_pdf, web: a.url_oereb, zones: [], over: [], pending: [], other: [], docs: []};
  // harmonisierte Bauzone als Rückfall
  try { const bz = await getJSON(identify(E, N, 'ch.are.bauzonen', '&returnGeometry=false')); o.bzHarm = (bz.results || [])[0]?.attributes?.ch_bez_d; } catch {}
  if (!a.oereb_webservice || !egrid) { o.zone = null; return o; }
  let x = null;
  for (const u of [`${a.oereb_webservice}/extract/json?EGRID=${egrid}`, `${a.oereb_webservice}/extract/json/?EGRID=${egrid}`]) {
    try { x = await getJSON(u); break; } catch (e) { o.err = e.message; }
  }
  if (!x) { o.zone = null; return o; }
  o.err = null;
  const G = x.GetExtractByIdResponse || x, EX = G.Extract || G.extract || {};
  const R = EX.RealEstate || EX.realEstate || {};
  o.landArea = R.LandRegistryArea;
  const seen = new Set();
  for (const r of R.RestrictionOnLandownership || []) {
    const code = r.Theme?.Code || r.Theme?.code || '', sub = r.Theme?.SubCode || r.Theme?.subCode || r.SubTheme?.SubCode || '';
    const item = {txt: txt(r.LegendText || r.LocalisedText), theme: txt(r.Theme?.Text), area: Number(r.AreaShare) || 0, len: Number(r.LengthShare) || 0, sub, tc: String(r.TypeCode || '')};
    const num = /^\d{4,6}(_|$)/.test(item.tc);
    const grund = /Grundnutzung/i.test(sub) || (!sub && item.area > 0 && (num ? /^[1-4]/.test(item.tc) : (/^C?[1-4]\d{3,5}$/.test(item.tc) || /zone/i.test(item.txt))) && !/schutz|gefahr|hochwasser|ortsbild|lärm|laerm|überlager|ueberlager|plan/i.test(item.txt));
    if (/AenderungMitVorwirkung|AenderungOhneVorwirkung/.test(code)) o.pending.push(item);
    else if (/Nutzungsplanung$/.test(code) && grund) o.zones.push(item);
    else if (/Nutzungsplanung/.test(code)) o.over.push(item);
    else o.other.push(item);
    for (const d of r.LegalProvisions || []) {
      const t = txt(d.Title), u = txt(d.TextAtWeb) || txt(d.LocalisedText);
      if (u && !seen.has(u)) { seen.add(u); o.docs.push({t, u}); }
    }
  }
  o.zones.sort((a, b) => (b.area || 0) - (a.area || 0) || (zcode(b.txt) ? 1 : 0) - (zcode(a.txt) ? 1 : 0));
  o.zone = o.zones[0]?.txt || null;
  return o;
}
async function loadTerrain() { const pc0 = S.parcel; // eine inzwischen neu geladene Parzelle nicht mit alten Daten überschreiben
  const [x0, y0, x1, y1] = bbox(S.parcel.ring), m = 30;
  const X0 = x0 - m, Y0 = y0 - m, W = x1 - x0 + 2*m, Hh = y1 - y0 + 2*m;
  const step = Math.max(2, Math.max(W, Hh) / 34);
  const nx = Math.ceil(W / step) + 1, ny = Math.ceil(Hh / step) + 1, dx = W / (nx - 1), dy = Hh / (ny - 1);
  const {ox, oy} = S.parcel;
  const rows = await pool([...Array(ny).keys()], 6, async j => {
    const yy = oy + Y0 + j*dy;
    const geom = {type: 'LineString', coordinates: [[ox + X0, yy], [ox + X0 + W, yy]]};
    const r = await getJSON(`${API}/profile.json?geom=${encodeURIComponent(JSON.stringify(geom))}&nb_points=${nx}&sr=2056`);
    const z = r.map(p => p.alts.COMB ?? p.alts.DTM2 ?? p.alts.DTM25);
    if (z.length !== nx) { // auf Rasterpunkte interpolieren
      const d = r.map(p => p.dist), out = [];
      for (let i = 0; i < nx; i++) { const t = i*dx; let k = d.findIndex(v => v >= t); if (k <= 0) out.push(z[Math.max(0, k)]); else out.push(z[k-1] + (z[k]-z[k-1]) * (t - d[k-1]) / (d[k]-d[k-1] || 1)); }
      return out;
    }
    return z;
  });
  const z = rows.flat();
  if (S.parcel !== pc0) return;
  S.terrain = {X0, Y0, dx, dy, nx, ny, z, zMin: Math.min(...z), zMax: Math.max(...z)};
}
function H(x, y) {
  const T = S.terrain; if (!T) return 0;
  let fx = (x - T.X0) / T.dx, fy = (y - T.Y0) / T.dy;
  fx = Math.max(0, Math.min(T.nx - 1.001, fx)); fy = Math.max(0, Math.min(T.ny - 1.001, fy));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, Z = (a, b) => T.z[b*T.nx + a];
  return Z(i,j)*(1-u)*(1-v) + Z(i+1,j)*u*(1-v) + Z(i,j+1)*(1-u)*v + Z(i+1,j+1)*u*v;
}
const CTX_R = 220;
/* Umgebungsgebäude: projektierte nur wenn eingeblendet, dann ohne den Bestand, den sie ersetzen */
function nbSichtbar(n) { const an = typeof ED === 'undefined' || ED.lay.proj !== false; return n.proj ? an : !(an && n.abbruch); }
function ctxBox() { const [x0, y0, x1, y1] = bbox(S.parcel.ring); return [x0 - CTX_R, y0 - CTX_R, x1 + CTX_R, y1 + CTX_R]; }
/* Baulinien: Kanton ZH (Geodaten-WFS), sonst Nutzungsplanung geodienste.ch */
async function loadBaulinien() { const pc0 = S.parcel; // eine inzwischen neu geladene Parzelle nicht mit alten Daten überschreiben
  const {ox, oy, ring, kanton} = S.parcel, [x0, y0, x1, y1] = bbox(ring), m = 40;
  const b = [ox + x0 - m, oy + y0 - m, ox + x1 + m, oy + y1 + m].join(','), lines = [], wl = [];
  const take = (g, txt) => { const ls = g.type === 'MultiLineString' ? g.coordinates : g.type === 'LineString' ? [g.coordinates] : []; for (const l of ls) if (l.length > 1) lines.push({pts: l.map(p => [p[0] - ox, p[1] - oy]), txt}); };
  if (kanton === 'ZH') {
    try {
      const r = await getJSON(`https://maps.zh.ch/wfs/OGDZHWFS?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:ogd-0158_arv_basis_abstandslinie_baulinie_l&BBOX=${b},urn:ogc:def:crs:EPSG::2056&COUNT=400&OUTPUTFORMAT=geojson`, 25000);
      for (const f of r.features || []) { const p = f.properties || {}; if (f.geometry && /wald/i.test(p.typ_txt || '')) { const n0 = lines.length; take(f.geometry, p.typ_txt); wl.push(...lines.splice(n0)); } else if (f.geometry && /baulinie/i.test(p.typ_txt || 'Baulinie')) take(f.geometry, p.zweck_txt || p.typ_txt || 'Baulinie'); }
    } catch {}
  }
  if (!lines.length) {
    try {
      const r = await getJSON(`https://geodienste.ch/db/npl_nutzungsplanung_v1_2_0/deu?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:ueberlagernde_nutzungsplaninhalte_linienbezogene_festlegungen&BBOX=${b},urn:ogc:def:crs:EPSG::2056&COUNT=400&OUTPUTFORMAT=geojson`, 25000);
      for (const f of r.features || []) { const p = f.properties || {}, t = [p.hauptnutzung_bezeichnung, p.typ_kantonal_bezeichnung, p.typ_kommunal_bezeichnung].join(' '); if (f.geometry && /waldabstand/i.test(t) && !/aufgehoben/i.test(t)) { const n0 = lines.length; take(f.geometry, 'Waldabstandslinie'); wl.push(...lines.splice(n0)); } else if (f.geometry && /baulinie/i.test(t) && !/niveau|aufgehoben/i.test(t)) take(f.geometry, p.typ_kommunal_bezeichnung || p.typ_kantonal_bezeichnung || 'Baulinie'); }
    } catch {}
  }
  // nur Linien, die über die Parzelle laufen
  const ringO = (() => { const co = new CL.ClipperOffset(2, 0.1*SC); co.AddPath(toCP(ring), CL.JoinType.jtMiter, CL.EndType.etClosedPolygon); const o = new CL.Paths(); co.Execute(o, 0.5*SC); return o.map(fromCP).sort((a, b) => area(b) - area(a))[0] || ring; })();
  if (S.parcel !== pc0) return;
  S.bl = lines.filter(l => samplePath(l.pts, 0.5).some(p => pip(p, ringO)));
  S.wl = wl.filter(l => samplePath(l.pts, 0.5).some(p => pip(p, ringO)));
}
/* Statische Waldgrenzen, Waldabstandslinien und Gewässerraum der Umgebung (geodienste.ch, minimale Geodatenmodelle des Bundes) */
async function loadSchutz() { const pc0 = S.parcel; // eine inzwischen neu geladene Parzelle nicht mit alten Daten überschreiben
  const {ox, oy, ring} = S.parcel, [x0, y0, x1, y1] = bbox(ring), m = CTX_R, b = [ox + x0 - m, oy + y0 - m, ox + x1 + m, oy + y1 + m].join(',');
  const wfs = (dienst, typ) => getJSON(`https://geodienste.ch/db/${dienst}/deu?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:${typ}&BBOX=${b},urn:ogc:def:crs:EPSG::2056&COUNT=300&OUTPUTFORMAT=geojson`, 30000).then(r => r.features || []).catch(() => []);
  const loc = l => l.map(p => [p[0] - ox, p[1] - oy]), gilt = p => !/aufgehoben/i.test(p.rechtsstatus || '') && !p.publiziert_bis;
  const linien = fs => { const out = []; for (const f of fs) { const g = f.geometry, p = f.properties || {}; if (!g || !gilt(p)) continue; const ls = g.type === 'MultiLineString' ? g.coordinates : g.type === 'LineString' ? [g.coordinates] : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []; for (const l of ls) if (l.length > 1) out.push({pts: loc(l), txt: p.bezeichnung || '', neu: p.rechtsstatus && p.rechtsstatus !== 'inKraft'}); } return out; };
  const flaechen = fs => { const out = []; for (const f of fs) { const g = f.geometry, p = f.properties || {}; if (!g || !gilt(p)) continue; const ps = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : []; for (const q of ps) if (q[0] && q[0].length > 3) out.push({ring: loc(q[0]), txt: p.bezeichnung || '', neu: p.rechtsstatus && p.rechtsstatus !== 'inKraft'}); } return out; };
  const [wg, wal, gw] = await Promise.all([wfs('npl_waldgrenzen_v1_2_0', 'waldgrenzen'), wfs('npl_waldabstandslinien_v1_2_0', 'waldabstandslinien'), wfs('gewaesserraum_v1_1_0', 'gewaesserraum')]);
  if (S.parcel !== pc0) return;
  S.wg = linien(wg); S.wal = linien(wal); S.gwr = flaechen(gw);
}
async function loadAV() { const pc0 = S.parcel; // eine inzwischen neu geladene Parzelle nicht mit alten Daten überschreiben
  const {ox, oy, ring} = S.parcel, cb = ctxBox();
  const b = [ox+cb[0], oy+cb[1], ox+cb[2], oy+cb[3]];
  const r = await getJSON(`https://geodienste.ch/db/av_0/deu?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:LCSF&BBOX=${b.join(',')},urn:ogc:def:crs:EPSG::2056&OUTPUTFORMAT=geojson&COUNT=8000`, 45000);
  const loc = c => openRing(c).map(p => [p[0]-ox, p[1]-oy]);
  const bld = [], str = [], lc = [];
  // Projektierte Gebäude der amtlichen Vermessung (bewilligt oder im Bau, noch nicht eingemessen)
  const rp = await getJSON(`https://geodienste.ch/db/av_0/deu?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:LCSFPROJ&BBOX=${b.join(',')},urn:ogc:def:crs:EPSG::2056&OUTPUTFORMAT=geojson&COUNT=2000`, 30000).catch(() => ({features: []}));
  for (const f of rp.features || []) {
    const g = f.geometry; if (!g || (f.properties?.Art || '') !== 'Gebaeude') continue;
    for (const p of g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]) { const r0 = loc(p[0]); if (r0.length >= 3 && !pip(centroid(r0), ring)) bld.push({ring: r0, egid: f.properties.GWR_EGID, proj: true}); }
  }
  for (const f of r.features || []) {
    const g = f.geometry; if (!g) continue;
    const polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
    const art = f.properties?.Art || '';
    for (const p of polys) {
      const rings = p.map(loc);
      lc.push({art, rings});
      if (art === 'Gebaeude') bld.push({ring: rings[0], egid: f.properties.GWR_EGID});
      else if (/Strasse|Trottoir|Verkehrsinsel|Bahn/i.test(art)) str.push(rings[0]);
    }
  }
  // Geschosszahl aus GWR, in Kacheln abgefragt
  const st = {}, n = 3, tw = (b[2]-b[0])/n, th = (b[3]-b[1])/n, tiles = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) tiles.push([b[0]+i*tw, b[1]+j*th, b[0]+(i+1)*tw, b[1]+(j+1)*th]);
  await pool(tiles, 5, async t => { try {
    const g = await getJSON(`${API}/all/MapServer/identify?geometry=${t.join(',')}&geometryType=esriGeometryEnvelope&layers=all:ch.bfs.gebaeude_wohnungs_register&mapExtent=${t.join(',')}&imageDisplay=200,200,96&tolerance=0&sr=2056&returnGeometry=false&limit=200`);
    for (const x of g.results || []) { const a = x.attributes || {}; if (a.egid) st[String(a.egid)] = a.gastw; }
  } catch {} });
  // Bekannte Projekte aus den Regeldaten: Höhe = baurechtlich zulässige Gebäudehöhe ab dem tiefsten Terrainpunkt
  const projekte = Object.values((window.VS_RULES || {}).gemeinden || {}).flatMap(g => g.projekte || []);
  for (const b2 of bld) { b2.gastw = st[String(b2.egid)]; const c = centroid(b2.ring); b2.own = !b2.proj && pip(c, ring); b2.h = (b2.gastw ? b2.gastw*3 + 1.5 : Math.min(9, 4 + Math.sqrt(area(b2.ring)) / 3));
    if (b2.proj) { const pr = projekte.find(x => (x.egid || []).includes(String(b2.egid))); if (pr) { b2.h = pr.h; b2.abTief = true; b2.projekt = pr.name; } } }
  if (S.parcel !== pc0) return;
  // Bestand, der einem projektierten Gebäude weichen muss (Fussabdrücke überlagern sich)
  const pr = bld.filter(x => x.proj);
  for (const b2 of bld) if (!b2.proj && !b2.own) b2.abbruch = pr.some(q => pip(centroid(b2.ring), q.ring) || pip(centroid(q.ring), b2.ring) || b2.ring.some(p => pip(p, q.ring)) || q.ring.some(p => pip(p, b2.ring)));
  S.neigh = bld; S.streets = str; S.lc = lc;
}
async function loadContext() { const pc0 = S.parcel; // eine inzwischen neu geladene Parzelle nicht mit alten Daten überschreiben
  const cb = ctxBox(), W = cb[2]-cb[0], Hh = cb[3]-cb[1], step = Math.max(5, Math.max(W, Hh) / 72);
  const nx = Math.ceil(W/step) + 1, ny = Math.ceil(Hh/step) + 1, dx = W/(nx-1), dy = Hh/(ny-1), {ox, oy} = S.parcel;
  let done = 0;
  const rows = await pool([...Array(ny).keys()], 8, async j => {
    const yy = oy + cb[1] + j*dy, geom = {type: 'LineString', coordinates: [[ox + cb[0], yy], [ox + cb[2], yy]]};
    const r = await getJSON(`${API}/profile.json?geom=${encodeURIComponent(JSON.stringify(geom))}&nb_points=${nx}&sr=2056`);
    if (++done % 10 === 0) status(`Umgebung: Terrain ${Math.round(done/ny*100)} % …`);
    const z = r.map(p => p.alts.COMB ?? p.alts.DTM2 ?? p.alts.DTM25);
    if (z.length === nx) return z;
    const d = r.map(p => p.dist), out = [];
    for (let i = 0; i < nx; i++) { const t = i*dx; const k = d.findIndex(v => v >= t); out.push(k <= 0 ? z[Math.max(0, k)] : z[k-1] + (z[k]-z[k-1]) * (t-d[k-1]) / (d[k]-d[k-1] || 1)); }
    return out;
  });
  const z = rows.flat();
  if (S.parcel !== pc0) return;
  S.ctx = {X0: cb[0], Y0: cb[1], dx, dy, nx, ny, z, zMin: Math.min(...z)};
}
function Hc(x, y) {
  const T = S.terrain, C = S.ctx;
  if (T && x >= T.X0 + T.dx && y >= T.Y0 + T.dy && x <= T.X0 + (T.nx-2)*T.dx && y <= T.Y0 + (T.ny-2)*T.dy) return H(x, y);
  if (!C) return H(x, y);
  let fx = (x - C.X0) / C.dx, fy = (y - C.Y0) / C.dy;
  fx = Math.max(0, Math.min(C.nx - 1.001, fx)); fy = Math.max(0, Math.min(C.ny - 1.001, fy));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, Z = (a, b) => C.z[b*C.nx + a];
  return Z(i,j)*(1-u)*(1-v) + Z(i+1,j)*u*(1-v) + Z(i,j+1)*(1-u)*v + Z(i+1,j+1)*u*v;
}
/* swissBUILDINGS3D (3D Tiles von swisstopo) */
const B3D = 'https://3d.geo.admin.ch/ch.swisstopo.swissbuildings3d.3d/v1/';
let DRACO = null;
function ecefToWGS(X, Y, Z) {
  const a = 6378137, f = 1/298.257223563, b = a*(1-f), e2 = f*(2-f), ep2 = (a*a - b*b)/(b*b);
  const p = Math.hypot(X, Y), th = Math.atan2(Z*a, p*b), lon = Math.atan2(Y, X);
  const lat = Math.atan2(Z + ep2*b*Math.sin(th)**3, p - e2*a*Math.cos(th)**3);
  const Nn = a / Math.sqrt(1 - e2*Math.sin(lat)**2);
  return [lat*180/Math.PI, lon*180/Math.PI, p/Math.cos(lat) - Nn];
}
function parseB3dm(ab) {
  const dv = new DataView(ab), dec = new TextDecoder();
  const ftj = dv.getUint32(12, true), ftb = dv.getUint32(16, true), btj = dv.getUint32(20, true), btb = dv.getUint32(24, true);
  let o = 28; const ft = ftj ? JSON.parse(dec.decode(new Uint8Array(ab, o, ftj))) : {}; o += ftj + ftb;
  const bt = btj ? JSON.parse(dec.decode(new Uint8Array(ab, o, btj))) : {}; o += btj + btb;
  return {ft, bt, glb: ab.slice(o)};
}
async function loadB3D() {
  if (!THREE.GLTFLoader || !THREE.DRACOLoader) throw new Error('GLTF-Lader fehlt');
  if (!DRACO) { DRACO = new THREE.DRACOLoader(); DRACO.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/libs/draco/'); }
  const loader = new THREE.GLTFLoader(); loader.setDRACOLoader(DRACO);
  const cb = ctxBox(), {ox, oy, ring} = S.parcel, D = Math.PI/180;
  const c0 = toWGS(ox + cb[0], oy + cb[1]), c1 = toWGS(ox + cb[2], oy + cb[3]);
  const R = [c0[1]*D, c0[0]*D, c1[1]*D, c1[0]*D];
  const hit = r => r[0] <= R[2] && r[2] >= R[0] && r[1] <= R[3] && r[3] >= R[1];
  const files = [];
  async function walk(t, base) {
    const bv = t.boundingVolume || {}; if (bv.region && !hit(bv.region)) return;
    const u = t.content && (t.content.uri || t.content.url);
    if (u) { if (/\.json$/i.test(u)) { const j = await getJSON(base + u); await walk(j.root, base + u.replace(/[^\/]*$/, '')); } else if (/\.b3dm$/i.test(u)) files.push({u: base + u, v: (base.match(/sb\d+_\d+/) || [''])[0]}); }
    await Promise.all((t.children || []).map(c => walk(c, base)));
  }
  const top = await getJSON(B3D + 'tileset.json'); await walk(top.root, B3D);
  // Lokale Linearisierung WGS84 -> LV95 um die Parzelle
  const [la0, lo0] = toWGS(ox, oy), e = 1e-3, p0 = toLV(la0, lo0), pa = toLV(la0 + e, lo0), pb = toLV(la0, lo0 + e);
  const LV = (la, lo) => { const u = (la - la0)/e, v = (lo - lo0)/e; return [p0[0] + u*(pa[0]-p0[0]) + v*(pb[0]-p0[0]) - ox, p0[1] + u*(pa[1]-p0[1]) + v*(pb[1]-p0[1]) - oy]; };
  const tiles = [], seen = [];
  const rb0 = bbox(ring), rb = [rb0[0] - 0.5, rb0[1] - 0.5, rb0[2] + 0.5, rb0[3] + 0.5], ringIn = inset(ring, 0.3) || ring, rCP = toCP(ring);
  const ringOut = (() => { const co = new CL.ClipperOffset(2, 0.1*SC); co.AddPath(rCP, CL.JoinType.jtMiter, CL.EndType.etClosedPolygon); const o = new CL.Paths(); co.Execute(o, 0.4*SC); return o.map(fromCP).sort((a, b) => area(b) - area(a))[0] || ring; })();
  const push = (dst, ...pts) => { for (const p of pts) dst.push(p[0], p[1], p[2]); };
  function cutTri(T, keep, own) {
    const [a, b, c] = T;
    if (Math.max(a[0], b[0], c[0]) < rb[0] || Math.min(a[0], b[0], c[0]) > rb[2] || Math.max(a[1], b[1], c[1]) < rb[1] || Math.min(a[1], b[1], c[1]) > rb[3]) return push(keep, a, b, c);
    const det = (b[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(b[1]-a[1]);
    if (Math.abs(det) < 0.05) { // senkrechte Fläche (Wand): nach Lage der Mitte
      const m = [(a[0]+b[0]+c[0])/3, (a[1]+b[1]+c[1])/3];
      if (pip(m, ringIn)) return push(own, a, b, c);
      if (!pip(m, ringOut)) return push(keep, a, b, c);
      // Wand auf der Grenze: Fassade des Bestands (zeigt von der Parzelle weg) entfernen, Brandmauer des Nachbarn behalten
      const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
      let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz; const nl = Math.hypot(nx, ny); if (nl < 1e-9) return push(keep, a, b, c);
      nx /= nl; ny /= nl;
      const back = pip([m[0] - nx*0.6, m[1] - ny*0.6], ring), front = pip([m[0] + nx*0.6, m[1] + ny*0.6], ring);
      return push(back && !front ? own : keep, a, b, c);
    }
    const run = type => { const k = new CL.Clipper(); k.AddPath(toCP([a, b, c]), CL.PolyType.ptSubject, true); k.AddPath(rCP, CL.PolyType.ptClip, true); const o = new CL.Paths(); k.Execute(type, o, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero); return o.map(fromCP); };
    const ins = run(CL.ClipType.ctIntersection), aIn = ins.reduce((s2, r) => s2 + sarea(r), 0);
    if (aIn < 0.01) return push(keep, a, b, c);
    if (aIn > Math.abs(det)/2 - 0.01) return push(own, a, b, c);
    const z = p => { const u = ((p[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(p[1]-a[1])) / det, v = ((b[0]-a[0])*(p[1]-a[1]) - (p[0]-a[0])*(b[1]-a[1])) / det; return [p[0], p[1], a[2] + u*(b[2]-a[2]) + v*(c[2]-a[2])]; };
    const lift = (polys, dst) => {
      const outer = polys.filter(r => sarea(r) > 0), holes = polys.filter(r => sarea(r) < 0);
      for (const o of outer) {
        if (sarea(o) < 0.002) continue;
        const hs = holes.filter(h => pip(h[0], o)), V2 = r => r.map(p => new THREE.Vector2(p[0], p[1]));
        const tris = THREE.ShapeUtils.triangulateShape(V2(o), hs.map(V2)), all = o.concat(...hs);
        for (const t of tris) push(dst, ...t.map(i => z(all[i])));
      }
    };
    lift(ins, own); lift(run(CL.ClipType.ctDifference), keep);
  }
  let done = 0;
  await pool(files, 6, async f => {
    const r = await fetch(f.u); if (!r.ok) return;
    const {ft, bt, glb} = parseB3dm(await r.arrayBuffer());
    const gl = await new Promise((res, rej) => loader.parse(glb, '', res, rej));
    if (++done % 4 === 0) status(`Umgebung: Gebäudemodell ${Math.round(done/files.length*100)} % …`);
    const rtc = ft.RTC_CENTER || [0, 0, 0], n = ft.BATCH_LENGTH || 0;
    // Gebäude der Parzelle (werden durch den Neubau ersetzt) und ausserhalb des Ausschnitts weglassen
    const skip = new Uint8Array(n + 1);
    for (let i = 0; i < n; i++) {
      if (bt.Latitude && bt.Longitude) {
        const [x, y] = LV(bt.Latitude[i], bt.Longitude[i]);
        if (x < cb[0] || x > cb[2] || y < cb[1] || y > cb[3]) skip[i] = 1;
        else if (seen.some(s => s.v !== f.v && Math.abs(s.x - x) < 1.5 && Math.abs(s.y - y) < 1.5)) skip[i] = 1;
        else seen.push({x, y, v: f.v});
      }
    }
    const out = [], outOwn = [], bmax = new Float64Array(n + 1).fill(-1e9), V = new THREE.Vector3(), meshes = [];
    gl.scene.updateMatrixWorld(true);
    gl.scene.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry, P = g.attributes.position, Bi = g.attributes._batchid, I = g.index, nv = I ? I.count : P.count;
      const loc = new Float64Array(P.count * 3);
      for (let k = 0; k < P.count; k++) {
        V.fromBufferAttribute(P, k).applyMatrix4(m.matrixWorld);
        const [la, lo, h] = ecefToWGS(V.x + rtc[0], -V.z + rtc[1], V.y + rtc[2]);
        const [x, y] = LV(la, lo); loc[k*3] = x; loc[k*3+1] = y; loc[k*3+2] = h;
        const b = Bi ? Bi.getX(k) : n; if (loc[k*3+2] > bmax[b]) bmax[b] = loc[k*3+2];
      }
      meshes.push({loc, Bi, I, nv}); g.dispose();
    });
    // Alles, was auf der Parzelle steht, ist Bestand und wird exakt an der Parzellengrenze weggeschnitten
    for (const {loc, Bi, I, nv} of meshes) {
      for (let t = 0; t < nv; t += 3) {
        const a = I ? I.getX(t) : t, b = I ? I.getX(t+1) : t+1, c = I ? I.getX(t+2) : t+2;
        if (Bi && skip[Bi.getX(a)] === 1) continue;
        cutTri([a, b, c].map(k => [loc[k*3], loc[k*3+1], loc[k*3+2]]), out, outOwn);
      }
    }
    // Höhenkorrektur über DACH_MAX (LN02) aus der Batch-Tabelle
    const d = [];
    if (bt.DACH_MAX) for (let i = 0; i < n; i++) if (bmax[i] > -1e8 && isFinite(+bt.DACH_MAX[i])) d.push(+bt.DACH_MAX[i] - bmax[i]);
    tiles.push({pos: out, own: outOwn, d});
  });
  const dd = tiles.flatMap(t => t.d).sort((a, b) => a - b), corr = dd.length ? dd[dd.length >> 1] : 0;
  const all = tiles.flatMap(t => t.pos); if (!all.length) return null;
  const pos = new Float32Array(all); for (let i = 2; i < pos.length; i += 3) pos[i] += corr;
  const own = new Float32Array(tiles.flatMap(t => t.own)); for (let i = 2; i < own.length; i += 3) own[i] += corr;
  return {pos, own, tiles: files.length, corr};
}
function autoEdges() {
  const r = S.parcel.ring; const t = r.map(() => 'k');
  let best = -1, bestDot = 0.5;
  r.forEach((a, i) => {
    const b = r[(i+1) % r.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]); if (L < 0.5) return;
    const nx = (b[1]-a[1]) / L, ny = -(b[0]-a[0]) / L; // aussen (Ring im Gegenuhrzeigersinn)
        if ([1, 2.5].some(o => S.streets.some(s => pip([(a[0]+b[0])/2 + nx*o, (a[1]+b[1])/2 + ny*o], s)))) { t[i] = 's'; return; }
    if (L >= 6 && -ny > bestDot) { bestDot = -ny; best = i; }
  });
  if (best >= 0) t[best] = 'g';
  S.edgeType = t;
}

/* ---------- Berechnung ---------- */
