// Общие чистые утилиты.
function escapeMail(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function attachmentName(value) {
  let name = String(value || 'attachment').split(/[\\/]/).pop().replace(/[<>:"|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '');
  if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = 'attachment_' + name;
  return name;
}
module.exports = { escapeMail, attachmentName };
