/**
 * Turns a parsed AsyncAPI 2.x or 3.x document into a Markdown summary.
 * No dependencies; works in Node and in the browser.
 */
(function (root) {
  'use strict';

  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const entries = (v) => (isObject(v) ? Object.entries(v) : []);

  // Follows local references ("#/components/..."). External ones are left as they are.
  function resolve(doc, node, seen = new Set()) {
    while (isObject(node) && typeof node.$ref === 'string' && node.$ref.startsWith('#/') && !seen.has(node.$ref)) {
      seen.add(node.$ref);
      node = node.$ref.slice(2).split('/').reduce(
        (v, key) => (v == null ? v : v[decodeURIComponent(key).replace(/~1/g, '/').replace(/~0/g, '~')]), doc);
    }
    return node;
  }

  const refName = (ref) => String(ref).split('/').pop().replace(/~1/g, '/').replace(/~0/g, '~');

  // One table cell: a single line with pipes escaped
  const cell = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
  const firstLine = (v) => String(v == null ? '' : v).trim().split(/\n\s*\n/)[0].replace(/\s+/g, ' ');

  function table(head, rows) {
    return [
      '| ' + head.join(' | ') + ' |',
      '|' + head.map(() => '---').join('|') + '|',
      ...rows.map((r) => '| ' + r.map(cell).join(' | ') + ' |'),
    ].join('\n');
  }

  // A message may be a reference, a definition or (2.x) a "oneOf" list
  function messageList(doc, message, fallback) {
    if (!message) return [];
    const resolved = resolve(doc, message);
    if (isObject(resolved) && Array.isArray(resolved.oneOf)) {
      return resolved.oneOf.flatMap((m, i) => messageList(doc, m, fallback + ' ' + (i + 1)));
    }
    if (!isObject(resolved)) return [];
    const name = resolved.name || (message.$ref && refName(message.$ref)) || resolved.title || fallback;
    return [{ name, message: resolved }];
  }

  function operationsV2(doc) {
    const out = [];
    for (const [address, raw] of entries(doc.channels)) {
      const channel = resolve(doc, raw);
      for (const action of ['publish', 'subscribe']) {
        const op = channel && channel[action];
        if (!op) continue;
        const id = op.operationId || action + ' ' + address;
        out.push({ id, action, address, messages: messageList(doc, op.message, id), text: op.summary || op.description });
      }
    }
    return out;
  }

  function operationsV3(doc) {
    const out = [];
    for (const [id, raw] of entries(doc.operations)) {
      const op = resolve(doc, raw);
      if (!op) continue;
      const channelName = op.channel && op.channel.$ref ? refName(op.channel.$ref) : '';
      const channel = resolve(doc, op.channel) || {};
      // Without its own list an operation covers every message of the channel
      const messages = Array.isArray(op.messages)
        ? op.messages.flatMap((m) => messageList(doc, m, refName(m.$ref || id)))
        : entries(channel.messages).flatMap(([name, m]) => messageList(doc, m, name));
      out.push({ id, action: op.action, address: channel.address || channelName, messages, text: op.summary || op.description });
    }
    return out;
  }

  function typeOf(doc, schema) {
    const s = resolve(doc, schema);
    if (!isObject(s)) return 'any';
    if (s.type === 'array') return typeOf(doc, s.items) + '[]';
    if (s.enum) return 'enum: ' + s.enum.join(', ');
    const type = Array.isArray(s.type) ? s.type.join(' or ') : s.type || (s.properties ? 'object' : 'any');
    return s.format ? type + ' (' + s.format + ')' : type;
  }

  function payloadTable(doc, message) {
    let payload = resolve(doc, message.payload);
    // 3.x allows { schemaFormat, schema }
    if (isObject(payload) && payload.schema && payload.schemaFormat) payload = resolve(doc, payload.schema);
    if (!isObject(payload)) return '';
    if (!isObject(payload.properties)) return 'Payload: `' + typeOf(doc, payload) + '`';
    const required = new Set(payload.required || []);
    return table(['Field', 'Type', 'Required', 'Description'], entries(payload.properties).map(([name, p]) =>
      [name, typeOf(doc, p), required.has(name) ? 'yes' : '', firstLine((resolve(doc, p) || {}).description)]));
  }

  function summarize(doc) {
    if (!isObject(doc) || typeof doc.asyncapi !== 'string') {
      throw new Error('Not an AsyncAPI document: the "asyncapi" version field is missing.');
    }
    const major = Number(doc.asyncapi.split('.')[0]);
    if (major !== 2 && major !== 3) throw new Error('Only AsyncAPI 2.x and 3.x are supported, got ' + doc.asyncapi + '.');

    const info = doc.info || {};
    const out = ['# ' + cell(info.title || 'AsyncAPI document') + (info.version ? ' ' + cell(info.version) : '')];
    if (info.description) out.push(firstLine(info.description));

    const servers = entries(doc.servers).map(([name, raw]) => {
      const s = resolve(doc, raw) || {};
      return [name, s.protocol, s.url || (s.host || '') + (s.pathname || ''), firstLine(s.description)];
    });
    if (servers.length) out.push('## Servers', table(['Server', 'Protocol', 'Address', 'Description'], servers));

    const operations = major === 2 ? operationsV2(doc) : operationsV3(doc);
    if (operations.length) {
      out.push('## Operations', table(['Operation', 'Action', 'Channel', 'Messages', 'Description'], operations.map((o) =>
        [o.id, o.action, o.address, o.messages.map((m) => m.name).join(', '), firstLine(o.text)])));
    }

    const messages = new Map();
    for (const o of operations) for (const m of o.messages) if (!messages.has(m.name)) messages.set(m.name, m.message);
    if (messages.size) {
      out.push('## Messages');
      for (const [name, message] of messages) {
        out.push('### ' + cell(name));
        const text = message.summary || message.description;
        if (text) out.push(firstLine(text));
        const payload = payloadTable(doc, message);
        if (payload) out.push(payload);
      }
    }
    return out.join('\n\n') + '\n';
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { summarize };
  else root.asyncapiSummary = summarize;
})(typeof globalThis !== 'undefined' ? globalThis : this);
