// Warenstapel auf den Stellplätzen eines Lagers, Modelle aus tools/blender/generate_lager.py.
import * as THREE from 'three';
import { STAPEL } from '../sim/bau.js';
import { form } from './asset.js';
import { plast } from './stoff.js';
import { eigene } from '../sim/lager.js';
import { verteile, verteileEigen } from './lagerplan.js';

const stand = new WeakMap(); let mat = null;
/** Verteilung eines Volkes, höchstens zweimal je Sekunde neu gerechnet */
function plan(sim, p) {
  let e = stand.get(p); if (!e) stand.set(p, (e = { t: -99, m: new Map() })); if (sim.tick >= e.t && sim.tick - e.t < 10) return e.m;
  const alt = new Map(); for (const [k, [g]] of e.m) alt.set(k, g); e.t = sim.tick; return (e.m = (eigene(sim) ? verteileEigen : verteile)(p, sim.buildings.filter((b) => b.owner === p.id && b.done && b.def.stapel), alt));
}
/** Stellt die Stapel eines Lagers in dessen Gruppe; ein leerer Platz bleibt leer */
export class Lagerbild {
  constructor(gruppe, b) { this.g = gruppe; this.b = b; this.netze = []; this.sig = []; mat ||= plast({ fuss: 0.02 }); }
  zeige(sim, nah) {
    const b = this.b, p = sim.players[b.owner]; if (!p) return; const m = b.done && plan(sim, p);
    b.def.stapel.platz.forEach(([x, z], i) => {
      const q = m && m.get(`${b.id}:${i}`), s = q ? `${STAPEL[q[0]]}${q[1]}_${nah ? 'a' : 'b'}` : ''; if (this.sig[i] === s) return; this.sig[i] = s; let n = this.netze[i];
      if (!s) { if (n) n.visible = false; return; }
      if (!n) { n = this.netze[i] = new THREE.Mesh(form('landschaft/stapel', s), mat); n.position.set(x, 0.13, z); n.rotation.y = i % 3 === 1 && b.def.stapel.platz.length > 4 ? Math.PI / 2 : 0; n.castShadow = n.receiveShadow = true; this.g.add(n); }
      n.geometry = form('landschaft/stapel', s); n.visible = true;
    });
  }
}
