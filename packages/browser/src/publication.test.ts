import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as member from './index';
import * as server from './server';

it('keeps both publish builder inventories equal to the customer exports', () => {
  const expected = JSON.parse(
    readFileSync(new URL('../scripts/public-exports.json', import.meta.url), 'utf8'),
  ) as Record<string, string[]>;
  const actual = { '.': Object.keys(member).sort(), './server': Object.keys(server).sort() };
  expect(actual).toEqual(
    Object.fromEntries(Object.entries(expected).map(([key, names]) => [key, [...names].sort()])),
  );
});
