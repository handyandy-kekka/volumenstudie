/* Karte (Leaflet) mit Landeskarte, Luftbild und amtlicher Vermessung; Suche nach Adresse oder Parzelle. */
const map = L.map('map', {zoomControl: true}).setView([47.2, 8.55], 9);
const wmts = (l, f, max) => L.tileLayer(`https://wmts.geo.admin.ch/1.0.0/${l}/default/current/3857/{z}/{x}/{y}.${f}`, {maxZoom: 21, maxNativeZoom: max, attribution: '© swisstopo, Kantone'});
const base = {'Landeskarte grau': wmts('ch.swisstopo.pixelkarte-grau', 'jpeg', 18), 'Luftbild': wmts('ch.swisstopo.swissimage', 'jpeg', 20)};
base['Landeskarte grau'].addTo(map);
const cad = wmts('ch.kantone.cadastralwebmap-farbe', 'png', 20).addTo(map);
L.control.layers(base, {'Amtliche Vermessung': cad}).addTo(map);
let parcelLayer = null, koerperLayer = null, addMode = false;
document.addEventListener('change', e => { if (e.target.id === 'addmode') addMode = e.target.checked; });
map.on('click', e => { const [E, N] = toLV(e.latlng.lat, e.latlng.lng); loadAt(E, N, (e.originalEvent && e.originalEvent.shiftKey) || addMode); });

function drawParcelOnMap(fit = true) {
  if (parcelLayer) map.removeLayer(parcelLayer);
  parcelLayer = L.polygon(S.parcel.lv.map(p => toWGS(p[0], p[1])), {color: ACC, weight: 3, fillOpacity: .15}).addTo(map);
  if (fit) map.fitBounds(parcelLayer.getBounds(), {maxZoom: 19, padding: [40, 40]});
}
function drawKoerperOnMap() {
  if (koerperLayer) map.removeLayer(koerperLayer);
  koerperLayer = L.layerGroup((APP.modell ? APP.modell.koerper : []).map(k => L.polygon(k.fp.map(p => toWGS(p[0], p[1])), {color: '#e0483b', weight: 2, fillOpacity: .35, interactive: false}))).addTo(map);
}

let qT;
$('#q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(search, 250); });
/* Treffer mit den Pfeiltasten wählen, Enter übernimmt, Escape schliesst */
$('#q').addEventListener('keydown', e => {
  const ul = $('#hits'), li = [...ul.children]; if (!li.length) return;
  let i = li.findIndex(x => x.classList.contains('on'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = e.key === 'ArrowDown' ? (i + 1) % li.length : (i <= 0 ? li.length - 1 : i - 1); li.forEach((x, n) => x.classList.toggle('on', n === i)); li[i].scrollIntoView({block: 'nearest'}); }
  else if (e.key === 'Enter') { e.preventDefault(); (li[i] || li[0]).click(); }
  else if (e.key === 'Escape') ul.innerHTML = '';
});
async function search() {
  const q = $('#q').value.trim(), ul = $('#hits');
  if (q.length < 3) { ul.innerHTML = ''; return; }
  try {
    const r = await getJSON(`${API}/api/SearchServer?searchText=${encodeURIComponent(q)}&type=locations&sr=2056&limit=8`);
    ul.innerHTML = (r.results || []).map((h, i) => `<li data-i="${i}">${esc(String(h.attrs.label).replace(/<[^>]+>/g, ''))}</li>`).join('');
    ul.onclick = ev => { const li = ev.target.closest('li'); if (!li) return; const a = r.results[+li.dataset.i].attrs; ul.innerHTML = ''; S.suchLabel = String(a.label).replace(/<[^>]+>/g, '').trim(); loadAt(a.y, a.x); };
  } catch (e) { status('Suche nicht erreichbar: ' + e.message, true); }
}
