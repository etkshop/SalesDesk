// IPC-домен: правила настройки счетов.
module.exports = function installInvoices({ handle, db, invoiceCustomization, dialog, getWin, fs }) {
  handle('invoiceCustomizationList', () => {
    try {
      return invoiceCustomization.getInvoiceCustomizations(db());
    } catch (error) {
      console.error('Ошибка получения настроек инвойсов:', error);
      return [];
    }
  });

  handle('invoiceCustomizationSave', (customization) => {
    try {
      const dbInstance = db();
      const currentList = invoiceCustomization.getInvoiceCustomizations(dbInstance);
      if (customization.id) {
        const index = currentList.findIndex((item) => item.id === customization.id);
        if (index !== -1) currentList[index] = customization;
        else currentList.push(customization);
      } else {
        customization.id = Date.now();
        currentList.push(customization);
      }
      return invoiceCustomization.saveInvoiceCustomizations(dbInstance, currentList);
    } catch (error) {
      console.error('Ошибка сохранения настроек инвойсов:', error);
      throw error;
    }
  });

  handle('invoiceCustomizationDelete', (id) => {
    try {
      const dbInstance = db();
      const currentList = invoiceCustomization.getInvoiceCustomizations(dbInstance);
      const filteredList = currentList.filter((item) => item.id !== id);
      return invoiceCustomization.saveInvoiceCustomizations(dbInstance, filteredList);
    } catch (error) {
      console.error('Ошибка удаления настроек инвойсов:', error);
      throw error;
    }
  });

  handle('processInvoiceWithCustomization', (invoiceText) => {
    try {
      const dbInstance = db();
      const customizations = invoiceCustomization.getInvoiceCustomizations(dbInstance);
      return invoiceCustomization.processInvoiceSettings(invoiceText, customizations);
    } catch (error) {
      console.error('Ошибка обработки инвойса с настройками:', error);
      return null;
    }
  });

  handle('invoiceExportCsv', async (csv) => {
    if (typeof csv !== 'string' || csv.length > 5 * 1024 * 1024) throw Error('Некорректные данные для экспорта');
    const r = await dialog.showSaveDialog(getWin(), { defaultPath: 'SalesDesk-invoices-' + new Date().toISOString().slice(0, 10) + '.csv' });
    if (r.canceled) return false;
    fs.writeFileSync(r.filePath, String.fromCharCode(0xFEFF) + csv, { mode: 0o600 });
    return true;
  });
};
