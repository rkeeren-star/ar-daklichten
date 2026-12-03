import SwiftUI

// Productcatalogus, gelijk aan src/catalog.js van de web-versie (voorlopige data op basis van glas123.nl).

enum Shape: String { case flat, lessenaar, zadel, schild }

struct ProfileColor: Identifiable, Hashable {
    let id: String
    let label: String
    let rgb: (Double, Double, Double)
    static func == (a: Self, b: Self) -> Bool { a.id == b.id }
    func hash(into h: inout Hasher) { h.combine(id) }
    var color: Color { Color(red: rgb.0, green: rgb.1, blue: rgb.2) }
    var uiColor: UIColor { UIColor(red: rgb.0, green: rgb.1, blue: rgb.2, alpha: 1) }
}

struct Wood: Identifiable, Hashable {
    let id: String
    let label: String
    let base: UIColor
    let grain: UIColor
}

struct GlassType: Identifiable, Hashable {
    let id: String
    let label: String
}

struct Product: Identifiable, Hashable {
    let id: String
    let name: String
    let tagline: String
    let url: String
    let shape: Shape
    let pitch: Double
    let sizes: [SizeCM]
    let defaultSize: SizeCM
    let glass: [String]
    let profiles: [String]?
    let woods: [String]?
}

struct SizeCM: Hashable {
    let w: Double
    let d: Double
    var label: String { "\(Self.fmt(w)) × \(Self.fmt(d)) cm" }
    static func fmt(_ v: Double) -> String {
        v.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(v)) : String(format: "%.1f", v).replacingOccurrences(of: ".", with: ",")
    }
}

enum Catalog {
    static let profiles: [String: ProfileColor] = [
        "antraciet": ProfileColor(id: "antraciet", label: "Antraciet (RAL 7016)", rgb: (0.22, 0.24, 0.26)),
        "zwart": ProfileColor(id: "zwart", label: "Zwart (RAL 9005)", rgb: (0.055, 0.055, 0.063)),
        "wit": ProfileColor(id: "wit", label: "Wit (RAL 9010)", rgb: (0.945, 0.925, 0.882)),
    ]

    static let woods: [String: Wood] = [
        "douglas": Wood(id: "douglas", label: "Douglas", base: UIColor(red: 0.79, green: 0.55, blue: 0.35, alpha: 1), grain: UIColor(red: 0.61, green: 0.38, blue: 0.21, alpha: 1)),
        "grenen": Wood(id: "grenen", label: "Grenen", base: UIColor(red: 0.89, green: 0.77, blue: 0.56, alpha: 1), grain: UIColor(red: 0.72, green: 0.57, blue: 0.35, alpha: 1)),
        "mahonie": Wood(id: "mahonie", label: "Mahonie", base: UIColor(red: 0.54, green: 0.29, blue: 0.2, alpha: 1), grain: UIColor(red: 0.37, green: 0.17, blue: 0.11, alpha: 1)),
    ]

    static let glass: [String: GlassType] = [
        "helder": GlassType(id: "helder", label: "Helder"),
        "zonwerend": GlassType(id: "zonwerend", label: "Zonwerend"),
        "mat": GlassType(id: "mat", label: "Mat / satijn"),
    ]

