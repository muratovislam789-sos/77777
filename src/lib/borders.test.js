import { describe, expect, it } from 'vitest';
import fixture from './fixtures/mini.json';
import { buildGraph, shortestPath, crossings, withinCrossings, doublyLandlocked, countryName, dailyIndex, scoreGame, timePenalty, timedScore, initialGame, gameReducer } from './borders.js';

const graph = buildGraph(fixture);

describe('graph construction and traversal', () => {
  it('builds sorted neighbors for every country', () => expect(graph.get('KAZ')).toEqual(['CHN', 'KGZ', 'RUS', 'TKM', 'UZB']));
  it('makes one-way source data symmetric', () => { const oneWay = buildGraph([{ cca3: 'AAA', borders: ['BBB'] }, { cca3: 'BBB', borders: [] }]); expect(oneWay.get('BBB')).toEqual(['AAA']); });
  it('drops border codes missing from dataset', () => expect(buildGraph([{ cca3: 'AAA', borders: ['BBB'] }]).get('AAA')).toEqual([]));
  it('stores empty arrays for countries without borders', () => expect(graph.get('GBR')).toEqual([]));
  it('finds the alphabetical shortest route', () => expect(shortestPath(graph, 'KAZ', 'FRA')).toEqual(['KAZ', 'RUS', 'POL', 'DEU', 'FRA']));
  it('returns a one-code route for the same country', () => expect(shortestPath(graph, 'KAZ', 'KAZ')).toEqual(['KAZ']));
  it('returns null for unknown or disconnected countries', () => { expect(shortestPath(graph, 'KAZ', 'XXX')).toBeNull(); expect(shortestPath(graph, 'KAZ', 'GBR')).toBeNull(); });
  it('counts borders on a shortest route', () => { expect(crossings(graph, 'KAZ', 'FRA')).toBe(4); expect(crossings(graph, 'KAZ', 'GBR')).toBeNull(); });
  it('returns countries within N crossings alphabetically', () => { expect(withinCrossings(graph, 'KAZ', 1)).toEqual(['CHN', 'KGZ', 'RUS', 'TKM', 'UZB']); const sample = buildGraph([{ cca3: 'AAA', borders: ['CCC', 'BBB'] }, { cca3: 'BBB', borders: ['ZZZ'] }, { cca3: 'CCC', borders: ['DDD'] }, { cca3: 'DDD', borders: [] }, { cca3: 'ZZZ', borders: [] }]); expect(withinCrossings(sample, 'AAA', 2)).toEqual(['BBB', 'CCC', 'DDD', 'ZZZ']); });
  it('returns no countries for k below one or unknown starts', () => { expect(withinCrossings(graph, 'KAZ', 0)).toEqual([]); expect(withinCrossings(graph, 'XXX', 2)).toEqual([]); });
  it('finds doubly-landlocked countries with at least one neighbor', () => expect(doublyLandlocked(fixture)).toEqual(['LIE', 'UZB']));
  it('chooses Russian, English and code name fallbacks in order', () => { expect(countryName(fixture[0])).toBe('Казахстан'); expect(countryName({ name: { common: 'Test' } })).toBe('Test'); expect(countryName({ cca3: 'TST' })).toBe('TST'); });
});

describe('daily task, scoring and timer', () => {
  it('sums date character codes modulo n', () => expect(dailyIndex('2026-12-02', 7)).toBe(6));
  it('returns -1 for an invalid list size', () => { expect(dailyIndex('2026-12-02', 0)).toBe(-1); expect(dailyIndex('2026-12-02', -2)).toBe(-1); });
  it('scores wins, penalizes hints and extra moves, and floors at 100', () => { expect(scoreGame({ finished: false, steps: 6, optimal: 4, hints: 1 })).toBe(0); expect(scoreGame({ finished: true, steps: 6, optimal: 4, hints: 1 })).toBe(600); expect(scoreGame({ finished: true, steps: 20, optimal: 1, hints: 0 })).toBe(100); });
  it('subtracts 50 points per complete ten seconds', () => { expect(timePenalty(9)).toBe(0); expect(timePenalty(20)).toBe(100); expect(timedScore({ finished: true, steps: 4, optimal: 4, hints: 0, seconds: 20 })).toBe(900); });
});

describe('gameReducer', () => {
  it('starts only valid games and ignores same endpoints', () => { expect(gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'FRA' }, graph).status).toBe('playing'); expect(gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'KAZ' }, graph)).toBe(initialGame); });
  it('moves only to a neighbor and marks a win at the destination', () => { const s = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'RUS' }, graph); expect(gameReducer(s, { type: 'MOVE', to: 'FRA' }, graph)).toBe(s); expect(gameReducer(s, { type: 'MOVE', to: 'RUS' }, graph).status).toBe('won'); });
  it('undoes without removing the start, counts hints, and gives up', () => { const s = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'FRA' }, graph); expect(gameReducer(s, { type: 'UNDO' }, graph)).toBe(s); const h = gameReducer(s, { type: 'HINT' }, graph); expect(h.hints).toBe(1); expect(gameReducer(h, { type: 'GIVE_UP' }, graph).status).toBe('gaveup'); });
  it('does not mutate input state and ignores actions after finishing', () => { const s = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'RUS' }, graph); const won = gameReducer(s, { type: 'MOVE', to: 'RUS' }, graph); expect(gameReducer(won, { type: 'UNDO' }, graph)).toBe(won); expect(s.path).toEqual(['KAZ']); });
});
