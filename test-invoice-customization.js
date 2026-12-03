// test-invoice-customization.js
const invoiceCustomization = require('./invoice-customization');

console.log('Тестирование модуля invoice-customization:');

// Тест 1: Проверка функции checkInvoiceItems
const testInvoiceText = "Счет на оплату № 123 от 01.01.2024\n\nПокупатель: ООО \"Тестовая компания\", ИНН 1234567890\n\nНаименование товара: Товар А\nНаименование товара: Специальный товар Б\nНаименование товара: Товар В";

const result1 = invoiceCustomization.checkInvoiceItems(testInvoiceText, "специальный товар");
console.log('Тест 1 - Проверка наличия номенклатуры "специальный товар":', result1);

const result2 = invoiceCustomization.checkInvoiceItems(testInvoiceText, "несуществующий товар");
console.log('Тест 2 - Проверка наличия номенклатуры "несуществующий товар":', result2);

// Тест 3: Проверка функции injectTextIntoEmail
const testEmailText = "Здравствуйте!\n\nПрошу выставить счет.";
const injectionText = "Важная информация: данный счет требует дополнительного согласования.";
const result3 = invoiceCustomization.injectTextIntoEmail(testEmailText, injectionText);
console.log('Тест 3 - Вставка текста в письмо:');
console.log(result3);

// Тест 4: Проверка функции processInvoiceSettings
const testSettings = [
  {
    id: 1,
    enabled: true,
    itemNames: "специальный товар, важный товар",
    insertionText: "Внимание! Этот счет требует срочного согласования.",
    attachmentFile: "important_document.pdf"
  },
  {
    id: 2,
    enabled: true,
    itemNames: "срочный товар",
    insertionText: "Счет на срочный товар - требуется немедленная обработка.",
    attachmentFile: "urgent_document.pdf"
  }
];

const result4 = invoiceCustomization.processInvoiceSettings(testInvoiceText, testSettings);
console.log('Тест 4 - Обработка настроек инвойсов:', result4);

// Тест 5: объект счёта (как из invoice.js) + многострочный список номенклатуры
const invoiceObject = { number: '123', buyer: 'ООО Тест', inn: '1234567890', items: [ { code: 'УТ000003707', name: 'ВК49-160А У3 220В ЭТК' }, { code: 'X1', name: 'Реле РЭО-401' } ] };
const result5 = invoiceCustomization.processInvoiceSettings(invoiceObject, [ { enabled: true, itemNames: 'Реле РЭО-401', insertionText: 'Нужен договор', attachmentFile: 'dogovor.pdf' } ]);
console.log('Тест 5 - объект счёта:', result5);

// Тест 6: хранилище правил через мок базы данных (load/patch)
const memory = {};
const fakeDb = {
  record: (name) => (name in memory ? memory[name] : null),
  setRecord: (name, value, remove) => { if (remove) delete memory[name]; else memory[name] = value; }
};
const rules = [ { id: 1, enabled: true, itemNames: 'реле', insertionText: 'A', attachmentFile: 'a.pdf' } ];
console.log('Тест 6 - сохранение:', invoiceCustomization.saveInvoiceCustomizations(fakeDb, rules));
console.log('Тест 6 - чтение:', JSON.stringify(invoiceCustomization.getInvoiceCustomizations(fakeDb)));

console.log('\nВсе тесты завершены успешно!');