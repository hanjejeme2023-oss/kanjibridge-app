// D121: random study on two devices (sim.js), with fixed seeds. SIM_FROM and SIM_RUNS run other or more seeds.
import { expect, it } from 'vitest';
import { run, script } from './sim.js';
process.env.TZ = 'Asia/Tokyo';
const from = Number(process.env.SIM_FROM ?? 1), runs = Number(process.env.SIM_RUNS ?? 40);

it('two devices keep every review, agree, and never lose a card', async () => {
  for (let seed = from; seed < from + runs; seed++) {
    const { bad } = await run(script(seed, 60, { reveal: true }), { packAbove: seed % 2 ? 1000 : 3, strictDeck: true });
    expect(bad, `seed ${seed}`).toEqual([]);
  }
}, 100000);
