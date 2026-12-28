// Hintergrundarbeiter: berechnet die Instrumente, damit das Spiel dabei nicht stockt. Die Instrumente der kleinen Siedlung kommen zuerst.
import { BAND, pitches, sample, hall } from './voices.js';

onmessage = ({ data }) => {
  const [l, r] = hall(2.6, data.rate); postMessage({ hall: [l, r] }, [l.buffer, r.buffer]);
  for (const name in BAND) { const out = pitches(name).map((p) => ({ p, d: sample(name, p) })); postMessage({ name, out }, out.map((o) => o.d.buffer)); }
  close();
};
