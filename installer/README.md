# ex[3] Installer — Inno Setup

Single `.exe` that lays the ex[3] skin over an existing or a fresh fb2k x64
install. No unpacking logic inside the installer — payload is pre-staged files.

## Что скачать (единственная внешняя зависимость)

| Tool | Where | Notes |
|---|---|---|
| **Inno Setup 6/7** | https://jrsoftware.org/isdl.php → `innosetup-*.exe` (~5 MB) | Free. Ставит `iscc.exe` (CLI-компилятор) + `Compil32.exe` (IDE). Установлена 7.1.1 per-user: `%LOCALAPPDATA%\Programs\Inno Setup 7\ISCC.exe` |

Всё остальное — локально из репо, ничего скачивать не надо:

- компоненты уже разложены в `_portable/profile/user-components-x64/` (6 шт)
- скин — `skin/`
- готовый layout — `config/configuration/foo_ui_columns.dll.cfg`

fb2k сам не бандлим (редистрибуция запрещена) — при отсутствии инсталлер
показывает инструкцию «скачать x64 с foobar2000.org/download».

## Структура папки

```
installer/
  README.md            — этот файл
  stage-payload.ps1    — собирает payload/ из источников репо
  ex3.iss              — Inno Setup script (компилируется → out/ex3-setup.exe)
  components/          — исходные .fb2k-component (UI-only; бинари
                         gitignored, manifest.json для CI-скачивания)
  payload/             — staged files (gitignored, собирается скриптом)
    user-components-x64/   foo_ui_columns, foo_spider_monkey_panel,
                           foo_openhacks_mod (custom build)
                           — audio stack НЕ входит (нужен только для
                           ASIO/DSD-вывода, ставится вручную)
    ex3/                   main.js, strings.json, assets, panel stubs
    configuration/         foo_ui_columns.dll.cfg  (готовый CUI layout)
    theme.fth              (опционально — CUI theme)
  out/                 — ex3-setup.exe (gitignored)
```

## Что надо создать

### 1. `stage-payload.ps1` (создан)

Копирует payload из источников. Источники:

| Source | → Payload |
|---|---|
| `_portable/profile/user-components-x64/{cui,smp,openhacks_mod}` | `payload/user-components-x64/` |
| `skin/*` | `payload/ex3/` |
| `config/configuration/foo_ui_columns.dll.cfg` | `payload/configuration/` |
| `config/theme.fth` | `payload/` (опционально) |

Фолбэк: если `_portable` нет (CI / чистый клон) — стейджится из
`components/*.fb2k-component` через Expand-Archive (учтены три layout'а
zip: dll в корне, `x64/`, `<name>/`). `foo_openhacks_mod` — наш custom
build (`_build/` → `components/` архив).

### 2. `ex3.iss` — РЕАЛИЗОВАН, ПРОВЕРЕН (portable-прогон ok)

Бэкап+файлы+lang отработали (Setup Log: robocopy rc=1, lang=ru).
Строка-ловушка для будущего: Inno НЕ срезает `;`-комментарии в конце
строки директив — они попадают в значение (была ошибка BadDirName32).
`Char`-параметры (GetDateTimeString seps) не принимают `''`.

Секции (факт):

```
[Setup]
AppName=ex3 skin for foobar2000
AppVerName=ex3
OutputDir=out, OutputBaseFilename=ex3-setup
Compression=lzma2/max, SolidCompression=yes
DisableProgramGroupPage=yes, DisableDirPage=по режиму
Uninstallable=no            ; это overlay, а не приложение

[Files]  — только payload → <profile>:
  payload\user-components-x64\*  → {code:ProfileDir}\user-components-x64\
  payload\ex3\*                  → {code:ProfileDir}\ex3\
  payload\configuration\*        → {code:ProfileDir}\configuration\
  payload\theme.fth              → {code:ProfileDir}\

[Code]  — минимум, всё в паре функций:
  ProfileDir():    HKLM64/HKCU Uninstall\foobar2000 → InstallLocation;
                   portable → <exe>\profile, standard → %APPDATA%\foobar2000-v2
  InitializeSetup: найти fb2k; если нет — спросить путь (или выйти с hint'ом
                   установить fb2k x64)
  CurStepChanged:  перед ssInstall — бэкап <profile>\configuration →
                   configuration.bak-yyyymmdd-hhmm (режим "over existing");
                   после ssInstall — записать <profile>\ex3_lang.txt:
                   GetSystemUILanguage → ru/other → 'ru'/'en'
  NextButtonClick: страница выбора режима — авто-detect по реестру:
                   - found installed x64  → %APPDATA%\foobar2000-v2
                   - found portable (foobar2000.exe + profile\ рядом) → туда
                   - not found            → browse folder / abort
```

