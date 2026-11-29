# Utshav Katuwal — portfolio

A static, single-page portfolio in semantic HTML, modern CSS and vanilla JavaScript ES modules.
There are **no runtime dependencies**. The hero network is drawn with raw WebGL.

## Read this first: merging with your existing project

This was written without access to `utshav-3d-portfolio` on your computer. It is a fresh build
that follows the same folder layout, not an edit of your files. **Unpack it into a new folder**,
compare, and only then replace anything.

Not used here, although your project has them: **Three.js, GSAP and Lenis**. They could not be
installed where this was built.

| Planned tool         | What does the job here                                  |
| -------------------- | ------------------------------------------------------- |
| Three.js             | `js/globe/` (raw WebGL)                                 |
| GSAP / ScrollTrigger | CSS animation, Web Animations API, IntersectionObserver |
| Lenis                | Native scrolling with `scroll-behavior: smooth`         |

The globe keeps your layer names (`GlobeCore`, `NodeLayer`, `EdgeLayer`, `PulseSystem`,
`InteractionManager`), so it can be compared module by module with your Three.js version.

## Run it

Needs Node 20 or newer.

```bash
npm run dev        # serves the source at http://localhost:5173 (no install needed)

npm install        # needed once, for the build
npm run build      # writes dist/
npm run preview    # serves dist/
```

`npm run dev:vite` is included for your Vite setup. **It has not been tested**, because Vite was
not available. The tested paths are `dev`, `build` (esbuild, tested with 0.28.2) and `preview`.
`npm install` itself was not run, and no lock file is included.

Opening `index.html` directly from disk will not work: ES modules need a server.

## Layout

```
index.html            All page content (readable without JavaScript)
css/style.css         Design tokens, layout, responsive and motion rules
js/config.js          Contact, gallery and profile settings  ← edit this
js/data/gallery.js    Gallery images                         ← edit this
js/main.js            Starts each module independently
js/scene.js           Chooses WebGL globe or SVG fallback
js/globe/             Graph generation, WebGL layers, input, fallback
js/{navigation,animations,skills,projects,gallery,contact}.js
js/utils/             DOM and motion-preference helpers
assets/fonts/         Source Sans 3 and Anonymous Pro (SIL OFL, licences included)
public/               Icons, social image, manifest, robots, sitemap
scripts/              Dev server and build
```

## Configuration

There are no environment variables for the site. (`PORT` changes the local server port and
`ESBUILD_PATH` can point the build at a specific esbuild.)

| Setting (`js/config.js`)    | Empty / default behaviour                                  |
| --------------------------- | ---------------------------------------------------------- |
| `contact.email`             | No email link is shown                                     |
| `contact.formEndpoint`      | With an email: form opens a mail draft. Without: form says it cannot send and offers to copy the message |
| `gallery.showEmptySlots`    | `true`: unfilled photo slots show as "Photo coming soon". `false`: hides them |
| `gallery.hideWhenEmpty`     | With nothing to show: `false` shows a note, `true` removes the section and nav link |

### Receive messages by email (Formspree)

1. Sign up at formspree.io with the address that should receive messages, and verify it.
2. Create a form and copy its link (`https://formspree.io/f/...`).
3. In that form's settings, turn reCAPTCHA off; with the default reCAPTCHA on, background
   submissions like this one are rejected.
4. Paste the link into `formEndpoint` in `js/config.js`.
5. `npm run dev`, send yourself a test message, and check the inbox and spam folder.

The free plan allowed 50 submissions a month when checked on 29 November 2026. The link is meant
to be public. Never add your password or a secret API key to the site.

### Add your six photos

Copy each file into `public/gallery/`, then type its name into `file` in `js/data/gallery.js`
and rewrite its `alt` text. Frames crop photos to fit. Set `showEmptySlots: false` before
publishing if some slots are still empty.

**Form endpoint contract:** accepts `POST` with JSON `{ name, email, message }`, answers 2xx only
when the message was accepted, and allows your domain through CORS. Validate, rate-limit and
filter spam on the server too; browser checks and the hidden trap field are not protection.
Never put a secret key in this front-end code.

Strip location metadata from photos before publishing them.

**Editing content:** text lives in `index.html`. For a new project, copy an `<article class="project">`
block and set `data-tags` (`systems`, `services`, `repo`).

## Globe behaviour

- Drag rotates; hover (or tap) shows a node and its fewest-hop route to the root node.
- Left and right arrow keys rotate it when focused; up and down still scroll.
- There is no wheel listener, so wheel and Ctrl/Cmd + wheel act as the browser normally would.
  Browser page zoom still scales the whole page, globe included. The camera never moves.
- Touch: vertical swipes scroll and pinch zooms the page; only sideways swipes rotate.
- Stops rendering when hidden or off screen; static under reduced motion.
- Fewer nodes, lower pixel ratio and about 30 fps on small or touch screens.
- Shows an SVG drawing if WebGL is missing or its context is lost.
- It is an illustration. It shows no real network or threat data.

## Deploying to utshavkatuwal.com.np

Nothing has been deployed.

1. Fill in `js/config.js` and work through `TO-CONFIRM.md`.
2. `npm install && npm run build`
3. Upload the **contents of `dist/`** to the web root of any static host. If you let a host build
   it, use build command `npm run build` and output folder `dist`.
4. Point the domain's DNS at the host as its instructions describe, and turn on HTTPS.
5. Suggested response headers (set them at the host, then check the console):

```
Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self' https://formspree.io; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

If you use a form service other than Formspree, change `connect-src` to match. These headers have
not been tested on a host. Cache `/assets/*` for a long time (names are hashed); keep
`index.html` short-lived.

The canonical URL, Open Graph tags, `robots.txt` and `sitemap.xml` already use
`https://utshavkatuwal.com.np/`. No analytics or tracking is included.

`public/og-image.png` is a picture of the hero; regenerate it if the headline changes.
