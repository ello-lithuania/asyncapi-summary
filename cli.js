#!/usr/bin/env node
'use strict';

const fs = require('fs');
const yaml = require('js-yaml');
const { summarize } = require('./summary.js');

const file = process.argv[2];
if (!file || file === '-h' || file === '--help') {
  console.log('usage: asyncapi-summary <asyncapi.yaml|asyncapi.json> > SUMMARY.md');
  process.exit(file ? 0 : 2);
}
try {
  // YAML is a superset of JSON, so one parser reads both
  process.stdout.write(summarize(yaml.load(fs.readFileSync(file, 'utf8'))));
} catch (e) {
  console.error('asyncapi-summary: ' + e.message);
  process.exit(1);
}
