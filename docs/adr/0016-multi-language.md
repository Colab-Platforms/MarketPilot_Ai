# ADR 0016: Multi-language support (interface language and content language)

Status: accepted, 2026-12-07. Pilot (Settings screen) built.

## Context
Owners should be able to use the whole product in their language, and the posts we write should come out in the language their customers read. The design prototype (`docs/design/MarketPilot-netlify`) swaps English strings for Hindi at runtime with one dictionary. That is fine for a demo, but it cannot handle plurals, dynamic text, type checking or translator context, and it joins two different things: the language of the screen and the language of the posts.

The reel tasks already separate the second one (`ReelLanguage`, English, Hindi, Hinglish), but captions and ideas did not use it.

## Decision
Language is four separate things:

| Layer | Decided by | Mechanism |
|---|---|---|
| Interface language | the user (`user.locale`) | message catalogs |
| Content language | the brand (`brand.languages`, first is the main one) | a `language` input on AI tasks |
| Copilot reply language | the user's interface language; drafts use the content language | system prompt line |
| Formatting | the locale | `Intl` for dates, numbers, ₹ |

- **Launch languages:** English (source) and Hindi. Marathi and Gujarati later; each is a catalog, a font and an eval set.
- **Hinglish** is a content language only (Hindi in Latin script), stored as `hi-Latn`. It is never an interface language.
- **Interface:** `next-intl` (App Router, server components) with JSON catalogs per language and feature namespace. No locale in the URL inside the app; the locale comes from a cookie, then `user.locale`, then `Accept-Language`. Only the public landing page gets locale paths. English is the source; CI fails when a language lacks a key or a placeholder differs. A lint rule (`eslint-plugin-i18next`, no literal strings) stops new hardcoded text. Components in `packages/ui` take text as props.
- **API:** errors, notifications and statuses return codes, never display text. The web app maps codes to catalog keys. Emails and WhatsApp templates render from server catalogs using the recipient's locale.
- **AI:** prompts stay in English. Every writing task takes a `ContentLanguage` and adds `contentLanguageRule(language)` to its prompt (`modules/ai/tasks/shared/language-rule.ts`). Structured keys and enums stay English; only audience-facing strings change language. Brand and product names are kept as given. Text inside generated images is overlaid by our own rendering, not drawn by the image model, because image models garble Indic scripts.
- **Memory:** examples and learned preferences carry their language, and retrieval prefers the target language.

## Done
- `ContentLanguage` and `contentLanguageFromCode` in `packages/contracts`; `caption.generate` and the daily ideas prompt take a `language`. Ideas and reels read the brand language through the same function, so Hinglish (`hi-Latn`, now in the language picker) and Hindi are no longer folded into English.
- `user.locale` (default `en`), `PATCH /auth/locale`, and `locale` in the auth context.
- Fonts need no work: the app shell already loads Noto Sans Devanagari through `next/font`.
- Options and questions that live in `packages/contracts` (business categories, tones, objectives, onboarding questions) are translated by their stable value or id in the `onboarding` catalog, and the English label in contracts is the fallback. A new question or option therefore never breaks a Hindi screen; it shows in English until it is translated. Contract validation messages are mapped to catalog keys in `onboarding-text.ts`. The longer-term fix is for the API to return error codes (see Decision).
- Before an account exists the language lives in the `mp-locale` cookie. With no cookie, the browser's `Accept-Language` is the default (first supported language listed, else English) and nothing is stored. A switcher on the sign-in pages writes the cookie. Registration sends the language and the account stores it in `user.locale`; for Google sign-in the web app passes `?locale=` to the API, which holds it in a short-lived cookie until the callback and applies it only to a new account. A returning user keeps their saved language.
- `next-intl` without locale routing: the `mp-locale` cookie picks the language (`apps/web/src/i18n/request.ts`). Catalogs live in `apps/web/src/messages/{en,hi}/<namespace>.json`; the Hindi catalog is typed as the English one, so a missing key fails the build. The Settings screen and its language picker are the pilot. A signed-in user's saved language overrides the cookie on a new device.

## Not done yet
- Migrate the other screens, one namespace each. Done so far: the app shell (sidebar, top bar, account menu, credits, notifications, copilot button), Settings, Home, onboarding and the sign-in, register and verify-email pages, Calendar, Create (images and reels), Library, the copilot panel (the copilot also gets the app language as `ui_language` and uses it when the owner's message shows none), and most of Brand profile (page, sections, field rows, products and services, website-scan panel). Profile field labels, helper text and options still come from contracts in English; `useFieldText` looks them up in the `brand` catalog by field key, so adding `fieldLabels`, `fieldHelpers` and `fieldOptions` entries translates them without code changes. Daily idea cards (title, hook, format, reason) are written in the workspace owner's app language, while the on-image headline stays in the brand's content language and the brief stays English for the image model. Occasion names and notes (`upcomingOccasions` in contracts) and API error messages still show in English. Not done: competitors and the learned-preferences list on Brand profile, the website-scan review table (`features/scan`), and Analytics (deferred). Add the `eslint-plugin-i18next` no-literal-string rule once the first few screens are done, so it can be turned on without hundreds of existing violations.
- A CI check that placeholders (`{name}`) match between catalogs.
- Only English and Hindi are decoded as content languages; Marathi, Gujarati and the other picker languages are still written as English by ideas and reels.
- Ideas titles and hooks are shown to the owner in English; they should follow the screen language.
- Language on the copilot, and a language check on model output with one retry.
- Because the root layout reads the cookie, every page is rendered per request. If the public landing page needs static rendering, move it to its own route group with its own locale handling.

## Consequences
- One prompt set to maintain, not one per language. Quality still differs by language, so each writing task needs a small evaluation set per language before a language is offered.
- A new dependency (`next-intl`) and a build-time check on catalogs.
- Hindi text runs longer than English; screens must be tested with long strings at 360 px.
