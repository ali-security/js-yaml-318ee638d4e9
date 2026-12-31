'use strict';


const assert = require('assert');
const yaml   = require('../../');

// The published tarball ships dist/ (see package.json "files"); the bundles are
// rebuilt from index.js + lib/, so the sequence key bound has to hold there too.
const umd = require('../../dist/js-yaml.js');
const min = require('../../dist/js-yaml.min.js');


function createFanOut(scalarLength, aliases) {
  return `scalar: &s ${'x'.repeat(scalarLength)}\n` +
    `? [${Array(aliases).fill('*s').join(', ')}]\n: value\n`;
}


describe('Sequence key aliases', function () {
  this.timeout(10000);

  it('loads a sequence key with large string alias fan-out without expanding it', function () {
    // Unbounded stringification would create a key with over 10 billion characters.
    const source = createFanOut(100000, 100000);

    assert.doesNotThrow(function () { yaml.load(source); });
  });

  it('bounds the total length of a sequence key', function () {
    const result = yaml.load(createFanOut(1000, 1000));
    const keys = Object.keys(result);

    assert.strictEqual(keys.length, 2);
    assert.strictEqual(keys[1], 'x'.repeat(256) + '...');
    assert.strictEqual(result[keys[1]], 'value');
  });

  it('bounds the number of sequence key items', function () {
    const items = [];
    for (let i = 0; i < 25; i++) items.push(String(i));

    const result = yaml.load(`? [${items.join(', ')}]\n: value\n`);

    assert.deepStrictEqual(Object.keys(result), [ items.slice(0, 20).join(',') + '...' ]);
  });

  it('keeps the regular string form of short sequence keys', function () {
    assert.deepStrictEqual(yaml.load('? [a, b]\n: value\n'), { 'a,b': 'value' });
    assert.deepStrictEqual(yaml.load('? [a, ~, b]\n: value\n'), { 'a,,b': 'value' });
    assert.deepStrictEqual(yaml.load('? [a, {b: c}]\n: value\n'), { 'a,[object Object]': 'value' });
    assert.deepStrictEqual(yaml.load('? [a, !!binary AAAA]\n: value\n'), { 'a,[Binary]': 'value' });
  });

  it('rejects binary keys', function () {
    assert.throws(function () {
      yaml.load('? !!binary AAAA\n: value\n');
    }, function (err) {
      return err instanceof yaml.YAMLException && /binary keys are not supported/.test(err.message);
    });
  });

  it('rejects nested arrays inside keys', function () {
    assert.throws(function () {
      yaml.load('? [a, [b]]\n: value\n');
    }, function (err) {
      return err instanceof yaml.YAMLException && /nested arrays are not supported inside keys/.test(err.message);
    });
  });

  it('dist bundles load a sequence key alias fan-out without expanding it', function () {
    const source = createFanOut(100000, 100000);

    [ umd, min ].forEach(function (bundle) {
      let result;

      assert.doesNotThrow(function () { result = bundle.load(source); });
      assert.strictEqual(Object.keys(result)[1], 'x'.repeat(256) + '...');
    });
  });
});
