// Fahnentuch in der Farbe der Seite, je Seite ein Material.
import * as THREE from 'three';
import { TEAM } from './shared.js';
import { plast } from './stoff.js';

const tuecher = {};
export const fahnenTuch = (o) => (tuecher[o] ||= plast({ build: true, fuss: 0, side: THREE.DoubleSide, own: { uBuild: { value: 99 }, uBurn: { value: 0 }, uTeam: { value: TEAM[o] || TEAM[8] } } }));
