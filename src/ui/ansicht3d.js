/* 3D-Ansicht: Terrain, Umgebung, Gabarit und Baukörper des Modells. */
let R3 = null;
function init3D() {
  if (R3) return;
  const el = $('#v3d');
  const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd3e0e8); scene.fog = new THREE.Fog(0xd3e0e8, 700, 1800);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 6000);
  const ctl = new THREE.OrbitControls(camera, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.49;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa39a, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(-120, 200, 90); scene.add(sun);
  const group = new THREE.Group(), kgroup = new THREE.Group(); scene.add(group, kgroup);
  R3 = {renderer, scene, camera, ctl, group, kgroup, el, fitted: null};
  const ro = new ResizeObserver(resize3D); ro.observe(el);
  (function loop() { requestAnimationFrame(loop); if (S.view === '3d' || S.view === 'plan') { ctl.update(); renderer.render(scene, camera); if (R3.onFrame) R3.onFrame(); } })();
  build3D();
}
function resize3D() { if (!R3) return; const w = R3.el.clientWidth, h = R3.el.clientHeight; if (!w || !h) return; R3.renderer.setSize(w, h, false); R3.camera.aspect = w / h; R3.camera.updateProjectionMatrix(); }
const MAT = {
  line: new THREE.LineBasicMaterial({color: 0x000000}),
  acc: new THREE.LineBasicMaterial({color: 0x00ce00}),
  blin: new THREE.LineBasicMaterial({color: 0xd4002a}),
  grid: new THREE.LineBasicMaterial({color: 0xdddddd}),
  vg: new THREE.MeshLambertMaterial({color: 0xe0483b}),
  bad: new THREE.MeshLambertMaterial({color: 0x6e0a0a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
  badWall: new THREE.MeshBasicMaterial({color: 0xd40000, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false}),
  badLine: new THREE.LineBasicMaterial({color: 0xd40000}),
  dg: new THREE.MeshLambertMaterial({color: 0xe0483b}),
  dg3: new THREE.MeshLambertMaterial({color: 0xe0483b, side: THREE.DoubleSide}),
  eg: new THREE.MeshLambertMaterial({color: 0x4f7fcf}),
  bline: new THREE.LineBasicMaterial({color: 0x8c1d14}),
  nline: new THREE.LineBasicMaterial({color: 0x9a9a9a}),
  tree: new THREE.MeshLambertMaterial({color: 0x5f8f45, flatShading: true}),
  trunk: new THREE.MeshLambertMaterial({color: 0x7a6a55}),
  ug: new THREE.MeshLambertMaterial({color: 0xbbbbbb, transparent: true, opacity: 0.45}),
  terr: new THREE.MeshLambertMaterial({color: 0xf3f3f3, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1}),
  nb: new THREE.MeshLambertMaterial({color: 0xd9dadc}),
  nb3: new THREE.MeshLambertMaterial({color: 0xd9dadc, side: THREE.DoubleSide}),
  own: new THREE.MeshLambertMaterial({color: 0xf5c6c6, transparent: true, opacity: 0.5}),
  old: new THREE.MeshLambertMaterial({color: 0x8f8f8f, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide}),
  oline: new THREE.LineBasicMaterial({color: 0x555555}),
  gab: new THREE.MeshBasicMaterial({color: 0x00ce00, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide}),
  gline: new THREE.LineBasicMaterial({color: 0x00a000, transparent: true, opacity: 0.8})
};
const Z0 = () => S.terrain ? S.terrain.zMin : 0;
const V3 = (x, y, z) => new THREE.Vector3(x, z - Z0(), -y);
function addEdges(mesh, mat) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), mat || MAT.line); e.position.copy(mesh.position); e.rotation.copy(mesh.rotation); e.scale.copy(mesh.scale); (R3.tgt || R3.group).add(e); }
function prism(ring, z0, z1, mat, edges = true) {
  const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, {depth: z1 - z0, bevelEnabled: false});
  const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI/2; m.position.y = z0 - Z0();
  (R3.tgt || R3.group).add(m); if (edges) addEdges(m, edges === true ? MAT.line : edges); return m;
}
function line3(pts, mat, lift = 0.08) { const g = new THREE.BufferGeometry().setFromPoints(pts.map(p => V3(p[0], p[1], Hc(p[0], p[1]) + lift))); R3.group.add(new THREE.Line(g, mat)); }
/* Bodenbedeckung als Textur */
const LCCOL = [[/Wald|bestockt/i, '#7fa865'], [/stehendes|fliessendes|Gewaesser|Wasserbecken/i, '#7fb3cc'], [/Schilf|Moor/i, '#b9cf9a'], [/Strasse|Trottoir|Verkehrsinsel|Flugplatz/i, '#f6f5f1'], [/Bahn/i, '#d4d2cc'],
  [/befestigt/i, '#e3e1dc'], [/Gartenanlage/i, '#e2e8b3'], [/Acker|Wiese|Weide|Reben|Intensivkultur|humusiert/i, '#dde5a8'], [/vegetationslos|Fels|Geroell|Sand/i, '#ddd8cc'], [/Gebaeude/i, '#cfcfcf']];
