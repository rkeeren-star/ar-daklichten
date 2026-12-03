# Daklicht AR – iPhone-app (eerste versie)

Native iPhone-app (SwiftUI + RealityKit) naast de web-versie. Voordelen ten opzichte van Quick Look:

- **Plafond wordt herkend** (ARKit, met LiDAR op Pro-modellen) en het daklicht komt er precies in.
- **Plafondhoogte wordt automatisch gemeten** zodra vloer en plafond herkend zijn.
- **Echt "gat" in het plafond**: een onzichtbaar occlusievlak verbergt alles boven het plafond,
  zodat je alleen door de opening de schacht, het glas en de lucht ziet.
- **Draaien gaat de goede kant op**, ook als je omhoog kijkt; verschuiven met één vinger langs het plafond.
- Zelfde catalogus, huisstijl (glas123) en offerteformulier (demo) als de web-versie.

## Bouwen op de Mac

Nodig: Xcode 16 of nieuwer, een iPhone met iOS 17+ (AR werkt niet in de simulator).

```bash
brew install xcodegen          # eenmalig
cd ios
xcodegen generate
open Daklicht.xcodeproj
```

In Xcode: kies bij *Signing & Capabilities* je eigen team (gratis Apple ID werkt om op je eigen iPhone te testen),
sluit de iPhone aan, kies hem als doel en druk op **Run** (⌘R).
De eerste keer moet je op de iPhone de ontwikkelaar vertrouwen:
*Instellingen → Algemeen → VPN en apparaatbeheer*, en *Ontwikkelaarsmodus* aanzetten.

## Bestanden

- `Sources/Catalog.swift` – producten, kleuren, hout, glas (gelijk aan de web-versie)
- `Sources/SkylightBuilder.swift` – 3D-model per vorm, occlusie van het plafond, lucht- en houttextuur
- `Sources/ARViewContainer.swift` – AR-sessie, plafond/vloer-herkenning, automatische hoogtemeting, gebaren
- `Sources/ContentView.swift` – schermen en keuzes
- `Sources/QuoteView.swift` – offerteformulier (demo, verstuurt nog niets)

Deze code is geschreven zonder dat hij al gecompileerd is; de eerste build kan nog kleine fouten geven
die we samen oplossen.
