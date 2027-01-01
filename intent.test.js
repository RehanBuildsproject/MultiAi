import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isCasualMessage, parsePipeline, buildNicknameMap } from './intent.js';

const agents = [
  { id: '1', nickname: 'Ghop' },
  { id: '2', nickname: 'coder' },
  { id: '3', nickname: 'sexy' },
];

describe('intent', () => {
  it('detects casual greetings', () => {
    assert.equal(isCasualMessage('hi'), true);
    assert.equal(isCasualMessage('Hello there!'), true);
    assert.equal(isCasualMessage('kaise ho'), true);
    assert.equal(isCasualMessage('thanks a lot'), true);
  });
  it('rejects long / substantive messages', () => {
    assert.equal(isCasualMessage('hi, please design a landing page with a hero section and pricing'), false);
    assert.equal(isCasualMessage(''), false);
    assert.equal(isCasualMessage(null), false);
  });
  it('parses pipeline case-insensitively', () => {
    const steps = parsePipeline('GHOP: design it\nCoder: build it', agents);
    assert.equal(steps.length, 2);
    assert.equal(steps[0].agent.id, '1');
    assert.equal(steps[1].instruction, 'build it');
  });
  it('parses @mentions and keeps URLs intact', () => {
    const steps = parsePipeline('@coder: open https://example.com/page and fix it', agents);
    assert.equal(steps.length, 1);
    assert.equal(steps[0].instruction, 'open https://example.com/page and fix it');
  });
  it('ignores unknown nicknames and empty instructions', () => {
    const steps = parsePipeline('nobody: hello\nghop:\ncoder: real task', agents);
    assert.equal(steps.length, 1);
    assert.equal(steps[0].agent.id, '2');
  });
  it('buildNicknameMap flags duplicates', () => {
    const { duplicates } = buildNicknameMap([
      { id: '1', nickname: 'Bot' },
      { id: '2', nickname: 'bot' },
    ]);
    assert.deepEqual(duplicates, ['bot']);
  });
});
