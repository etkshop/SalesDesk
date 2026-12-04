const test = require('node:test');
const assert = require('node:assert');
const { escapeMail, attachmentName } = require('../lib/util');

test('escapeMail экранирует спецсимволы', () => {
  assert.equal(escapeMail('<a&b>'), '&lt;a&amp;b&gt;');
});

test('attachmentName убирает путь и небезопасные символы', () => {
  assert.equal(attachmentName('../../ev il?.pdf'), 'ev il_.pdf');
  assert.equal(attachmentName(''), 'attachment');
  assert.equal(attachmentName('con.pdf'), 'attachment_con.pdf');
});
