import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as sdk from './index';

it('keeps the publish builder root inventory equal to the customer exports', () => {
  const expected = JSON.parse(
    readFileSync(new URL('../scripts/public-exports.json', import.meta.url), 'utf8'),
  ) as string[];
  expect(Object.keys(sdk).sort()).toEqual([...expected].sort());
});
