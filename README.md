# Kinetix Media website

Static, multi-page website for Kinetix Media. No framework, no npm install, no database.
Fast to load and can be hosted anywhere (Hostinger, Vercel, Netlify, cPanel, S3).

## Build

```bash
node build.js            # production build -> dist/   (clean URLs like /services/)
node build.js --preview  # local preview    -> preview/ (open preview/index.html in a browser)
```

Requires Node.js 18+. Upload the contents of `dist/` to your web host.

## Before launch: fill these in `src/data/site.js`

| Setting | What to put |
|---|---|
| `email` | Public email (currently `kinetixsmedia@gmail.com`) |
| `phone` | Public phone number (optional) |
| `whatsapp` | WhatsApp number, digits only with country code (currently set). Powers every "Connect on WhatsApp" link |
| `formEndpoint` | A form service URL so enquiries reach your inbox: e.g. Formspree (`https://formspree.io/f/xxxx`) or Web3Forms (`https://api.web3forms.com/submit` + `web3formsKey`). Until set, the form opens a pre-filled WhatsApp message (or email) so no lead is lost |
| `social.facebook`, `social.linkedin` | Company page URLs |
| `founders[].photo` | Put photos in `src/assets/img/founders/` and set e.g. `'founders/rahul-rathod.jpg'` (portrait, about 800×840) |
| `founders[].linkedin` | Founder LinkedIn URLs |
| `testimonials`, `clients` | Only genuine, approved feedback and logos. Sections show a tasteful placeholder while empty |

## Content files

- `src/data/services.js`: 6 services (overview, benefits, deliverables, FAQs)
- `src/data/industries.js`: 6 industry landing pages (hospitality and real estate are featured)
- `src/data/posts.js`: Insights articles. Add an object to publish a new article
- `src/data/work.js`: portfolio / case studies. Only real, approved work
- `src/assets/css/styles.css`: design system (colours, type, components)
- `src/assets/js/main.js`: navigation, animations, hero 3D canvas, filters, form

## SEO included

Unique titles and descriptions, canonical URLs, Open Graph tags, JSON-LD (Organization, Service, FAQPage,
BlogPosting, BreadcrumbList, Person), `sitemap.xml`, `robots.txt`, and a 404 page.
After launch: verify the domain in Google Search Console and submit `/sitemap.xml`.

## Domain note

Pages use `https://kinetixsmedia.com` for canonical links (change `url` in `site.js` if the live domain differs).
