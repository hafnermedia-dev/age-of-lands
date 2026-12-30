// Schatztruhen: geschlossen auf der Karte; wird der Schatz geborgen, klappt der Deckel auf und goldenes Licht bricht heraus.
// Die Netze kommen aus tools/blender/generate_truhe.py, der Deckel hat seinen Ursprung auf dem Scharnier.
import * as THREE from 'three';
import { form } from './asset.js';
import { plast } from './stoff.js';

const ACHSE = [0, 0.35, -0.23], AUF = 1.95, GROSS = 1.08;
/** Sekunden: so lange klappt der Deckel, leuchtet der Schatz, verlischt er und versinkt die leere Truhe */
export const DAUER = { klappen: 1.1, leuchten: 11, verloeschen: 3, bleiben: 6, sinken: 4 };
const t2 = DAUER.klappen + DAUER.leuchten, t3 = t2 + DAUER.verloeschen, t4 = t3 + DAUER.bleiben, t5 = t4 + DAUER.sinken, kl = (x) => Math.min(1, Math.max(0, x)), weich = (x) => x * x * (3 - 2 * x);
/** Stand einer offenen Truhe nach t Sekunden: Winkel des Deckels, Helligkeit, Füllung, Versinken */
export function stand(t) {
  const k = kl(t / DAUER.klappen), zu = weich(Math.min(1, k * 1.12)), feder = t > DAUER.klappen * 0.85 && t < DAUER.klappen + 1 ? Math.sin((t - DAUER.klappen * 0.85) * 13) * Math.exp(-(t - DAUER.klappen * 0.85) * 5) * 0.09 : 0;
  return { winkel: -(AUF * zu + feder), licht: weich(kl((t - 0.15) / 0.9)) * (1 - weich(kl((t - t2) / DAUER.verloeschen))), voll: 1 - weich(kl((t - t2) / DAUER.verloeschen)), tief: kl((t - t4) / DAUER.sinken), weg: t >= t5 };
}

export class Truhen {
  constructor(gruppe, sim) {
    this.g = gruppe; this.s = sim; this.da = new Map(); this.offen = []; const f = (n) => form('landschaft/truhe', n); this.geo = { kasten: f('truhe_a'), deckel: f('deckel_a'), schatz: f('schatz_a'), schein: f('schein_a') };
    this.mat = plast({ fuss: 0.1 }); this.innen = plast({ fuss: 0 }); this.glanz = { value: 0 }; const alt = this.innen.onBeforeCompile; this.innen.onBeforeCompile = (s) => { alt(s); s.uniforms.uGlanz = this.glanz; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlanz;').replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(2.6, 1.9, .9) * uGlanz;\n#include <lights_fragment_begin>'); }; const key = this.innen.customProgramCacheKey; this.innen.customProgramCacheKey = () => key() + 'glanz';
    this.lampe = new THREE.PointLight(0xffc35a, 0, 9, 1.5); gruppe.add(this.lampe); // eine für alle: die jüngste offene Truhe bekommt sie
  }
  neu(t) {
    if (this.da.has(t.id)) return; const g = new THREE.Group(), s = this.s, k = new THREE.Mesh(this.geo.kasten, this.mat), d = new THREE.Mesh(this.geo.deckel, this.mat); d.position.set(...ACHSE); k.castShadow = d.castShadow = k.receiveShadow = d.receiveShadow = true;
    g.add(k, d); g.userData = { deckel: d }; g.position.set(t.x, s.h(t.x, t.z), t.z); g.rotation.y = t.id; g.scale.setScalar(GROSS); this.g.add(g); this.da.set(t.id, g);
  }
  weg(id) { this.da.get(id)?.removeFromParent(); this.da.delete(id); }
  /** Der Schatz ist geborgen: Deckel auf. sieht: ob der Spieler gerade hinschauen kann */
  oeffne(id, sieht) {
    const g = this.da.get(id); if (!g) return; if (!sieht) return this.weg(id); this.da.delete(id); const schatz = new THREE.Mesh(this.geo.schatz, this.innen); schatz.receiveShadow = true;
    const sm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }), schein = new THREE.Mesh(this.geo.schein, sm); schein.renderOrder = 5; g.add(schatz, schein); this.offen.push({ g, d: g.userData.deckel, schatz, schein, t: 0, id });
  }
  boden() { for (const g of [...this.da.values(), ...this.offen.map((o) => o.g)]) g.position.y = this.s.h(g.position.x, g.position.z); }
  update(dt, time, fx) {
    let hell = 0; for (let i = this.offen.length - 1; i >= 0; i--) {
      const o = this.offen[i], p = o.g.position; o.t += dt; const a = stand(o.t), flimmer = 0.9 + 0.1 * Math.sin(time * 7 + o.id) * Math.sin(time * 3.1), L = a.licht * flimmer;
      if (a.weg) { o.g.removeFromParent(); o.schein.material.dispose(); this.offen.splice(i, 1); continue; }
      o.d.rotation.x = a.winkel; p.y = this.s.h(p.x, p.z) - a.tief * 0.75; o.schatz.visible = a.voll > 0.02; o.schatz.position.y = -(1 - a.voll) * 0.2; o.schein.visible = L > 0.01; o.schein.material.color.setRGB(L * 0.42, L * 0.3, L * 0.13); o.schein.scale.set(1, 0.5 + 0.5 * a.licht, 1);
      if (L > hell) { hell = L; this.lampe.position.set(p.x, p.y + 0.95, p.z); }
      if (Math.random() < dt * 16 * a.licht) { const w = Math.random() * 6.28, r = Math.random() * 0.32; fx.add(p.x + Math.cos(w) * r, p.y + 0.5, p.z + Math.sin(w) * r, (Math.random() - 0.5) * 0.25, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.25, 1.1 + Math.random() * 0.8, 0.035, 0.012, 3.2, 2.1, 0.6, 1, -0.05); }
    }
    this.glanz.value = hell; this.lampe.intensity = hell * 9;
  }
}
