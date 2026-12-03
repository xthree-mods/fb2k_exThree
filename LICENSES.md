# LICENSES — что можно редистрибутить в открытом репо / релизе

Статусы: **verify** = проверить перед публичным релизом; последнее слово —
поле `license`/readme внутри каждого `.fb2k-component` и сайт автора.

| Поставляется в payload | Что это | Лицензия | Можно в релиз? |
|---|---|---|---|
| `foo_ui_columns` | Columns UI (reupen) | **BSD-3**, open source — github.com/reupen/columns_ui | ✅ да |
| `foo_spider_monkey_panel` | SMP (TheQwertiest / marc2k3 fork) | Пермиссивная, open source; внутри mozjs (**MPL-2.0**) | ✅ verify — отметить MPL в атрибуциях |
| `foo_openhacks_mod` | наш custom build (simear2004/foo_openhacks_mod + локальные патчи) | Похоже на permissive — **verify upstream license** | ⚠️ verify; наши патчи — наши |
| ~~`foo_out_asio+dsd`~~ | ASIO+DSD output | freeware — **из payload убран**, ставится вручную | — |
| ~~`foo_input_sacd`~~ | SACD decoder | GPL — **из payload убран** | — |
| ~~`foo_dsd_processor`~~ | PCM→DSD DSP | **из payload убран** | — |
| `ASIOProxyInstall-*.exe` | ASIO driver proxy (G. van Venrooij) | Freeware | ❌ не bundle'им — опц. checkbox → внешний exe или ссылка |
| `foobar2000` | сам плеер | **Freeware, Peter Pawlowski — redistribution запрещён** | ❌ НИКОГДА не bundle'им — только детект + ссылка |
| `_XIII WMP/` | xthree.wms, арт | Third-party art | ❌ уже gitignored — в релиз не попадает |

## Рекомендации для открытого репо

1. **НЕ коммитить бинари компонентов и сам fb2k.** `.fb2k-component` —
   это zip; в гитхистории они жирные и лицензионно спорные. Вместо этого:
   `components.manifest.json` (URL + version + sha256) → CI качает на
   билд-тайме. Архивы скачиваются по манифесту.
2. **Релиз-ассет** = `ex3-setup.exe` с бандленными компонентами — это
   технически редистрибуция. Безопасный путь:
   - **Вариант A (сейчас)**: бандлим всё, README дисклеймер «компоненты
     принадлежат авторам, см. LICENSES».
   - **Вариант B (чище)**: инсталлер качает компоненты с официальных
     источников во время установки (Inno Download Plugin / [Code] +
     temp download). Тогда релиз = ~1 MB, лицензий касаемся минимально.
   - Решено: audio-стек (asio+dsd, sacd, dsd_processor) в payload НЕ
     идёт — ставится вручную; в бандле только open-source (cui, smp,
     openhacks_mod).
3. **Наш код** (`skin/main.js`, тулзы, патчи openhacks): лицензия репо —
   MIT или Unlicense; файл `LICENSE` в корень.
4. **Атрибуция**: в корневом README — секция Third-party с таблицей
   выше + ссылка на Xthree (дизайн-референс; сам .wms не шипим).
