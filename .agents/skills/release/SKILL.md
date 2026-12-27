---
name: release
description: Выпуск версии BounceWave на GitHub Pages. Применяй, когда пользователь просит выпустить версию, сделать релиз или опубликовать игру («сделаем релиз», «выкатывай»). Обнови версию через PR, поставь тег vX.Y.Z, проследи за публикацией и проверь сайт.
---

# Выпуск версии

Публикацию запускает отправка тега `v*` (`.github/workflows/deploy.yml`). Версия в теге
должна совпадать с версией в `package.json`, иначе проверка прервёт выпуск.
Отправка изменений в `main` сама по себе игру не публикует.

## 1. Подготовка

- Выполни `git fetch origin --tags`. Проверь, что рабочее дерево чистое и `main` совпадает с `origin/main`.
- Покажи изменения с прошлого тега командой `git log --no-merges --format='%h %s' <last-tag>..origin/main`.
- Предложи номер по правилам семантического версионирования. Новые функции повышают
  вторую часть номера, одни исправления — третью, несовместимость сохранений или
  управления — первую. Согласуй номер с пользователем, поскольку релиз получат все игроки.

## 2. Обновление версии через PR

```sh
git switch -c release/vX.Y.Z
npm version X.Y.Z --no-git-tag-version   # Обновляет package.json и package-lock.json
npm test
git commit -am "Release X.Y.Z"           # В описании кратко перечисли изменения для игроков с прошлого выпуска
```

Для отправки ветки `release/vX.Y.Z` и ссылки на PR следуй разделу «Git» в
[руководстве проекта](../../../AGENTS.md). Перечисли изменения в описании PR.
Дождись слияния.

## 3. Тег

```sh
git fetch origin --tags && git switch main && git merge --ff-only origin/main
node -p "require('./package.json').version"   # Должно получиться X.Y.Z
git tag -a vX.Y.Z <merge-commit> -m "BounceWave X.Y.Z"
```

Отправка тега публикует игру для всех. Выполняй `git push origin vX.Y.Z` только
с разрешения пользователя. Если доступа к GitHub нет, передай пользователю команду.

## 4. Контроль публикации

Проверь запуск и задания в GitHub Actions. Публичный API доступен и без токена.

```sh
curl -s "https://api.github.com/repos/goldinites/bouncewave/actions/runs?branch=vX.Y.Z&per_page=1"
curl -s "https://api.github.com/repos/goldinites/bouncewave/actions/runs/<id>/jobs"
```

Проверяй состояние фоновой командой до статуса `completed`. Сообщи результат каждого
задания и укажи шаги с ошибками. Если окружение отклоняет `deploy`, в настройках
GitHub (Settings → Environments) для `github-pages` нужно правило, разрешающее теги `v*`.

## 5. Проверка сайта

Проверь, что `curl -s https://goldinites.github.io/bouncewave/` получает ответ 200
и страница ссылается на новый `assets/index-*.js`. Уточни, что установленная PWA
подхватит обновление при следующем запуске. Предложи пользователю создать страницу
релиза на GitHub для этого тега. На публикацию игры она не влияет.
