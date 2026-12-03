// invoice-customization.js
// Правила для счетов: если в счёте встречается номенклатура из списка,
// в письмо добавляется заданный текст и прикрепляется выбранный файл.

// Разбор списка номенклатуры: по строке, запятой или точке с запятой.
function normalizeList(value) {
  return String(value || '')
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

// Поисковый текст счёта: принимает либо строку, либо объект счёта (invoice.js parse).
function invoiceSearchText(invoice) {
  if (!invoice) return '';
  if (typeof invoice === 'string') return invoice;
  const parts = [invoice.number, invoice.buyer, invoice.inn];
  for (const item of invoice.items || []) parts.push(item.code, item.name);
  return parts.filter(Boolean).join('\n');
}

// Проверка: встречается ли в счёте хоть одна позиция из списка.
function checkInvoiceItems(invoice, itemNames) {
  const haystack = invoiceSearchText(invoice).toLowerCase();
  if (!haystack) return false;
  return normalizeList(itemNames).some((needle) => haystack.includes(needle.toLowerCase()));
}

// Подбор правила по счёту. Возвращает { insertText, attachmentFile } или null.
function processInvoiceSettings(invoice, settingsList) {
  if (!Array.isArray(settingsList)) return null;
  for (const setting of settingsList) {
    if (setting && setting.enabled !== false && checkInvoiceItems(invoice, setting.itemNames)) {
      return { insertText: setting.insertionText || '', attachmentFile: setting.attachmentFile || '' };
    }
  }
  return null;
}

// Вставка текста в письмо (используется тестами и может быть переиспользована).
function injectTextIntoEmail(emailText, insertionText) {
  if (!insertionText) return emailText;
  return emailText + '\n\n' + insertionText;
}

// Чтение списка правил из шифрованного кэша (database.js: load()/patch()).
function getInvoiceCustomizations(dbInstance) {
  try {
    const data = dbInstance.load() || {};
    const list = data.invoiceCustomizations;
    return Array.isArray(list) ? list : [];
  } catch (error) {
    console.error('Ошибка получения настроек инвойсов:', error);
    return [];
  }
}

// Сохранение списка правил в шифрованный кэш (database.js: patch()).
function saveInvoiceCustomizations(dbInstance, customizations) {
  try {
    const list = Array.isArray(customizations) ? customizations : [];
    dbInstance.patch([[null, 'invoiceCustomizations', list, false]]);
    return true;
  } catch (error) {
    console.error('Ошибка сохранения настроек инвойсов:', error);
    return false;
  }
}

module.exports = {
  normalizeList,
  invoiceSearchText,
  checkInvoiceItems,
  injectTextIntoEmail,
  processInvoiceSettings,
  getInvoiceCustomizations,
  saveInvoiceCustomizations
};
