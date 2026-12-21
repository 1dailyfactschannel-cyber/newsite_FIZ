# Архитектура Портал сервиса
Изолированное приложение apps/service-portal; общий контракт packages/contracts, HTTP через packages/api-client, UI через packages/ui (кроме ядра). Общее описание: ../ARCHITECTURE.md.

Межфронтовые переходы: общий Switcher/PageLink (packages/ui/navigation.tsx), полная загрузка целевого entrypoint, без вызова RSC-маршрутизатора.

0.2: Список, создание и редактирование инженеров, график и загрузка; передача производителю снимает назначение. См. ../decisions/0003-personal-demo.md.


## 17 декабря 2026 · Единая заявка

Редактор инженеров вынесен в packages/ui/engineers для повторного использования. Привязка инженера к центру и ограничения по открытым работам сохранены.

Общий выбор viewport в app/layout.tsx и packages/ui/viewport-mode.tsx (ADR 0012).
