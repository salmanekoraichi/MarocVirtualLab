import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChemistryBench } from '../components/ChemistryBench';
import {
  BenchAction,
  BenchState,
  CAPACITY_ML,
  LIQUIDS,
  MISSIONS,
  MYSTERY_LIQUIDS,
  benchReducer,
  benchVolume,
  challengeQuery,
  completedMissions,
  createBench,
  currentDiscoveries,
  getObject,
  isBoiling,
  layerLook,
  parseChallenge,
  phaseDensity,
  pourRate,
  restingHeight,
  restingPlace,
  solveBench,
  towerSlabs,
} from '../data/liquidLab';
import { solveChemistrySandbox } from '../data/sandboxOpticsChemEngine';

const run = (state: BenchState, ...actions: BenchAction[]) => actions.reduce(benchReducer, state);
const pour = (id: (typeof LIQUIDS)[number]['id'], amount: number): BenchAction => ({ type: 'pour', id, amount });
const layers = (s: BenchState) => s.phases.map((p) => Object.keys(p.parts).sort().join('+'));
const ticks = (seconds: number): BenchAction[] =>
  Array.from({ length: Math.round(seconds / 0.2) }, () => ({ type: 'tick', seconds: 0.2 }));

describe('Liquid identity cards', () => {
  it('gives every liquid a hint and a safety note in French and Arabic', () => {
    expect(LIQUIDS).toHaveLength(14);
    for (const l of LIQUIDS) {
      for (const text of [l.name, l.hint, l.care]) {
        expect(text.fr.length, l.id).toBeGreaterThan(2);
        expect(text.ar, l.id).toMatch(/[\u0600-\u06FF]/);
      }
    }
  });

  it('pours thick liquids more slowly', () => {
    expect(pourRate('h2o')).toBeGreaterThan(pourRate('oil'));
    expect(pourRate('oil')).toBeGreaterThan(pourRate('glycerol'));
    expect(pourRate('glycerol')).toBeGreaterThan(pourRate('honey'));
  });
});

describe('Layers', () => {
  it('stacks by density whatever the pouring order', () => {
    const s = run(createBench('tower'), pour('oil', 40), pour('h2o', 40), pour('honey', 40));
    expect(layers(s)).toEqual(['honey', 'h2o', 'oil']);
  });

  it('mixes ethanol with water on contact, but not through a layer of oil', () => {
    expect(layers(run(createBench('tower'), pour('h2o', 40), pour('ethanol', 40)))).toEqual(['ethanol+h2o']);
    const five = run(
      createBench('tower'),
      pour('honey', 40),
      pour('glycerol', 40),
      pour('h2o', 40),
      pour('oil', 40),
      pour('ethanol', 40)
    );
    expect(layers(five)).toEqual(['honey', 'glycerol', 'h2o', 'oil', 'ethanol']);
    expect(completedMissions(five)).toEqual(expect.arrayContaining(['tower3', 'tower5']));
  });

  it('dissolves honey only when stirred, and never the oil', () => {
    const s = run(createBench('tower'), pour('honey', 30), pour('h2o', 60), pour('oil', 30), { type: 'stir' });
    expect(layers(s)).toEqual(['h2o+honey', 'oil']);
    expect(benchVolume(s)).toBeCloseTo(120, 6);
  });

  it('makes half-and-half alcohol slightly denser than oil, as in reality', () => {
    expect(phaseDensity({ parts: { h2o: 50, ethanol: 50 } })).toBeCloseTo(0.93, 2);
  });
});

describe('Objects in the tower', () => {
  const tower = run(createBench('tower'), pour('glycerol', 60), pour('h2o', 60), pour('oil', 60));

  it('sinks, floats or stops between two layers', () => {
    const slabs = towerSlabs(tower);
    expect(restingPlace(slabs, getObject('coin'))).toBe('bottom');
    expect(restingPlace(slabs, getObject('cork'))).toBe('surface');
    expect(restingPlace(slabs, getObject('egg'))).toBe('between');
    expect(completedMissions(run(tower, { type: 'drop', object: 'egg' }))).toContain('between');
    expect(completedMissions(run(tower, { type: 'drop', object: 'coin' }))).not.toContain('between');
  });

  it('obeys Archimedes: a cork in water is 24 % immersed', () => {
    const cork = getObject('cork');
    const y = restingHeight([{ density: 1, height: 1 }], cork.density, cork.size);
    expect((1 - y) / cork.size).toBeCloseTo(0.24, 3);
  });
});