function lcColor(art) { const m = LCCOL.find(([re]) => re.test(art)); return m ? m[1] : '#ebe9e3'; }
function landTexture(C) {
  const W = (C.nx-1)*C.dx, Hh = (C.ny-1)*C.dy, N = 2048, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'); g.fillStyle = '#ebe9e3'; g.fillRect(0, 0, N, N);
  const X = x => (x - C.X0) / W * N, Y = y => (1 - (y - C.Y0) / Hh) * N;
  const order = a => /Wald|bestockt/i.test(a) ? 3 : /Gewaesser|stehendes|fliessendes/i.test(a) ? 2 : /Strasse|Trottoir|Bahn/i.test(a) ? 4 : 1;
  for (const f of S.lc.slice().sort((a, b) => order(a.art) - order(b.art))) {
    g.beginPath(); for (const r of f.rings) r.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])));
    g.fillStyle = lcColor(f.art); g.fill('evenodd');
  }
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8;
  return {tex, data: g.getImageData(0, 0, N, N).data, N, W, Hh};
}
function terrainMesh(C, T) {
  const pos = [], uv = [], idx = [], W = (C.nx-1)*C.dx, Hh = (C.ny-1)*C.dy;
  for (let j = 0; j < C.ny; j++) for (let i = 0; i < C.nx; i++) { const x = C.X0 + i*C.dx, y = C.Y0 + j*C.dy; pos.push(x, Hc(x, y) - Z0(), -y); uv.push(i/(C.nx-1), j/(C.ny-1)); }
  for (let j = 0; j < C.ny-1; j++) for (let i = 0; i < C.nx-1; i++) { const a = j*C.nx+i, b = a+1, c = a+C.nx, d = c+1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function addTrees(L, C) {
  const pts = [], rnd = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(12345), {data, N, W, Hh} = L;
  const pr = S.parcel.ring, [px0, py0, px1, py1] = bbox(pr);
  const px = (x, y) => { const i = Math.floor((x - C.X0) / W * N), j = Math.floor((1 - (y - C.Y0) / Hh) * N); if (i < 0 || j < 0 || i >= N || j >= N) return null; const o = (j*N + i)*4; return data[o] * 65536 + data[o+1] * 256 + data[o+2]; };
  const WALD = 0x7fa865, GARTEN = 0xe2e8b3;
  for (let y = C.Y0; y < C.Y0 + Hh; y += 6) for (let x = C.X0; x < C.X0 + W; x += 6) {
    const xx = x + (rnd() - .5) * 5, yy = y + (rnd() - .5) * 5, c = px(xx, yy);
    if (xx > px0 && xx < px1 && yy > py0 && yy < py1 && pip([xx, yy], pr)) continue;
    if (c === WALD || (c === GARTEN && rnd() < 0.10)) pts.push([xx, yy, c === WALD ? 1 : 0.8]);
  }
  if (!pts.length) return;
  const crown = new THREE.IcosahedronGeometry(1, 1), trunk = new THREE.CylinderGeometry(0.25, 0.35, 1, 5);
  const mc = new THREE.InstancedMesh(crown, MAT.tree, pts.length), mt = new THREE.InstancedMesh(trunk, MAT.trunk, pts.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  pts.forEach(([x, y, f], i) => {
    const z = Hc(x, y) - Z0(), s = (2.6 + rnd() * 1.8) * f, h = (5 + rnd() * 5) * f;
    M.compose(new THREE.Vector3(x, z + h, -y), q, new THREE.Vector3(s, s * 1.25, s)); mc.setMatrixAt(i, M);
    M.compose(new THREE.Vector3(x, z + h/2, -y), q, new THREE.Vector3(1, h, 1)); mt.setMatrixAt(i, M);
  });
  R3.group.add(mt, mc);
}
function addNeighbours(nurProj) {
  const geos = [], edges = [];
  for (const n of S.neigh) {
    if (n.ring.length < 3) continue;
    if (n.own || (nurProj && !n.proj) || !nbSichtbar(n)) continue;
    try {
      const z0 = Math.min(...n.ring.map(p => Hc(p[0], p[1])));
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(n.ring.map(p => new THREE.Vector2(p[0], p[1]))), {depth: n.h + (n.abTief ? 0.3 : Math.max(...n.ring.map(p => Hc(p[0], p[1]))) - z0), bevelEnabled: false});
      g.rotateX(-Math.PI/2); g.translate(0, z0 - Z0() - 0.3, 0);
      const e = new THREE.EdgesGeometry(g, 25);
      g.deleteAttribute('uv'); geos.push(g); edges.push(e);
    } catch {}
  }
  if (!geos.length) return;
  const U = THREE.BufferGeometryUtils, merge = U && (U.mergeBufferGeometries || U.mergeGeometries);
  if (merge) { R3.group.add(new THREE.Mesh(merge(geos), MAT.nb), new THREE.LineSegments(merge(edges), MAT.nline)); }
  else { geos.forEach(g => R3.group.add(new THREE.Mesh(g, MAT.nb))); edges.forEach(e => R3.group.add(new THREE.LineSegments(e, MAT.nline))); }
}
function addB3D() {
  const weg = ED.lay.proj !== false ? S.neigh.filter(n => n.abbruch && n.ring.length >= 3) : [];
  const key = S.parcel.nr + ':' + Z0() + ':' + S.b3d.pos.length + ':' + weg.length;
  if (!R3.b3d || R3.b3d.key !== key) {
    if (R3.b3d) { R3.b3d.mesh.geometry.dispose(); R3.b3d.edges.geometry.dispose(); }
    let s = S.b3d.pos; const z0 = Z0();
    if (weg.length) { // Abbruchbestand unter projektierten Gebäuden: Dreiecke über dessen Fussabdruck (1 m Zugabe) weglassen
      const bb = weg.map(n => { const q = bbox(n.ring); return [q[0] - 1, q[1] - 1, q[2] + 1, q[3] + 1]; }), nah = (m, r) => { for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(m[0] - a[0] - t * dx, m[1] - a[1] - t * dy) < 1) return true; } return false; };
      const out = [];
      for (let i = 0; i + 8 < s.length; i += 9) { const m = [(s[i] + s[i+3] + s[i+6]) / 3, (s[i+1] + s[i+4] + s[i+7]) / 3];
        if (!weg.some((n, j) => m[0] >= bb[j][0] && m[0] <= bb[j][2] && m[1] >= bb[j][1] && m[1] <= bb[j][3] && (pip(m, n.ring) || nah(m, n.ring)))) for (let k = 0; k < 9; k++) out.push(s[i + k]); }
      s = out;
    }
    const p = new Float32Array(s.length);
    for (let i = 0; i < s.length; i += 3) { p[i] = s[i]; p[i+1] = s[i+2] - z0; p[i+2] = -s[i+1]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, MAT.nb3), edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), MAT.nline);
    mesh.userData.keep = edges.userData.keep = true;
    R3.b3d = {key, mesh, edges};
  }
  R3.group.add(R3.b3d.mesh, R3.b3d.edges);
  if (P.bestand === 'ein' && S.b3d.own && S.b3d.own.length) {
    if (!R3.b3dOwn || R3.b3dOwn.key !== key) {
      const s = S.b3d.own, p = new Float32Array(s.length), z0 = Z0();
      for (let i = 0; i < s.length; i += 3) { p[i] = s[i]; p[i+1] = s[i+2] - z0; p[i+2] = -s[i+1]; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, MAT.old), edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), MAT.oline);
      mesh.userData.keep = edges.userData.keep = true; R3.b3dOwn = {key, mesh, edges};
    }
    R3.group.add(R3.b3dOwn.mesh, R3.b3dOwn.edges);
  } else if (P.bestand === 'ein') addOwnAV();
}
function addOwnAV() {
  for (const n of S.neigh) if (n.own && n.ring.length >= 3) { const z0 = Math.min(...n.ring.map(p => Hc(p[0], p[1]))); prism(n.ring, z0 - 0.3, z0 + n.h, MAT.old, MAT.oline); }
}
/* Gabarit: rechtliche Hülle als Glaskörper, folgt dem Terrain. Wände bis zur zulässigen Gebäude- bzw. Fassadenhöhe
   über dem gewachsenen Boden, darüber das 45°-Dachprofil bis zur Firsthöhe (ZH) bzw. Gesamthöhe (IVHB). */