Подводные камни Inno 7 (уже обойдены в скрипте):
- `TInputDirWizardPage.Add(prompt)` — один параметр (v6 имела 3)
- Нет `GetSystemUILanguage`/`DirectoryCopy` — external kernel32 +
  robocopy для бэкапа
- `DefaultDirName` обязателен даже с DisableDirPage=yes — заглушка

### 3. `.gitignore` — добавлено

```
installer/payload/
installer/out/
```

### 4. Build-шаг (рабочий)

```
installer\stage-payload.ps1
& "$LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe" installer\ex3.iss
```

## Решённые вопросы

- **fb2k должен стоять заранее** — инсталлер его не несёт (редистрибуция
  fb2k запрещена). Детект реестр → ручной browse; если не найден —
  страница с инструкцией «скачать x64 с foobar2000.org/download, запустить
  один раз».
- **x86-защита**: PE-заголовок `foobar2000.exe` читается напрямую,
  `0x8664` = x64 — 32-битную сборку отвергаем.
- **Компоненты по выбору** ([Components]): `core` (фикс: skin + cui + smp +
  openhacks), `layout` (готовый CUI layout + theme.fth).
- **Детект существующих**: после выбора папки fb2k сканируется
  `user-components-x64` — найденные cui/smp/openhacks показываются в
  ReadyMemo («Existing components») и просто перезаписываются свежими.
  **Стоковый UIHacks** (foo_uihacks) конфликтует с openhacks — при
  обнаружении MsgBox «будет удалён» (Cancel = отмена), удаление через
  [InstallDelete]. OpenHacks ставится всегда (в core). Audio-стек
  (asio+dsd, sacd, dsd_processor) из инсталлера УБРАН — скину не нужен,
  ставится вручную (архивы с официальных источников) для ASIO/DSD-вывода.
- **Чужой профиль**: настройки юзера не трогаем. `layout` применяет только
  `foo_ui_columns.dll.cfg` (+theme) с бэкапом `configuration\ → .bak-<дата>`;
  `config.sqlite` в payload не идёт вообще. Снял галку layout — настраивает
  вручную по README.

## Open issues

- **UI-module selection** (CUI vs DUI) живёт в sqlite cfg blob — поверх
  существующего профиля юзер выбирает Columns UI сам; подсказка показана
  на странице выбора папки fb2k. fresh-профиль fb2k спросит при первом запуске.
- **Language selection page** — добавить выбор языка в wizard позже, когда
  все ресурсы скина будут определены (сейчас lang авто-детектится из
  `GetUserDefaultUILanguage` → `ex3_lang.txt`; переопределяется в скине
  через rail middle-click).
- **ASIOProxyInstall-*.exe** — freeware, не бандлим; ставится вручную
  вместе с asio+dsd для ASIO-вывода (см. ../LICENSES.md).
- **Лицензии**: freeware-компоненты (asio+dsd) в бандле — verify перед
  публичным релизом; альтернатива — download-at-install
  (`LICENSES.md` в корне, вариант B).

## Release pipeline — GitHub Actions

`.github/workflows/release.yml` (windows-latest), триггеры: тег `v*` или
workflow_dispatch с ручным вводом версии:

1. `winget install JRSoftware.InnoSetup.7` (silent)
2. версия = тег без `v` (или input) → `APPVER` env
3. `fetch-components.ps1` — качает отсутствующие архивы по прямым URL из
   `installer/components/manifest.json` (cui — reupen/columns_ui releases,
   smp — dima-lur/spider-monkey-panel-x64 releases; `foo_openhacks_mod`
   закоммичен в репо как исключение — наш custom build, 86 KB, внешнего
   источника нет)
4. `build.ps1 -Version $APPVER` → ISCC с `/DAPPVER` (в `ex3.iss` стоит
   `#ifndef APPVER` fallback = 0.7)
5. artifact `ex3-setup` всегда; на теге — GitHub Release с
   `ex3-setup-v<x.y.z>.exe` + auto release notes (softprops/action-gh-release)

Локально то же самое: `installer/build.ps1 -Version 0.7`.

## Корень репо

- `LICENSE` — MIT (наш код: skin, тулзы, патчи)
- `LICENSES.md` — таблица лицензий компонентов + правила редистрибуции
- `contrib/` — dev-скрипты (deploy-skin, install-components, save/load-profile, patch-openhacks-cui), см. `contrib/README.md`.
