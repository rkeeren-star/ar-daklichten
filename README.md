# Daklicht in AR (prototype)

Web-app waarmee klanten van glas123.nl een daklicht kiezen (product, maat, glas, profielkleur, hout)
en het met augmented reality in hun eigen plafond zien. Geen installatie nodig: de klant opent een link.

## Wat werkt waar

| Apparaat | Wat de klant ziet |
|---|---|
| Android (Chrome) | Echte AR via WebXR. Richt op het plafond; lukt dat niet, richt op de vloer recht onder de plek, het daklicht komt dan op de ingestelde plafondhoogte. Draaien, verplaatsen en product/maat/glas wisselen kan live. |
| iPhone/iPad (Safari) | AR Quick Look. Het daklicht verschijnt op 2,60 m boven de vloer; met een vinger verschuiven en dan omhoog kijken. Safari kan geen plafond herkennen, dus dit is minder precies dan Android. |
| Desktop | 3D-voorbeeldkamer met het gekozen daklicht (slepen om rond te kijken). |

AR werkt alleen via **https**.

## Ontwikkelen

```bash
npm install
npm run dev      # lokale server
npm run build    # statische site in dist/
```

`dist/` is een statische site: upload die map naar elke https-host (Netlify, Vercel, GitHub Pages, of de eigen server van glas123.nl).

## Code

- `src/catalog.js` – productcatalogus (voorlopige data op basis van glas123.nl, december 2026)
- `src/skylight.js` – bouwt het 3D-model van het daklicht per vorm (platdakraam, lessenaar, zadel, schild)
- `src/preview.js` – 3D-voorbeeldkamer
- `src/main.js` – UI, WebXR-sessie (Android) en USDZ-export voor Quick Look (iPhone)

De modellen zijn parametrisch (gegenereerd uit maat en vorm). Zodra glas123 CAD/3D-modellen aanlevert,
kunnen die per product worden ingeladen.
