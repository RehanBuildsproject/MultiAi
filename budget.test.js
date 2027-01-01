import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  usdToInr, calcRemaining, isExhausted, remainingPercent,
  findCheapestAvailable, sanitizeAmount,
} from './budget.js';

describe('budget', () => {
  it('usdToInr converts and rounds', () => {
    assert.equal(usdToInr(1, 84), 84);
    assert.equal(usdToInr(0.1, 84), 8.4);
  });
  it('usdToInr never negative / NaN-safe', () => {
    assert.equal(usdToInr(-5, 84), 0);
    assert.equal(usdToInr(NaN, 84), 0);
    assert.equal(usdToInr(1, 0), 0);
    assert.equal(usdToInr(1, NaN), 84); // falls back to default rate
  });
  it('calcRemaining clamps and avoids -0.00', () => {
    assert.equal(calcRemaining(10, 4), 6);
    assert.equal(calcRemaining(10, 20), 0);
    assert.ok(!Object.is(calcRemaining(10, 10), -0));
    assert.equal(String(calcRemaining(5, 5.001).toFixed(2)), '0.00');
  });
  it('isExhausted handles zero/NaN budgets', () => {
    assert.equal(isExhausted(0, 0), true);
    assert.equal(isExhausted(NaN, 0), true);
    assert.equal(isExhausted(10, 9.99), false);
    assert.equal(isExhausted(10, 10), true);
    assert.equal(isExhausted(10, Infinity), false); // Infinity spend is sanitized to 0 by finiteOr
  });
  it('remainingPercent is finite and clamped', () => {
    assert.equal(remainingPercent(0, 0), 0);
    assert.equal(remainingPercent(100, 25), 75);
    assert.equal(remainingPercent(100, 200), 0);
  });
  it('sanitizeAmount guards bad input', () => {
    assert.equal(sanitizeAmount(-3), 0);
    assert.equal(sanitizeAmount('x'), 0);
    assert.equal(sanitizeAmount(1.234), 1.23);
  });
  it('findCheapestAvailable ranks by real cost, skips exhausted/inactive', () => {
    const agents = [
      { id: 'a', nickname: 'expensive', active: true, budget: 100, model: 'gpt-4o' },
      { id: 'b', nickname: 'cheap', active: true, budget: 100, model: 'gpt-4o-mini' },
      { id: 'c', nickname: 'off', active: false, budget: 100, model: 'gpt-4o-mini' },
      { id: 'd', nickname: 'broke', active: true, budget: 1, model: 'gpt-4o-mini' },
    ];
    const costOf = (ag) => ({ 'gpt-4o': 12.5, 'gpt-4o-mini': 0.75 }[ag.model] ?? 4);
    const pick = findCheapestAvailable(agents, { d: 1 }, 0, 0, false, costOf);
    assert.equal(pick.id, 'b');
  });
  it('findCheapestAvailable returns null when none available', () => {
    assert.equal(findCheapestAvailable([], {}, 0, 0, false), null);
    assert.equal(findCheapestAvailable([{ id: 'x', active: true, budget: 0 }], {}, 0, 0, false), null);
  });
  it('findCheapestAvailable global mode checks pool', () => {
    const agents = [{ id: 'a', active: true, budget: 0 }];
    assert.equal(findCheapestAvailable(agents, {}, 100, 50, true)?.id, 'a');
    assert.equal(findCheapestAvailable(agents, {}, 100, 100, true), null);
  });
});
