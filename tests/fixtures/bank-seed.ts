import type { Bank, BankTemplate, BankDocumentSet } from "../../packages/contracts/banking";
export const banks: Bank[] = [
  { id: "north", name: "Север", rate: "1,7 %", settlement: "На следующий рабочий день", terms: "Без абонентской платы. Вымышленный пример для розницы.", active: true, version: 1 },
  { id: "orbit", name: "Орбита", rate: "1,5 %", settlement: "Ежедневно", terms: "Обслуживание 490 ₽/мес. Вымышленный пример для кафе.", active: true, version: 1 },
  { id: "line", name: "Линия", rate: "1,3 %", settlement: "Через два рабочих дня", terms: "При обороте от 500 000 ₽/мес., иначе 1,9 %. Вымышленный пример для сетей.", active: true, version: 1 },
];
export const documentSets: BankDocumentSet[] = banks.map(b => ({ id: b.id + "-onboarding", bankId: b.id, name: "Подключение эквайринга", active: true, version: 1 }));
export const bankTemplates: BankTemplate[] = [
  { id: "north-1", bankId: "north", setId: "north-onboarding", title: "Заявление на эквайринг", body: "ЗАЯВЛЕНИЕ НА ПОДКЛЮЧЕНИЕ ЭКВАЙРИНГА\n\nВ банк «{{Банк}}»\nОт {{Организация}}, г. {{Город}}\n\nПрошу подключить приём безналичных платежей для торговой точки по адресу: {{Адрес точки}}.\nОсновной вид деятельности: {{Вид деятельности}}.\n\nКонтактный адрес для уведомлений: {{Email}}.\nЗаявитель подтверждает достоверность предоставленных сведений. Условия обслуживания согласуются отдельно.\n\nТестовый бланк. Не является договором или банковской офертой.", active: true, version: 1 },
  { purpose: "questionnaire", id: "north-2", bankId: "north", setId: "north-onboarding", title: "Анкета торговой точки", body: "АНКЕТА ТОРГОВОЙ ТОЧКИ\n\nОрганизация: {{Организация}}.\nВывеска торговой точки: {{Вывеска}}.\nРежим работы: {{График работы}}.\n\nАнкета заполняется для технической настройки платёжного оборудования. Редактирование остальных положений бланка не предусмотрено.\n\nТестовый документ.", active: true, version: 1 },
  { id: "orbit-1", bankId: "orbit", setId: "orbit-onboarding", title: "Заявка на обслуживание", body: "Банк: {{Банк}}\nEmail: {{Email}}\nОборот: {{Оборот в месяц}}\nЧисло касс: {{Число касс}}", active: true, version: 1 },
  { purpose: "questionnaire", id: "line-1", bankId: "line", setId: "line-onboarding", title: "Анкета торговой сети", body: "Заявитель: {{Организация}}\nРегион: {{Регион}}\nЧисло точек: {{Число точек}}\nОборот: {{Оборот в месяц}}", active: true, version: 1 },
];
