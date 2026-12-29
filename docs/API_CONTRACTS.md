> **24.12.2026 — публичный dev-стенд:** Workers/Vinext + Drizzle/D1, R2; чистые таблицы dev_*, отдельные учётные записи с проверкой ролей, без предзаполнения. PostgreSQL остаётся в отдельной self-host редакции (ADR 0014); для публичной редакции см. ADR 0015. Прежние описания изолированного демостенда ниже — история.

# Контракты API
Типы: packages/contracts/index.ts. GET /api/core — {data: Snapshot, signedIn: boolean} для пользователя. Без входа 401, кроме ?surface=website (публичная проекция).; POST /api/core — discriminated union Command, Zod-валидация, результат {id} или {error}. Команды createOrder/moveOrder/updatePayment, createTicket/updateTicket, saveArticle/deleteArticle, savePlan/savePartner/saveEngineer, createDocument/updateDocument. POST /api/media — multipart file с ограничением формата и размера 5 МБ; GET /api/media/:id — защищённое изображение. Production: разделить read models и команды, ACL каждого объекта, OpenAPI, идемпотентность и корректные HTTP-коды.

## 0.3.0 · 15.12.2026 — банки и документы
Выбор банка обязателен для новых заявок; доступен каталог условий и состав пакетов. Админка /admin#banks управляет условиями, активностью и версиями бланков. Импорт TXT/DOCX до 2 МБ извлекает текст, не сохраняет исходную вёрстку. Поддерживаются токены {{Организация}}, {{Город}}, {{Email}}, {{Заказ}}, {{Банк}} и до 30 заполняемых полей. TXT сохраняется после формирования.
Сервер фиксирует банк и шаблоны при создании заказа, выдаёт отдельные документы, проверяет ревизию и переходы: черновик → сформирован → подписан (демо) → на проверке → принят / доработка. Возврат требует причины и сохраняет старую подписанную версию; после исправления требуется повторное формирование и подписание. Обход через legacy updateDocument запрещён.
Ограничения: банки/ставки вымышлены; демо-подтверждение имени не является электронной подписью, не подтверждает личность и не имеет заявленной юридической силы. Нет КЭП, сертификатов, OTP или банковской отправки: адресат — собственная CRM. Все роли моделируются внутри персонального пространства одного аккаунта. Изменения админки не публикуются другим аккаунтам.

## 0.4 — API комплектов
Snapshot.documentSets: {id, bankId, name, active, version}[]. Команда saveDocumentSet {folder} проверяет банк, версию и уникальность имени в банке. saveTemplate требует setId принадлежащего банку. Команды клиента по-прежнему принимают только values, revision и действие, не body или состав полей. Структура лишних свойств удаляется схемой Zod.
createOrder больше не выдаёт документы. updatePayment(Оплачено) выдаёт зафиксированный пакет однократно; банковские fill/sign/submit/review требуют подтверждённую оплату. Скрытый комплект исключается из новых пакетов/публичного каталога. Изменения каталога не влияют на уже зафиксированные заявки.

## 0.5 — шаги
POST /api/core:
- openBankForm {id,revision}: фиксирует открытие, инициализирует шаг.
- saveBankField {id,revision,value,direction: next|back|stay}: сервер сам определяет поле по сохранённому шагу. Next требует непустое значение.
- setBankFormStep {id,revision,step}: возврат назад; недопустим переход через незаполненные шаги, несогласованная ревизия и любое изменение подписанного документа.
- fillBankForm(generate=true) формирует текст после проверки всех полей. Старый массовый черновик оставлен для совместимости; текущий UI использует по одному полю.
Подпись и отправка — отдельные команды и отдельные статусы. BankForm содержит currentStep?, startedAt?, lastActivityAt?, events?, signatureId?. Ранее подписанная версия сохраняет signatureId/submittedAt при возврате на доработку. Документы возвращаются в приватном снимке только вошедшего аккаунта, не в публичном каталоге.


23.12.2026 · Общая форма оформления заявки (сайт, CRM, ЛК): имя, номер телефона, электронная почта. Комплектация заказа и вход в изолированное демопространство без изменений. Телефон валидируется на API и сохраняется в CRM, имя контакта сохраняется в заказе отдельно от связанного клиента. Для новых заявок организация/город запрашиваются в банковском документе, старые заказы совместимы.