function addGabarit(rings, lh) {
  const rr = P.regime === 'ZH' ? +P.firstH : Math.max(0, P.gesamtH - P.maxH), tan = Math.tan((+P.pitch || 45) * Math.PI / 180);
  const pos = [], zt = (p, h) => Hc(p[0], p[1]) + lh + h, push = (p, h) => { const v = V3(p[0], p[1], zt(p, h)); pos.push(v.x, v.y, v.z); }, pushA = (p, z) => { const v = V3(p[0], p[1], z); pos.push(v.x, v.y, v.z); };
  for (const ring0 of rings) {
    if (area(ring0) < 5) continue;
    const ring = samplePerim(sarea(ring0) < 0 ? ring0.slice().reverse() : ring0, 2);
    ring.forEach((a, i) => { const b = ring[(i+1) % ring.length], za = Hc(a[0], a[1]) - 0.3, zb = Hc(b[0], b[1]) - 0.3; pushA(a, za); pushA(b, zb); push(b, 0); pushA(a, za); push(b, 0); push(a, 0); });
    let o = ring, h0 = 0; const step = 0.5;
    const loft = (o, n, z0, z1) => {
      n = samplePerim(sarea(n) < 0 ? n.slice().reverse() : n, 2); let j0 = 0, dm = 1e18; n.forEach((p, j) => { const d = Math.hypot(p[0]-o[0][0], p[1]-o[0][1]); if (d < dm) { dm = d; j0 = j; } });
      n = n.slice(j0).concat(n.slice(0, j0)); let i = 0, j = 0; const No = o.length, Nn = n.length, d2 = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
      while (i < No || j < Nn) { const a = o[i % No], b2 = n[j % Nn], an = o[(i+1) % No], bn = n[(j+1) % Nn];
        if (j >= Nn || (i < No && d2(an, b2) <= d2(a, bn))) { push(a, z0); push(an, z0); push(b2, z1); i++; } else { push(a, z0); push(bn, z1); push(b2, z1); j++; } }
      return n;
    };
    for (let h = step; h <= rr + 1e-6 && rr > 0; h += step) { const q = inset(ring0, h / tan); if (!q || area(q) < 2) break; o = loft(o, q, h0, h); h0 = h; }
    // Deckel: Dreiecke des Innenrings, Höhe je Punkt über dem Terrain
    const tri = THREE.ShapeUtils.triangulateShape(o.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const [a, b, c] of tri) { push(o[a], h0); push(o[b], h0); push(o[c], h0); }
    const ln = (pts, h) => R3.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.concat([pts[0]]).map(p => V3(p[0], p[1], zt(p, h)))), MAT.gline));
    ln(ring, 0); ln(o, h0);
    for (const p of ring0) R3.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(p[0], p[1], Hc(p[0], p[1])), V3(p[0], p[1], zt(p, 0))]), MAT.gline));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  R3.group.add(new THREE.Mesh(geo, MAT.gab));
}
function loftRoof(outer, inner, z0, z1) {
  const o = sarea(outer) < 0 ? outer.slice().reverse() : outer;
  const pos = [], push = (p, z) => { const v = V3(p[0], p[1], z); pos.push(v.x, v.y, v.z); };
  if (!inner) { const c = centroid(o); o.forEach((p, i) => { push(p, z0); push(o[(i+1) % o.length], z0); push(c, z1); }); }
  else {
    let n = sarea(inner) < 0 ? inner.slice().reverse() : inner;
    let j0 = 0, dm = 1e18; n.forEach((p, j) => { const d = Math.hypot(p[0]-o[0][0], p[1]-o[0][1]); if (d < dm) { dm = d; j0 = j; } });
    n = n.slice(j0).concat(n.slice(0, j0));
    let i = 0, j = 0; const No = o.length, Nn = n.length, d2 = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
    while (i < No || j < Nn) {
      const a = o[i % No], b2 = n[j % Nn], an = o[(i+1) % No], bn = n[(j+1) % Nn];
      if (j >= Nn || (i < No && d2(an, b2) <= d2(a, bn))) { push(a, z0); push(an, z0); push(b2, z1); i++; }
      else { push(a, z0); push(bn, z1); push(b2, z1); j++; }
    }
    const sh = new THREE.ShapeGeometry(new THREE.Shape(n.map(p => new THREE.Vector2(p[0], p[1]))));
    sh.rotateX(-Math.PI/2); sh.translate(0, z1 - Z0(), 0); const cap = new THREE.Mesh(sh, MAT.dg); R3.group.add(cap); addEdges(cap, MAT.bline);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, MAT.dg3); R3.group.add(m); addEdges(m, MAT.bline);
}

