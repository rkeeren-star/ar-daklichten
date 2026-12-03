import SwiftUI

enum PlacementPhase: Equatable {
    case searching          // nog geen vlak gevonden
    case aiming(Surface)    // daklicht volgt het richtpunt
    case placed             // vastgezet; verschuiven en draaien met gebaren
}

enum Surface: Equatable { case ceiling, floor }

final class AppModel: ObservableObject {
    @Published var config = SkylightConfig.defaults(for: Catalog.products[0])
    @Published var phase: PlacementPhase = .searching
    /// Plafondhoogte die gebruikt wordt als we via de vloer plaatsen.
    @Published var ceilingHeight: Double = 2.6
    /// true als de hoogte automatisch is gemeten (plafond én vloer herkend).
    @Published var ceilingMeasured = false
    @Published var showQuote = false
    @Published var showPanel = false

    /// Wordt door de AR-coördinator gezet zodat de knoppen er acties naartoe kunnen sturen.
    var placeAction: (() -> Void)?
    var resetAction: (() -> Void)?

    func select(_ product: Product) {
        guard product.id != config.product.id else { return }
        config = SkylightConfig.defaults(for: product)
    }

    var statusText: String {
        switch phase {
        case .searching:
            return "Beweeg je iPhone rustig en richt op het plafond waar het daklicht moet komen."
        case .aiming(.ceiling):
            return "Plafond gevonden. Tik op het scherm of op \u{201C}Plaats hier\u{201D}."
        case .aiming(.floor):
            let h = String(format: "%.2f", ceilingHeight).replacingOccurrences(of: ".", with: ",")
            return ceilingMeasured
                ? "Vloer gevonden, plafond gemeten op \(h) m. Tik om te plaatsen."
                : "Vloer gevonden. Het daklicht komt \(h) m hierboven. Richt op het plafond voor een exacte meting."
        case .placed:
            return "Geplaatst. Sleep met één vinger om te verschuiven, draai met twee vingers."
        }
    }
}
