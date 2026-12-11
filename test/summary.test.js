'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { summarize } = require('../summary.js');

const v2 = {
  asyncapi: '2.6.0',
  info: { title: 'Lights', version: '1.0.0' },
  servers: { prod: { url: 'broker.example.com:1883', protocol: 'mqtt' } },
  channels: {
    'light/measured': {
      publish: { operationId: 'measured', message: { $ref: '#/components/messages/Measured' } },
      subscribe: { message: { oneOf: [{ name: 'On', payload: { type: 'string' } }, { name: 'Off' }] } },
    },
  },
  components: {
    messages: { Measured: { payload: { $ref: '#/components/schemas/m' } } },
    schemas: { m: { type: 'object', required: ['lumens'], properties: { lumens: { type: 'integer', description: 'a | b' }, tags: { type: 'array', items: { type: 'string' } } } } },
  },
};

const v3 = {
  asyncapi: '3.0.0',
  info: { title: 'Users', version: '2.0.0' },
  servers: { prod: { host: 'kafka.example.com', pathname: '/v1', protocol: 'kafka' } },
  channels: { signup: { address: 'user/signedup', messages: { UserSignedUp: { payload: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } } } } } },
  operations: { onSignup: { action: 'receive', channel: { $ref: '#/channels/signup' } } },
};

test('AsyncAPI 2: operations, references and oneOf', () => {
  const md = summarize(v2);
  assert.match(md, /^# Lights 1\.0\.0/);
  assert.match(md, /\| prod \| mqtt \| broker\.example\.com:1883 \|/);
  assert.match(md, /\| measured \| publish \| light\/measured \| Measured \|/);
  assert.match(md, /\| On, Off \|/);
  assert.match(md, /\| lumens \| integer \| yes \| a \\\| b \|/);
  assert.match(md, /\| tags \| string\[\] \|/);
});

test('AsyncAPI 3: channel address and messages come from the channel', () => {
  const md = summarize(v3);
  assert.match(md, /\| prod \| kafka \| kafka\.example\.com\/v1 \|/);
  assert.match(md, /\| onSignup \| receive \| user\/signedup \| UserSignedUp \|/);
  assert.match(md, /\| id \| string \(uuid\) \|/);
});

test('rejects other documents', () => {
  assert.throws(() => summarize({ openapi: '3.0.0' }), /Not an AsyncAPI/);
  assert.throws(() => summarize({ asyncapi: '1.2.0' }), /2\.x and 3\.x/);
  assert.throws(() => summarize(null), /Not an AsyncAPI/);
});

test('a reference loop does not hang', () => {
  const doc = { asyncapi: '3.0.0', operations: { a: { $ref: '#/operations/a' } } };
  assert.doesNotThrow(() => summarize(doc));
});
