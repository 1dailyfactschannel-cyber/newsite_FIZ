# Архитектура Портал сервиса
Изолированное приложение apps/service-portal; общий контракт packages/contracts, HTTP через packages/api-client, UI через packages/ui (кроме ядра). Общее описание: ../ARCHITECTURE.md.

Межфронтовые переходы: общий Switcher/PageLink (packages/ui/navigation.tsx), полная загрузка целевого entrypoint, без вызова RSC-маршрутизатора.

0.2: Список, создание и редактирование инженеров, график и загрузка; передача производителю снимает назначение. См. ../decisions/0003-personal-demo.md.