describe('Chemistry follows the quantities', () => {
  it('needs leftover base to precipitate copper', () => {
    const acidic = solveChemistrySandbox({ cuso4: 20, hcl: 40, naoh: 20 });
    expect(acidic.reactions.some((r) => r.id === 'cu-oh')).toBe(false);
    expect(acidic.pH).toBeLessThan(2);
  });

  it('uses up the base while precipitating', () => {
    const mix = solveChemistrySandbox({ cuso4: 20, naoh: 20 });
    expect(mix.precipitateMmol[0]).toBeCloseTo(1, 6);
    expect(mix.pH).toBeLessThan(7);
    expect(solveChemistrySandbox({ cuso4: 10, naoh: 40 }).pH).toBeGreaterThan(12);
  });

  it('neutralizes the acid with chalk and counts the gas', () => {
    const mix = solveChemistrySandbox({ caco3: 5, hcl: 20 });
    expect(mix.pH).toBe(7);
    expect(mix.gasMl).toBeCloseTo(24, 6);
    expect(mix.chalkLeftG).toBeCloseTo(4.9, 6);
  });

  it('gives no pH without water', () => {
    expect(solveBench(run(createBench(), pour('oil', 30)))).toBeNull();
    expect(solveBench(run(createBench(), pour('ethanol', 30)))).toBeNull();
  });

  it('colours the solution by what is dissolved in it', () => {
    const blue = run(createBench(), pour('h2o', 20), pour('cuso4', 20));
    const clear = run(createBench(), pour('h2o', 40));
    expect(layerLook(blue.phases[0], 'mix', solveBench(blue)).tint).toBeGreaterThan(0.5);
    expect(layerLook(clear.phases[0], 'mix', solveBench(clear)).tint).toBeLessThan(0.1);
  });
});

describe('Heat and safe accidents', () => {
  it('boils water at 100 °C without going past it', () => {
    const s = run(createBench(), pour('h2o', 100), { type: 'heat', on: true }, ...ticks(40));
    expect(s.tempC).toBe(100);
    expect(isBoiling(s)).toBe(true);
    expect(completedMissions(s)).toContain('boil');
    expect(run(s, { type: 'heat', on: false }, ...ticks(20)).tempC).toBeLessThan(70);
  });

  it('spills above the capacity', () => {
    const s = run(createBench(), pour('h2o', CAPACITY_ML + 30));
    expect(benchVolume(s)).toBe(CAPACITY_ML);
    expect(s.accident).toBe('overflow');
    // Nothing else can be poured until it is dealt with
    expect(run(s, pour('oil', 10))).toBe(s);
    expect(run(s, { type: 'dismissAccident' }).accident).toBeNull();
  });

  it('foams over only when the beaker is too full', () => {
    const full = run(createBench(), pour('h2o', 170), pour('caco3', 5), pour('hcl', 30));
    expect(full.accident).toBe('foam');
    expect(benchVolume(run(full, { type: 'dismissAccident' }))).toBeCloseTo(160, 6);
    expect(run(createBench(), pour('caco3', 5), pour('hcl', 30)).accident).toBeNull();
  });

  it('foams over even when the acid arrives a little at a time', () => {
    let s = run(createBench(), pour('h2o', 185), pour('caco3', 10));
    for (let i = 0; i < 20 && !s.accident; i += 1) s = run(s, pour('hcl', 2), { type: 'tick', seconds: 0.1 });
    expect(s.accident).toBe('foam');
  });

  it('sets alcohol on fire over the flame, and breaks an empty hot beaker', () => {
    const fire = run(createBench(), pour('ethanol', 40), { type: 'heat', on: true });
    expect(fire.accident).toBe('fire');
    expect(run(fire, { type: 'dismissAccident' }).heating).toBe(false);

    const crack = run(createBench(), { type: 'heat', on: true }, ...ticks(5), pour('h2o', 20));
    expect(crack.accident).toBe('crack');
    expect(benchVolume(crack)).toBe(0);
  });
});

