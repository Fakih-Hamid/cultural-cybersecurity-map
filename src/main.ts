import * as d3 from 'd3';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import data from './data/studies.json';
import './style.css';

type Verif = 'abstract' | 'secondary' | 'fulltext' | 'grey';
type Study = {
  id: string; short: string; citation: string; doi?: string; url?: string; topic: string;
  method: string; n?: string; countries: string[]; verification: Verif; note?: string; findings: string[];
};
type Point = { c: string; pos?: number; range?: [number, number]; study: string; label: string };
type Dim = {
  id: string; theme: 'security' | 'privacy'; title: string; question: string; left: string; right: string;
  leftDesc: string; rightDesc: string; how: string; points: Point[];
};
type Ref = { id: string; short: string; citation: string; url?: string; role: string };

const studies = data.studies as Study[];
const countries = data.countries as Record<string, { name: string; iso2: string }>;
const dims = data.dimensions as Dim[];
const refs = data.framework as Ref[];
const insights = data.insights as { title: string; text: string; sources: string[] }[];
const studyById = new Map(studies.map(s => [s.id, s]));
const refById = new Map(refs.map(r => [r.id, r]));

const VERIF: Record<Verif, string> = { abstract: 'abstract', secondary: 'secondary', fulltext: 'full text', grey: 'grey' };
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const link = (s: { doi?: string; url?: string }) => s.doi ? `https://doi.org/${s.doi}` : s.url ?? '';
const badge = (v: Verif) => `<span class="badge ${v}">${VERIF[v]}</span>`;
const src = (id: string) => {
  const s = studyById.get(id);
  if (s) return `<a href="${link(s)}" target="_blank" rel="noopener">${esc(s.short)}</a>`;
  const r = refById.get(id)!;
  return r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${esc(r.short)}</a>` : esc(r.short);
};

// ---------- Geography ----------
const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const geo = feature(topo, topo.objects.countries);
const geoName = new Map(geo.features.map(f => [String(f.id), f.properties.name]));
const nameOf = (c: string) => countries[c]?.name ?? geoName.get(c) ?? c;

const byCountry = new Map<string, Study[]>();
for (const s of studies) for (const c of s.countries) byCountry.set(c, [...(byCountry.get(c) ?? []), s]);

// ---------- Lenses ----------
type Lens = { id: string; label: string; dim?: Dim };
const lenses: Lens[] = [{ id: 'studies', label: 'Where research exists' }, ...dims.map(d => ({ id: d.id, label: d.title, dim: d }))];
let lens: Lens = lenses[0];
let current: string | null = null;
let compare: string | null = null;

const ramp = d3.interpolateRgbBasis(['#1d6996', '#b7a3cc', '#d6127e']);
const countRamp = d3.scaleSequential(d3.interpolateRgb('#f2d3b8', '#a8551b')).domain([1, d3.max([...byCountry.values()], v => v.length)!]);
const valueOf = (d: Dim, c: string) => { const p = d.points.find(p => p.c === c); return p ? (p.pos ?? (p.range![0] + p.range![1]) / 2) : null; };

function fillOf(c: string): string {
  if (lens.id === 'studies') { const n = byCountry.get(c)?.length; return n ? countRamp(n) : LAND; }
  const v = valueOf(lens.dim!, c);
  return v == null ? LAND : ramp(v);
}
const LAND = '#fbfbf2';

const lensEl = document.getElementById('lenses')!;
function renderLenses() {
  const group = (t: string, list: Lens[]) => `<div class="lgroup"><span>${t}</span>${list.map(l =>
    `<button role="tab" aria-selected="${l.id === lens.id}" data-l="${l.id}">${esc(l.label)}</button>`).join('')}</div>`;
  lensEl.innerHTML = group('Overview', lenses.slice(0, 1))
    + group('Security habits', lenses.filter(l => l.dim?.theme === 'security'))
    + group('Privacy & surveillance', lenses.filter(l => l.dim?.theme === 'privacy'));
  lensEl.querySelectorAll<HTMLButtonElement>('button').forEach(b => b.onclick = () => {
    lens = lenses.find(l => l.id === b.dataset.l)!; renderLenses(); paint(); renderPanel();
  });
}

// ---------- Map ----------
const W = 960, H = 470;
const svg = d3.select('#map').attr('viewBox', `0 0 ${W} ${H}`);
const proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'Sphere' });
const path = d3.geoPath(proj);
svg.append('path').attr('class', 'sea').attr('d', path({ type: 'Sphere' })!);
svg.append('path').attr('class', 'grat').attr('d', path(d3.geoGraticule10())!);
const countriesSel = svg.append('g').selectAll<SVGPathElement, (typeof geo.features)[number]>('path')
  .data(geo.features).join('path').attr('class', 'country').attr('d', path as any);
// Pins for countries too small to click
const small = geo.features.filter(f => countries[String(f.id)] && path.area(f) < 60);
const pins = svg.append('g').selectAll<SVGCircleElement, (typeof small)[number]>('circle').data(small).join('circle')
  .attr('class', 'pin').attr('r', 5).attr('cx', f => path.centroid(f)[0]).attr('cy', f => path.centroid(f)[1]);

const tip = document.getElementById('tip')!;
function tipText(c: string) {
  if (lens.id === 'studies') { const n = byCountry.get(c)?.length ?? 0; return n ? `${n} stud${n > 1 ? 'ies' : 'y'}` : 'No study yet'; }
  const p = lens.dim!.points.find(p => p.c === c);
  return p ? esc(p.label) : 'No study yet on this theme';
}
function bind(sel: d3.Selection<any, any, any, any>) {
  sel.on('mousemove', (ev: MouseEvent, f: any) => {
    const c = String(f.id);
    tip.innerHTML = `<strong>${esc(nameOf(c))}</strong><br>${tipText(c)}`;
    tip.style.opacity = '1';
    tip.style.left = `${Math.min(ev.pageX + 14, window.innerWidth - tip.offsetWidth - 8)}px`;
    tip.style.top = `${ev.pageY + 14}px`;
  }).on('mouseleave', () => { tip.style.opacity = '0'; })
    .on('click', (_: MouseEvent, f: any) => {
      const c = String(f.id);
      if (!byCountry.has(c)) return;
      if (current && c !== current && pickingCompare) { compare = c; pickingCompare = false; }
      else { current = c; compare = compare === c ? null : compare; }
      paint(); renderPanel();
    });
}
bind(countriesSel); bind(pins);

function paint() {
  countriesSel.attr('fill', f => fillOf(String(f.id)))
    .classed('has', f => byCountry.has(String(f.id)))
    .classed('sel', f => String(f.id) === current)
    .classed('cmp', f => String(f.id) === compare);
  pins.attr('fill', f => fillOf(String(f.id)))
    .attr('display', f => fillOf(String(f.id)) === LAND ? 'none' : null)
    .classed('sel', f => String(f.id) === current || String(f.id) === compare);
  const leg = document.getElementById('legend')!;
  if (lens.id === 'studies') {
    leg.innerHTML = `<span>Fewer studies</span><b style="background:linear-gradient(90deg,${countRamp(1)},${countRamp(countRamp.domain()[1])})"></b><span>More studies</span>`;
  } else {
    const d = lens.dim!;
    leg.innerHTML = `<span>${esc(d.left)}</span><b style="background:linear-gradient(90deg,${ramp(0)},${ramp(.5)},${ramp(1)})"></b><span>${esc(d.right)}</span><i class="nod"></i><span>No study yet</span>`;
  }
}

// ---------- Panel ----------
let pickingCompare = false;
const panel = document.getElementById('panel')!;

function gauge(d: Dim, cs: string[]) {
  const marks = cs.map((c, i) => {
    const p = d.points.find(p => p.c === c);
    if (!p) return '';
    const v = p.pos ?? (p.range![0] + p.range![1]) / 2;
    const band = p.range ? `<i class="band" style="left:${p.range[0] * 100}%;width:${(p.range[1] - p.range[0]) * 100}%"></i>` : '';
    return `${band}<em class="m m${i}" style="left:${v * 100}%" title="${esc(nameOf(c))}: ${esc(p.label)}">${countries[c].iso2}</em>`;
  }).join('');
  return `<div class="gauge${d.id === lens.id ? ' on' : ''}">
    <div class="gh"><strong>${esc(d.title)}</strong></div>
    <div class="bar">${marks}</div>
    <div class="ends"><span>${esc(d.left)}</span><span>${esc(d.right)}</span></div>
  </div>`;
}

function renderPanel() {
  if (!current) {
    if (lens.id === 'studies') {
      panel.innerHTML = `<p class="kicker">Start here</p><h2>Pick a theme, then a country</h2>
        <p>The darker a country, the more cross-country studies cover it. ${studies.length} studies so far, across ${byCountry.size} countries.</p>
        <p class="hint">Tap any colored country.</p>`;
    } else {
      const d = lens.dim!;
      const ranked = d.points.filter(p => p.pos != null).sort((a, b) => b.pos! - a.pos!);
      const srcIds = [...new Set(d.points.map(p => p.study))];
      panel.innerHTML = `<p class="kicker">${d.theme === 'security' ? 'Security habits' : 'Privacy & surveillance'}</p>
        <h2>${esc(d.question)}</h2>
        <div class="poles"><div><b class="dot l"></b><strong>${esc(d.left)}</strong><p>${esc(d.leftDesc)}</p></div>
        <div><b class="dot r"></b><strong>${esc(d.right)}</strong><p>${esc(d.rightDesc)}</p></div></div>
        ${ranked.length ? `<ul class="rank">${ranked.slice(0, 8).map(p => `<li><span>${esc(nameOf(p.c))}</span><i style="background:${ramp(p.pos!)};width:${Math.max(6, p.pos! * 100)}%"></i></li>`).join('')}</ul>` : ''}
        <p class="how">${esc(d.how)}</p>
        <p class="srcs">Sources: ${srcIds.map(id => `${src(id)} ${badge(studyById.get(id)!.verification)}`).join(' · ')}</p>
        <p class="hint">Tap a colored country for its profile.</p>`;
    }
    return;
  }
  const cs = [current, ...(compare ? [compare] : [])];
  const dimsWith = dims.filter(d => cs.some(c => d.points.some(p => p.c === c)));
  const list = byCountry.get(current) ?? [];
  const options = [...byCountry.keys()].filter(c => c !== current).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  panel.innerHTML = `
    <div class="ph"><div><p class="kicker">${list.length} stud${list.length > 1 ? 'ies' : 'y'}</p>
      <h2><span class="flagdot m0"></span>${esc(nameOf(current))}${compare ? ` <small>vs</small> <span class="flagdot m1"></span>${esc(nameOf(compare))}` : ''}</h2></div>
      <button class="x" aria-label="Close">×</button></div>
    <label class="cmp">Compare with
      <select id="cmpSel"><option value="">—</option>${options.map(c => `<option value="${c}"${c === compare ? ' selected' : ''}>${esc(nameOf(c))}</option>`).join('')}</select>
    </label>
    ${dimsWith.length ? dimsWith.map(d => gauge(d, cs)).join('') : '<p class="hint">No scale covers this country yet; see the findings below.</p>'}
    <h3>Key findings</h3>
    ${list.map(s => `<div class="finding"><p>${esc(s.findings[0])}</p>
      <p class="srcs">${src(s.id)} ${badge(s.verification)}${s.countries.length > 1 ? ` · vs ${s.countries.filter(c => c !== current).map(c => esc(nameOf(c))).join(', ')}` : ''}</p></div>`).join('')}`;
  panel.querySelector<HTMLButtonElement>('.x')!.onclick = () => { current = null; compare = null; paint(); renderPanel(); };
  panel.querySelector<HTMLSelectElement>('#cmpSel')!.onchange = e => {
    compare = (e.target as HTMLSelectElement).value || null; paint(); renderPanel();
  };
  if (window.innerWidth < 900) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

renderLenses(); paint(); renderPanel();

// ---------- Below the map ----------
document.getElementById('insights')!.innerHTML = insights.map((ins, i) => `
  <article><span>${String(i + 1)}</span><h3>${esc(ins.title)}</h3><p>${esc(ins.text)}</p>
  <p class="srcs">${ins.sources.map(src).join(' · ')}</p></article>`).join('');
document.getElementById('refcount')!.textContent = String(studies.length + refs.length);
document.getElementById('refs')!.innerHTML = `
  <h3>Cross-country studies</h3>
  <ol>${[...studies].sort((a, b) => a.short.localeCompare(b.short)).map(s => `
    <li>${esc(s.citation)} ${link(s) ? `<a href="${link(s)}" target="_blank" rel="noopener">${s.doi ? 'doi:' + esc(s.doi) : 'link'}</a>` : ''} ${badge(s.verification)}
      <br><small>${esc(s.method)} · ${s.countries.map(c => esc(nameOf(c))).join(', ')}</small></li>`).join('')}</ol>
  <h3>Experts, reviews and frameworks</h3>
  <ol>${refs.map(f => `<li>${esc(f.citation)} ${f.url ? `<a href="${f.url}" target="_blank" rel="noopener">link</a>` : ''}<br><small>${esc(f.role)}</small></li>`).join('')}</ol>`;
