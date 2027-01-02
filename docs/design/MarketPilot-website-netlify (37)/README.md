# MarketPilot demo: landing page, login, business setup, dashboard and Brand Brain

A static site with no build step. Upload this folder to Netlify as it is.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole landing page in Monsoon Calm: content, styles and interactions. It works on desktop and phones, in dark and light mode. |
| `login/index.html` | The log in or sign up page at `/login/`: phone number with OTP (SMS or WhatsApp), Google, English/हिंदी switch, and the rotating product tour. It follows the light or dark mode the visitor picked on the landing page. |
| `setup/index.html` | The business setup at `/setup/`, which opens after login when you tap "Set up my shop". It covers all four paths (online business, offline shop, creator, agency): how customers buy, links, reading the website, "Is this you?" with editing, products, voice, goals, picking a plan and the finish screen. It also has the no-website path and a light/dark switch. |
| `favicon.svg` | The browser-tab icon (a paper plane on yellow). |
| `og-image.png` | The 1200×630 preview image shown when the link is shared on WhatsApp, LinkedIn, X and similar apps. |
| `netlify.toml` | Netlify settings: publish this folder, redirects `/login` and `/signup` to the login page and `/setup` to the setup, security headers and caching. |

## Deploy on Netlify

**Quickest (drag and drop):**
1. Unzip this folder.
2. Go to app.netlify.com, open **Sites**, and drag the unzipped folder onto the "Deploy manually" area.
3. Netlify gives you a live link in a few seconds.

**From a Git repository:** put these files at the root of the repo, connect it in Netlify, leave the build command empty, and set the publish directory to `.`.

## Demo script (about 5 minutes)

1. Open the site and tap **Get started**.
2. Enter any 10-digit mobile number, tap **Send code**, then type any 6 digits.
3. Tap **Set up my shop**.
4. Pick **A business**. On "How do customers buy", keep **On my website** ticked to see the website path, or untick it to see the offline-shop path.
5. Paste any link (for example `chumeshwarclothes.in`), add a social link if you like, and tap the main button. The page reads it, then shows **Is this you?** Try **Edit** on any row.
6. Continue through voice and goals to the plan step. The recommended plan is picked based on your answers (Growth if you chose an ad budget, Starter if not, Agency for agencies). Try Monthly / Yearly and "Compare all features".
7. Tap "Continue with …" to reach the finish screen. "Decide later" also goes there, without a plan.
8. Tap **Demo: try another business type** at the bottom to run the creator or agency path, or tap "I don't have a website or page" on the link screen to show the manual path.

Everything is sample data, and nothing is saved to a server. "Save and exit" returns to the landing page. "Go to my workspace" opens the app home screen (see below). "Connect Instagram and Facebook" shows a short note, because that screen is not designed yet.

## The full journey

Landing page → **Get started** → log in (any number, any code) → **Set up my shop** → setup, including the plan step → **Go to my workspace** → home screen (the bento dashboard by default) → **Brand Brain** → avatar or menu → **Settings** to switch the home screen design.

## The app pages (after setup)

| Address | What it is |
|---|---|
| `/app/` | Opens the home screen picked in Settings. **Option A · Bento is the default.** |
| `/app/bento/` | Home · Option A · Bento (default). Option A rebuilt as a bento grid. Desktop and phone. |
| `/app/a/` | Home · Option A, Command centre (the earlier layout). Desktop and phone. |
| `/app/b/` | Home · Option B, Week planner. Desktop only; phones get the bento dashboard. |
| `/app/c/` | Home · Option C, Focus inbox. Desktop only; phones get the bento dashboard. |
| `/app/brand/` | Brand Brain: 12 sections, inline editing, drafts to accept, logo upload, products and competitors panels. |
| `/app/create/` | Create: post ideas for today and this week, the new image form, style references and your images. Reels tab with the new reel form and your reels. |
| `/app/reel/` | Reel flow: `?s=ideas` pick an idea, then storyboard (`?s=story`), pictures, clips and the finished reel. Clickable from start to end. |
| `/app/settings/` | Settings, with a **temporary** "Home screen design" switch between all four, plus light/dark. |