    static let products: [Product] = [
        Product(id: "platdakraam", name: "Platdakraam DeLuxe", tagline: "Strak vlak glas met zwart geëmailleerde rand",
                url: "https://www.glas123.nl/platdakraam-op-maat/", shape: .flat, pitch: 0,
                sizes: [.init(w: 60, d: 60), .init(w: 80, d: 80), .init(w: 100, d: 100), .init(w: 100, d: 150), .init(w: 150, d: 150), .init(w: 200, d: 120), .init(w: 280, d: 150)],
                defaultSize: .init(w: 100, d: 100), glass: ["helder", "zonwerend"], profiles: nil, woods: nil),
        Product(id: "daklicht-douglas", name: "Daklicht Douglas", tagline: "Lessenaarsvorm, houten kozijn met aluminium profielen",
                url: "https://www.glas123.nl/douglas-daklicht/", shape: .lessenaar, pitch: 5,
                sizes: [.init(w: 76.2, d: 75), .init(w: 76.2, d: 100), .init(w: 76.2, d: 125), .init(w: 76.2, d: 150), .init(w: 125, d: 75), .init(w: 125, d: 100), .init(w: 175, d: 75), .init(w: 175, d: 100), .init(w: 225, d: 75), .init(w: 225, d: 100)],
                defaultSize: .init(w: 125, d: 100), glass: ["helder", "zonwerend", "mat"], profiles: ["antraciet", "zwart", "wit"], woods: ["douglas"]),
        Product(id: "lessenaarsdak", name: "Lessenaarsdak op maat", tagline: "Lichtstraat met één hellend glasvlak",
                url: "https://www.glas123.nl/lessenaarsdak-op-maat/", shape: .lessenaar, pitch: 10,
                sizes: [.init(w: 100, d: 100), .init(w: 200, d: 100), .init(w: 300, d: 120), .init(w: 400, d: 150)],
                defaultSize: .init(w: 200, d: 100), glass: ["helder", "zonwerend", "mat"], profiles: ["antraciet", "zwart", "wit"], woods: ["douglas", "grenen", "mahonie"]),
        Product(id: "zadeldak", name: "Zadeldak op maat", tagline: "Lichtstraat met nok in het midden",
                url: "https://www.glas123.nl/zadeldak-op-maat/", shape: .zadel, pitch: 10,
                sizes: [.init(w: 150, d: 100), .init(w: 250, d: 100), .init(w: 300, d: 150), .init(w: 400, d: 150), .init(w: 500, d: 200)],
                defaultSize: .init(w: 300, d: 150), glass: ["helder", "zonwerend", "mat"], profiles: ["antraciet", "zwart", "wit"], woods: ["douglas", "grenen", "mahonie"]),
        Product(id: "schilddak", name: "Schilddak", tagline: "Lichtstraat met vier hellende vlakken",
                url: "https://www.glas123.nl/douglas-schilddak-ongeisoleerd/", shape: .schild, pitch: 15,
                sizes: [.init(w: 100, d: 100), .init(w: 150, d: 100), .init(w: 200, d: 150), .init(w: 300, d: 150), .init(w: 400, d: 200)],
                defaultSize: .init(w: 200, d: 150), glass: ["helder", "zonwerend", "mat"], profiles: ["antraciet", "zwart", "wit"], woods: ["douglas", "grenen"]),
    ]
}

/// De keuze van de klant.
struct SkylightConfig: Equatable {
    var product: Product
    var size: SizeCM
    var glass: String
    var profile: String
    var wood: String

    static func defaults(for p: Product) -> SkylightConfig {
        SkylightConfig(product: p, size: p.defaultSize, glass: p.glass[0],
                       profile: p.profiles?.first ?? "antraciet", wood: p.woods?.first ?? "douglas")
    }

    /// Zorgt dat glas/profiel/hout geldig zijn voor het product.
    mutating func normalize() {
        if !product.glass.contains(glass) { glass = product.glass[0] }
        if let pr = product.profiles, !pr.contains(profile) { profile = pr[0] }
        if let wo = product.woods, !wo.contains(wood) { wood = wo[0] }
    }

    var summary: [(String, String)] {
        var rows: [(String, String)] = [
            ("Product", product.name),
            ("Maat (gatmaat)", size.label),
            ("Glas", Catalog.glass[glass]?.label ?? glass),
        ]
        if product.profiles != nil { rows.append(("Profielkleur", Catalog.profiles[profile]?.label ?? profile)) }
        if product.woods != nil { rows.append(("Hout", Catalog.woods[wood]?.label ?? wood)) }
        return rows
    }
}

enum Brand {
    static let accent = Color(red: 0.784, green: 0.478, blue: 0.184)   // #c87a2f
    static let ink = Color(red: 0.1, green: 0.1, blue: 0.1)
    static let soft = Color(red: 0.914, green: 0.914, blue: 0.898)    // #e9e9e5
}
