'use strict';

/**
 * Учебные данные заявки №853933.
 * Источник — приложенный order.json (ключи и значения очищены от пробелов).
 * Все суммы хранятся в копейках, чтобы не накапливать ошибки float.
 * Реквизиты и товары вымышленные.
 */
const ORDER = {
  number: '853933',
  createdAt: '18 декабря 2026',
  currency: 'RUB',
  totalKopecks: 13178600,
  processedCount: 9,
  totalCount: 10,
  payer: {
    name: 'ООО «Учебный покупатель»',
    inn: '0000000000',
    kpp: '000000000',
    address: 'Учебный адрес, дом 0',
    email: 'buyer@example.com',
    note: 'Вымышленные учебные реквизиты. Не для реальных платежей.'
  },
  invoice: {
    number: 'DEMO-853933',
    filename: 'invoice-demo.pdf',
    url: 'materials/invoice-demo.pdf',
    issuedAt: '19.12.2026',
    note: 'Учебный счёт. Не для реальных платежей.'
  },
  manager: { name: 'Ирина Соколова', email: 'sales@example.com', phone: '+7 900 000-00-00' },
  items: [
    { id: 1, clientName: 'Труба НПВХ для наружной канализации SN4 Ду110, 3 м', supplierName: 'Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм', supplierSku: 'DEMO-001', quantity: 8, unit: 'шт.', unitPriceKopecks: 203800, lineTotalKopecks: 1630400, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Совпадают диаметр DN110, класс жёсткости SN4 и длина 3 м. НПВХ и ПВХ — один материал (непластифицированный поливинилхлорид); Sinikon — марка подобранного аналога.' },
    { id: 2, clientName: 'Труба НПВХ SN4 Ду110, 2 м', supplierName: 'Труба ПВХ для наружной канализации DN110 SN4, 2000 мм', supplierSku: 'DEMO-002', quantity: 32, unit: 'шт.', unitPriceKopecks: 90500, lineTotalKopecks: 2896000, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Полное соответствие: DN110, SN4, длина 2000 мм = 2 м из вашей заявки.' },
    { id: 3, clientName: 'Отвод DN110 45°', supplierName: 'Отвод ПВХ для наружной канализации DN110, 45°', supplierSku: 'DEMO-003', quantity: 12, unit: 'шт.', unitPriceKopecks: 41000, lineTotalKopecks: 492000, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Прямое соответствие: отвод DN110 с углом 45° для наружной канализации.' },
    { id: 4, clientName: 'Отвод DN110 87°', supplierName: 'Отвод ПВХ для наружной канализации DN110, 87°', supplierSku: 'DEMO-004', quantity: 10, unit: 'шт.', unitPriceKopecks: 45500, lineTotalKopecks: 455000, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Прямое соответствие: отвод DN110 с углом 87° — стандартный угол для наружных сетей.' },
    { id: 5, clientName: 'Тройник DN110 45°', supplierName: 'Тройник ПВХ для наружной канализации DN110, 45°', supplierSku: 'DEMO-005', quantity: 6, unit: 'шт.', unitPriceKopecks: 98000, lineTotalKopecks: 588000, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Прямое соответствие: тройник DN110 с отводом 45°.' },
    { id: 6, clientName: 'Муфта DN110', supplierName: 'Муфта ПВХ соединительная для наружной канализации DN110', supplierSku: 'DEMO-006', quantity: 14, unit: 'шт.', unitPriceKopecks: 26500, lineTotalKopecks: 371000, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Соединительная муфта DN110 — стандартный элемент той же трубной системы.' },
    { id: 7, clientName: 'Заглушка DN110', supplierName: 'Заглушка ПВХ для наружной канализации DN110', supplierSku: 'DEMO-007', quantity: 8, unit: 'шт.', unitPriceKopecks: 19000, lineTotalKopecks: 152000, shippingEta: '2–3 рабочих дня после оплаты', status: 'matched', matchNote: 'Прямое соответствие: заглушка DN110 для наружной канализации.' },
    { id: 8, clientName: 'Труба DN160, 3 м', supplierName: 'Труба ПВХ для наружной канализации DN160 SN4, 3000 мм', supplierSku: 'DEMO-008', quantity: 10, unit: 'шт.', unitPriceKopecks: 487000, lineTotalKopecks: 4870000, shippingEta: '5–7 рабочих дней после оплаты', status: 'matched', matchNote: 'Совпадают DN160, SN4 и длина 3 м. Срок дольше обычного: позиция поставляется под заказ.' },
    { id: 9, clientName: 'Клапан обратный DN110', supplierName: 'Клапан обратный канализационный DN110', supplierSku: 'DEMO-009', quantity: 2, unit: 'шт.', unitPriceKopecks: 862100, lineTotalKopecks: 1724200, shippingEta: '5–7 рабочих дней после оплаты', status: 'matched', matchNote: 'Обратный канализационный клапан DN110. Позиция под заказ, отгрузка 5–7 рабочих дней.' },
    { id: 10, clientName: 'Тройник DN160/110 45°', supplierName: null, supplierSku: null, quantity: 4, unit: 'шт.', unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null, status: 'pending', matchNote: 'Менеджер ищет переходной тройник DN160/110 45° у поставщиков. Как только придут наличие и цена, строка получит предложение, а итог и счёт будут обновлены.' }
  ]
};