How to get around:
- "Go to my workspace" on the setup finish screen opens `/app/` (the bento dashboard unless another is picked).
- Once setup is finished, logging in again shows "Go to my workspace" instead of "Set up my shop".
- In every option, the Brand Brain links open `/app/brand/`. In the bento dashboard that is "Complete profile" and the "Next best step" card.
- Settings is in the menu (desktop) and behind the avatar in the top bar (all sizes). Home in the brand page goes back to whichever design is picked.
- The home screen choice and light/dark mode are saved in the browser only. Remove the switch from Settings once one design is chosen.
- Create, Calendar, Library, Analytics and Top up are not designed yet, so those links do nothing.

## Before going public

- **Links:** "Sign in" and every "Get started" button open `/login/`. The MarketPilot logo on the login page goes back to the landing page. The social icons and footer links still point to placeholders (`#privacy` and so on); replace them with real URLs.
- **Login is a working demo, not real sign-in:** no SMS, WhatsApp or Google message is sent. A yellow "Demo" tag on the page says so. Any 10-digit number and any 6-digit code work, and "Continue with Google" signs in a pretend Google account. Signed-in accounts are remembered in this browser only, so the next visit opens "Welcome back"; "Manage saved accounts" removes them. Your developers connect the real OTP provider and Google sign-in.
- **Legal pages:** Privacy, Terms, Refunds and Grievance officer pages are needed. Payment gateways such as Razorpay check for them.
- **Pricing:** prices are the indicative ones from the Scope of Work (section 22.3) and need sign-off.
- **Samples:** every shop, post and number on the page is a sample, and the footer says so. Update that note when real content goes in.
- **Share image:** after deploying, change `/og-image.png` in the `<head>` of `index.html` to the full address (for example `https://your-site.netlify.app/og-image.png`). Some apps only show previews for full image addresses.

## How it works

The page content is pre-rendered into `index.html`, so it shows immediately and search engines can read it. A small script, included in the file, then brings in the animation, the Approve demo, the business-type and language switches, the steps, the autonomy lever, the pricing toggle, the plan calculator and the FAQ.

The page opens in light mode with the Monsoon Calm colors. The palette button in the navbar opens an Appearance panel where visitors can switch between Light and Dark and pick a color theme: Monsoon Calm, Neel, Terracotta or Blue City. Their choices are remembered on that device. Fonts load from Google Fonts: Bricolage Grotesque, Noto Sans and Noto Sans Devanagari.

## Language (English / Hindi)

- Every page loads `/i18n.js`. The choice is saved in `localStorage` as `mp-lang` (`en` or `hi`) and applies on every page.
- Switch it from the language button: landing header and footer, login and setup top bar, app header (desktop), the account menu (phone) and Settings → Language.
- Any element with `data-mp-lang` opens the language menu. `data-mp-lang-label` shows the current language name.
- Demo only: `i18n.js` swaps the English UI text for Hindi from a dictionary (`window.MP_DICT_HI`) plus a few number/date patterns. For production, move the strings to proper translation keys. Business content (post captions, product names, generated ideas) is left in the language it was written in.
- Hindi type uses Anek Devanagari and Noto Sans Devanagari from `/fonts/`, matched to the product's Anek Latin and Noto Sans.
- To add a language: add it to the `LANGS` list in `i18n.js` and supply its dictionary.

## Motion
Popups, sheets, the Copilot panel, menus and the reel sticky bar animate in and out (150–240 ms).
Only `opacity` and `transform` are animated, so the browser runs them on the GPU with no relayout.
Enter animations are plain CSS. Exit animations come from a small script appended to `/i18n.js` that briefly shows a faded copy of the closing panel (`.mp-ghost`).
People who turn on "reduce motion" in their device settings get no animation.
In the real app, a framework transition (e.g. Framer Motion / CSS transition groups) can replace the exit script using the same timings.


## Website with the app included
Landing page, login, setup and the full app under /app/, so every link works
without setting any addresses. The standalone app is a separate zip.