24.12.2026 · Исправлено отклонение заявки с контактным email, отличным от логина: createOrder принимает валидный контактный email, сервер связывает карточку клиента с ID авторизованного аккаунта, без доверия полям владельца из запроса. Order.email сохраняет контакт для CRM, счёта и форм; повторная отправка и доступ к вложенным данным ограничены аккаунтом. Ранее созданные карточки остаются доступны через совместимый fallback по email аккаунта; при новой заявке связываются с ID.


25.12.2026 · GET/POST /api/core?surface=admin|customer|service; website соответствует клиентской сессии. Media и дополнительные пароли также используют контекст кабинета. Без нужной действующей сессии — 401, без дополнительного пароля — 423; 403 только для запрещённых действий.


25.12.2026 · requestInvoice и demoOnlinePayment — строгие команды {type,id}, исключительно собственник заказа. Сумма берётся с сервера. Реквизиты карт не принимаются.


25.12.2026 · setLineStatus {employeeId,status:online|break|offline}, dispatchQueue {}; доступны только admin, конфигурация routing и workSchedule в configureCRM версионируется.


25.12.2026 · configureCRM: routing.activeLimit и people[].queueLimit — необязательные целые 0–10000. Не заданный общий лимит означает 0; не заданный персональный наследует общий.


27.12.2026 · ADR 0022: ролевые границы заполнения/проверки, запрет выдачи финальных файлов в отменённой заявке; оплата для чека, для прочих финальных файлов новых заявок также проверка всех форм и одобрение банка. Архив только для чтения; ЛК использует проекцию по аккаунту, не фильтр имени. Ручная отправка до оплаты сохранена. См. decisions/0022-final-document-guards.md.


27.12.2026 · ADR 0023: персональные аккаунты operator, доступ только к назначенным заявкам и разрешённым операциям CRM, смена статуса собственной линии, временный пароль со сменой и сбросом сессий. Существующие очередь, графики и лимиты сохранены; автономный фоновый планировщик и production IAM остаются задачами. См. decisions/0023-operator-accounts.md.


27.12.2026 · ADR 0024: внутренний scheduled handler, Cron раз в минуту в конфигурации Wrangler, системный аудит, CAS-повтор с пересчётом и отсутствие записей при пустой очереди. Событийные команды и резервный авторизованный опрос сохранены. Автономное выполнение в управляемом Sites требует подтверждения регистрации Cron Trigger; открытый HTTP writer не создавался. См. decisions/0024-queue-scheduler.md.


27.12.2026 · ADR 0025: серверная матрица ролей для 8 разделов и 10 действий, область own/department/all, ограниченные проекции финансов, документов и связанных объектов; право принимать очередь отдельно. Legacy-роли не расширяются автоматически. Управление безопасностью, каталогом, складом, CMS и подтверждением оплаты остаётся у владельца; production IAM отдельный этап. См. decisions/0025-role-matrix.md.


## 28.12.2026 · Каталог (ADR 0029)
POST createOrder требует catalogRevision; saveCatalogItem принимает id, price (nullable для скрытой позиции), active, revision. savePlan поддерживает active/products/version.


## 28.12.2026 · ADR 0031
stockReserve {orderId,warehouse,qty,expectedQty}; stockMove.data дополнительно requestId,serials; Device.orderId/shipmentId, Ops.reservations/reservationEvents.


## 28.12.2026 · ADR 0032
stockCount {sku,warehouse,expectedQty,countedQty,unitCost,reason,requestId}; stockReturn {shipmentId,qty,serials?,reason,requestId}; Order.stockKit, Device.returnedAt/returnMovementId, Movement.sourceMovementId/reason/expectedQty/countedQty.


## 28.12.2026 · ADR 0033
configureService (id, revision, subscriptionState, nextBillingOn, licenseState, licenseExpiresOn, fiscalExpiresOn, ofdExpiresOn); dismissServiceReminder (id, kind, date). Авторизованный GET: serviceToday, serviceAlerts; данные строго по проекции. См. [ADR 0033](decisions/0033-service-lifecycle.md).


## 28.12.2026 · ADR 0034
setEquipmentDates (id, revision, fiscalExpiresOn, warrantyExpiresOn), serviceAlerts kind warranty; profile.serviceReminderDays и notifyWarranty. См. [ADR 0034](decisions/0034-equipment-deadlines.md).


## 28.12.2026 · ADR 0035
saveCatalogModel, saveCatalogService, saveShipmentTracking, readNotifications, setNotificationCategories; optional docxUrl в saveTemplate, уведомления и каталог в авторизованных проекциях. См. [ADR 0035](decisions/0035-notifications-catalog-logistics-docx.md).
