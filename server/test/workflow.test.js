import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { root } from '../src/paths.js';

describe('n8n workflow', () => {
  it('imports as a webhook that caches before calling the model', () => {
    const file = path.join(root, 'n8n/categorise-transaction.workflow.json');
    const workflow = JSON.parse(fs.readFileSync(file, 'utf8'));
    const names = workflow.nodes.map((node) => node.name);
    assert.ok(names.includes('Incoming transaction'));
    assert.ok(names.includes('Lookup merchant cache'));
    assert.ok(names.includes('Ask the model'));
    assert.ok(names.includes('Remember merchant'));
    assert.ok(names.includes('Insert transaction'));
    const webhook = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.webhook');
    assert.equal(webhook.parameters.path, 'cent-categorise');
    assert.equal(webhook.parameters.httpMethod, 'POST');
    assert.ok(workflow.connections['Lookup merchant cache']);
  });
});