/* Szene neu aufbauen: Umgebung, Parzelle, Baubereich, Gabarit und die Baukörper des Modells */
function build3D() {
  if (!R3) return;
  $('#empty').style.display = S.parcel && S.terrain ? 'none' : 'flex';
  const G = R3.group; while (G.children.length) { const c = G.children.pop(); if (c.geometry && !c.userData.keep) c.geometry.dispose(); }
  const T = S.terrain, BR = APP.br; if (!S.parcel || !T) return;
  if (S.ctx) {
    const L = R3.land && R3.land.key === S.parcel.nr + S.lc.length ? R3.land : (R3.land = {...landTexture(S.ctx), key: S.parcel.nr + S.lc.length});
    G.add(new THREE.Mesh(terrainMesh(S.ctx, T), new THREE.MeshLambertMaterial({map: L.tex, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1})));
    addTrees(L, S.ctx);
  } else G.add(new THREE.Mesh(terrainMesh({X0: T.X0, Y0: T.Y0, dx: T.dx, dy: T.dy, nx: T.nx, ny: T.ny}, T), MAT.terr));
  if (S.b3d) { addB3D(); addNeighbours(true); } else { addNeighbours(); if (P.bestand === 'ein') addOwnAV(); }
  const close = rr => samplePerim(rr, 1).concat([rr[0]]);
  line3(close(S.parcel.ring), MAT.line, 0.12);
  if (P.baulinie === 'ja') for (const l of S.bl || []) line3(samplePath(l.pts, 1), MAT.blin, 0.15);
  const wm = MAT.wald || (MAT.wald = new THREE.LineBasicMaterial({color: 0x2e7d32}));
  for (const l of S.wl || []) line3(samplePath(l.pts, 1), wm, 0.15);
  if (BR) {
    for (const q of BR.bb) line3(close(q), MAT.acc, 0.1);
    if (BR.waldCut.length && !(S.wl && S.wl.length)) for (const q of clipMany(BR.waldCut, offsetPolys([S.parcel.ring], 12), CL.ClipType.ctIntersection)) line3(close(q), wm, 0.15);
    if (P.gabarit === 'ja' && BR.bb.length) addGabarit(BR.bb, BR.limH);
  }
  build3DKoerper();
  const key = S.parcel.egrid + '|' + S.parcel.nr;
  if (R3.fitted !== key) {
    const [x0, y0, x1, y1] = bbox(S.parcel.ring), rad = Math.max(x1 - x0, y1 - y0, 40) * 2.2, c = V3(0, 0, H(0, 0));
    R3.ctl.target.copy(c); R3.camera.position.set(c.x + rad * 0.8, c.y + rad * 0.95, c.z + rad * 1.2); R3.fitted = key;
  }
}
/* Nur die Baukörper neu aufbauen (beim Zeichnen), Umgebung bleibt stehen */
function build3DKoerper() {
  if (!R3 || !S.parcel || !S.terrain) return;
  const G = R3.kgroup; while (G.children.length) { const c = G.children.pop(); if (c.geometry) c.geometry.dispose(); }
  R3.tgt = G; try { for (const k of APP.modell ? APP.modell.koerper : []) if (k.fp.length >= 3) drawKoerper(k); drawVerstoesse(); } finally { R3.tgt = null; }
}
/* Baukörper Geschoss für Geschoss: UG grau, EG blau bei Gewerbe, sonst rot; der gewählte Körper dunkler umrandet */
function drawKoerper(k) {
  const eg = egKote(k), {ox, oy} = S.parcel, loc = r => r.map(p => [p[0] - ox, p[1] - oy]);
  const st = VS_MODELL.stapel(k, eg), top = st.length - 1;
  // Geschosse, die eine Höhen- oder Geschossvorgabe verletzen, dunkelrot
  const zeig = ED.lay.verst !== false, bad = zeig ? (APP.chk || []).filter(x => x.stufe === 'verstoss' && x.id === k.id).map(x => x.regel) : [], br = APP.br, dach = +P.dachAufbau || 0, tMin = bad.includes('hoehe') ? terrainAmFussabdruck(k).min : 0; let nVG = 0;
  const zuHoch = (g, i) => g.art === 'ATT' ? bad.includes('gesamthoehe') || bad.includes('dachgeschosse') : g.art === 'VG' && (++nVG > +P.vg && bad.includes('vollgeschosse') || bad.includes('hoehe') && g.z1 + dach > tMin + br.limH + 0.005);
  const aus = zeig ? (APP.aus || {})[k.id] || [] : [], ccw = r => sarea(r) < 0 ? r.slice().reverse() : r;
  st.forEach((g, i) => {
    const ring = loc(g.ring); if (ring.length < 3) return;
    const z1 = g.z1 + (i === top && g.art !== 'UG' ? +P.dachAufbau || 0 : 0) - (g.art === 'UG' ? 0.02 : 0);
    // Teile ausserhalb des Baubereichs dunkelrot, je Geschoss nur dort, wo das Geschoss selbst hinausragt
    if (aus.length && g.art !== 'UG') for (const q of clipMany([ccw(ring)], aus.map(ccw), CL.ClipType.ctIntersection)) if (area(q) > 0.05) prism(q, g.z0, g.z1 + (i === top ? (+P.dachAufbau || 0) : 0) + 0.03, MAT.bad, false);
    const mat = zuHoch(g, i) ? MAT.bad : g.art === 'UG' ? MAT.ug : g.art === 'VG' && g.name === 'EG' && k.nutzungEG === 'gewerbe' ? MAT.eg : MAT.vg;
    prism(ring, g.z0, z1, mat, g.art === 'UG' ? MAT.nline : (APP.aktiv === k.id ? MAT.line : MAT.bline));
  });
}
/* Abstandsverstösse: rote Scheibe entlang der Messlinie vom Terrain bis über das Dach */
function drawVerstoesse() {
  if (ED.lay.verst === false) return;
  for (const x of APP.chk || []) { if (x.stufe !== 'verstoss' || !x.geo || x.geo.typ !== 'seg') continue;
    const {a, b} = x.geo; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) continue;
    const kz = APP.kpi && APP.kpi.je.find(j => j.id === x.id), zt = (kz ? kz.okDach : Math.max(Hc(a[0], a[1]), Hc(b[0], b[1])) + 9) + 1;
    const p = [V3(a[0], a[1], Hc(a[0], a[1]) + 0.1), V3(b[0], b[1], Hc(b[0], b[1]) + 0.1), V3(b[0], b[1], zt), V3(a[0], a[1], zt)];
    const g = new THREE.BufferGeometry().setFromPoints([p[0], p[1], p[2], p[0], p[2], p[3]]);
    R3.tgt.add(new THREE.Mesh(g, MAT.badWall), new THREE.Line(new THREE.BufferGeometry().setFromPoints([...p, p[0]]), MAT.badLine));
  }
}
$('#b-png').addEventListener('click', () => { if (!R3) return; R3.renderer.render(R3.scene, R3.camera); dl(R3.renderer.domElement.toDataURL('image/png'), dateiname('3d', 'png')); });