describe('Missions and notebook', () => {
  it('can complete every mission, each with a hint in both languages', () => {
    const heatedWater = run(createBench(), pour('h2o', 50), { type: 'heat', on: true }, ...ticks(20));
    const states = [
      run(createBench(), pour('cuso4', 10), pour('naoh', 10)),
      run(createBench(), pour('fecl3', 10), pour('naoh', 10)),
      run(createBench(), pour('agno3', 10), pour('nacl', 10)),
      run(createBench(), pour('caco3', 5), pour('ch3cooh', 10)),
      run(createBench(), pour('hcl', 10), pour('bbt', 2), pour('naoh', 10)),
      heatedWater,
      run(
        createBench('tower'),
        pour('honey', 30),
        pour('glycerol', 30),
        pour('h2o', 40),
        pour('oil', 30),
        pour('ethanol', 30),
        { type: 'drop', object: 'egg' }
      ),
      run(createBench('mystery', 'nacl'), { type: 'guess', id: 'nacl' }),
    ];
    const done = new Set(states.flatMap(completedMissions));
    expect([...done].sort()).toEqual(MISSIONS.map((m) => m.id).sort());
    for (const m of MISSIONS) expect(m.hint.ar).toMatch(/[\u0600-\u06FF]/);
  });

  it('does not reward ready-made examples, but still notes the discovery', () => {
    const s = run(createBench(), { type: 'example', mix: { cuso4: 20, naoh: 20 } });
    expect(completedMissions(s)).toEqual([]);
    expect(currentDiscoveries(s)).toContain('cu-oh');
  });

  it('refuses a wrong guess', () => {
    const s = run(createBench('mystery', 'nacl'), { type: 'guess', id: 'h2o' });
    expect(s.guess).toBe('wrong');
    expect(completedMissions(s)).toEqual([]);
  });

  it('lets every mystery liquid be told apart with the bench', () => {
    const clues = MYSTERY_LIQUIDS.map((id) => {
      const alone = run(createBench('mystery', id), pour(id, 20));
      const ph = solveBench(alone)?.pH.toFixed(1) ?? 'none';
      const reacts = (other: 'agno3' | 'nacl') =>
        solveBench(run(alone, pour(other, 10)))?.reactions.some((r) => r.id === 'ag-cl') ?? false;
      return [ph, phaseDensity(alone.phases[0]).toFixed(2), reacts('agno3'), reacts('nacl')].join('|');
    });
    expect(new Set(clues).size).toBe(MYSTERY_LIQUIDS.length);
  });
});

describe('Teacher challenge link', () => {
  it('survives the round trip without naming the mystery liquid', () => {
    for (const mysteryId of MYSTERY_LIQUIDS) {
      const query = challengeQuery({ missions: ['blue', 'detective'], mysteryId });
      expect(query).not.toContain(mysteryId);
      expect(parseChallenge(`?${query}`)).toEqual({ missions: ['blue', 'detective'], mysteryId });
    }
  });

  it('ignores anything unexpected', () => {
    expect(parseChallenge('')).toBeNull();
    expect(parseChallenge('?defi=nope.<script>')).toBeNull();
    expect(parseChallenge('?defi=blue&m=zzz')).toEqual({ missions: ['blue'], mysteryId: null });
    expect(parseChallenge(`?defi=${MISSIONS.map((m) => m.id).join('.')}`)?.missions).toHaveLength(4);
  });
});

describe('Bench on screen', () => {
  it('puts a hint button next to every liquid of the shelf, in both languages', () => {
    for (const lang of ['fr', 'ar'] as const) {
      const html = renderToStaticMarkup(createElement(ChemistryBench, { lang }));
      for (const l of LIQUIDS) {
        expect(html, l.id).toContain(`data-bottle="${l.id}"`);
        expect(html, l.id).toContain(`data-bottle-hint="${l.id}"`);
        expect(html).toContain(l.name[lang].replace(/'/g, '&#x27;'));
      }
    }
  });
});
