// invoice-customization.js
const crypto = require('crypto');

// Проверка наличия номенклатуры в счете
function checkInvoiceItems(invoiceText, itemNames) {
  if (!itemNames || !invoiceText) return false;
  
  const items = itemNames.split(',').map(item => item.trim().toLowerCase());
  const lowerText = invoiceText.toLowerCase();
  
  for (const item of items) {
    if (lowerText.includes(item.toLowerCase())) {
      return true;
    }
  }
  return false;
}

// Вставка текста в письмо
function injectTextIntoEmail(emailText, insertionText) {
  if (!insertionText) return emailText;
  return emailText + '\n\n' + insertionText;
}

// Обработка настроек инвойсов
function processInvoiceSettings(invoiceText, settingsList) {
  if (!settingsList || !Array.isArray(settingsList)) return null;
  
  for (const setting of settingsList) {
    if (setting.enabled && checkInvoiceItems(invoiceText, setting.itemNames)) {
      return {
        insertText: setting.insertionText,
        attachmentFile: setting.attachmentFile
      };
    }
  }
  return null;
}

// Работа с настройками в БД через database.js
function getInvoiceCustomizations(dbInstance) {
  try {
    // Получение настроек из records таблицы
    const getStmt = dbInstance.db.prepare('SELECT payload FROM records WHERE name = "invoiceCustomizations"');
    const row = getStmt.get();
    if (row) {
      // Декодирование из JSON
      const decoded = dbInstance.decode(row.payload);
      return decoded;
    }
    return [];
  } catch (error) {
    console.error('Ошибка получения настроек инвойсов:', error);
    return [];
  }
}

function saveInvoiceCustomizations(dbInstance, customizations) {
  try {
    const encoded = dbInstance.encode(customizations);
    const stmt = dbInstance.db.prepare('INSERT OR REPLACE INTO records (name, payload) VALUES ("invoiceCustomizations", ?)');
    stmt.run(encoded);
    return true;
  } catch (error) {
    console.error('Ошибка сохранения настроек инвойсов:', error);
    return false;
  }
}

module.exports = {
  checkInvoiceItems,
  injectTextIntoEmail,
  processInvoiceSettings,
  getInvoiceCustomizations,
  saveInvoiceCustomizations
};