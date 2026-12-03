import RealityKit
import UIKit
import simd

// Bouwt het 3D-model van een daklicht, gezien van binnenuit.
//
// Lokaal assenstelsel:  oorsprong = midden van de opening in het plafond,
// +Y = omhoog (het dak in), X/Z = breedte/diepte. Eenheden: meters.
//
// Het echte plafond rond de opening wordt "weggesneden" met een OcclusionMaterial:
// een onzichtbaar vlak met een gat erin. Alles boven het plafond is daardoor alleen
// door de opening te zien, net als bij een echt daklicht.

enum SkylightBuilder {
    static let shaftPlaster: Float = 0.30
    static let woodBand: Float = 0.14
    static let flatUpstand: Float = 0.45
    static let plaster = UIColor(red: 0.953, green: 0.945, blue: 0.925, alpha: 1)

    static func build(_ cfg: SkylightConfig) -> Entity {
        let root = Entity()
        let w = Float(cfg.size.w / 100)
        let d = Float(cfg.size.d / 100)
        let p = cfg.product

        // 1. Onzichtbaar plafond met gat (occlusie)
        if let occ = ringMesh(outerW: 30, outerD: 30, innerW: w, innerD: d, doubleSided: true) {
            root.addChild(ModelEntity(mesh: occ, materials: [OcclusionMaterial()]))
        }

        // 2. Afwerkrand net onder het plafond
        if let trim = ringMesh(outerW: w + 0.04, outerD: d + 0.04, innerW: w, innerD: d, doubleSided: false) {
            let e = ModelEntity(mesh: trim, materials: [pbr(plaster, roughness: 0.95)])
            e.position.y = -0.004
            root.addChild(e)
        }

        // 3. Schacht en kozijn
        var base: Float
        var profileMat: PhysicallyBasedMaterial?
        if p.shape == .flat {
            addWalls(to: root, w: w, d: d, y0: 0, h: flatUpstand, material: pbr(plaster, roughness: 0.95))
            base = flatUpstand
        } else {
            addWalls(to: root, w: w, d: d, y0: 0, h: shaftPlaster, material: pbr(plaster, roughness: 0.95))
            var woodMat = pbr(.white, roughness: 0.7)
            if let wood = Catalog.woods[cfg.wood], let tex = woodTexture(wood) {
                woodMat.baseColor = .init(tint: .white, texture: .init(tex))
            }
            addWalls(to: root, w: w, d: d, y0: shaftPlaster, h: woodBand, material: woodMat)
            base = shaftPlaster + woodBand
            let pc = Catalog.profiles[cfg.profile]?.uiColor ?? .darkGray
            var pm = pbr(pc, roughness: 0.45)
            pm.metallic = .init(floatLiteral: 0.5)
            profileMat = pm
        }

        // 4. Glas
        let roof = roofPolygons(shape: p.shape, w: w, d: d, b: base, pitchDeg: Float(p.pitch))
        let inside = SIMD3<Float>(0, base - 1, 0)
        if let glassMesh = polygonMesh(roof.polys, inside: inside) {
            root.addChild(ModelEntity(mesh: glassMesh, materials: [glassMaterial(cfg.glass)]))
        }

        if p.shape == .flat {
            // zwart geëmailleerde rand: van binnen ~2,5 cm zichtbaar
            if let enamel = ringMesh(outerW: w, outerD: d, innerW: max(0.05, w - 0.05), innerD: max(0.05, d - 0.05), doubleSided: false) {
                let e = ModelEntity(mesh: enamel, materials: [pbr(UIColor(white: 0.04, alpha: 1), roughness: 0.3)])
                e.position.y = base - 0.002
                root.addChild(e)
            }
        } else if let pm = profileMat {
            var edges: [(SIMD3<Float>, SIMD3<Float>)] = []
            for poly in roof.polys {
                for i in 0..<poly.count { edges.append((poly[i], poly[(i + 1) % poly.count])) }
            }
            for (a, b) in edges + roof.rafters where simd_distance(a, b) > 0.01 {
                root.addChild(bar(from: a, to: b, thickness: 0.05, material: pm))
            }
        }

        // 5. Lucht: groot vlak boven het daklicht, alleen door de opening zichtbaar
        if let sky = skyTexture() {
            var m = UnlitMaterial()
            m.color = .init(tint: .white, texture: .init(sky))
            let plane = ModelEntity(mesh: .generatePlane(width: 40, depth: 40), materials: [m])
            plane.orientation = simd_quatf(angle: .pi, axis: [1, 0, 0]) // naar beneden gericht
            plane.position.y = roof.top + 4
            root.addChild(plane)
        }

        return root
    }

    // MARK: - Materialen

    static func pbr(_ color: UIColor, roughness: Float) -> PhysicallyBasedMaterial {
        var m = PhysicallyBasedMaterial()
        m.baseColor = .init(tint: color)
        m.roughness = .init(floatLiteral: roughness)
        m.metallic = .init(floatLiteral: 0)
        m.faceCulling = .none
        return m
    }

    static func glassMaterial(_ type: String) -> PhysicallyBasedMaterial {
        var m = PhysicallyBasedMaterial()
        m.faceCulling = .none
        switch type {
        case "mat":
            m.baseColor = .init(tint: .white)
            m.roughness = .init(floatLiteral: 0.9)
            m.emissiveColor = .init(color: UIColor(white: 0.95, alpha: 1))
            m.emissiveIntensity = 0.6
            m.blending = .transparent(opacity: .init(floatLiteral: 0.9))
        case "zonwerend":
            m.baseColor = .init(tint: UIColor(red: 0.36, green: 0.46, blue: 0.52, alpha: 1))
            m.roughness = .init(floatLiteral: 0.08)
            m.metallic = .init(floatLiteral: 0.4)
            m.blending = .transparent(opacity: .init(floatLiteral: 0.55))
        default:
            m.baseColor = .init(tint: UIColor(red: 0.85, green: 0.93, blue: 0.96, alpha: 1))
            m.roughness = .init(floatLiteral: 0.05)
            m.metallic = .init(floatLiteral: 0.1)
            m.blending = .transparent(opacity: .init(floatLiteral: 0.15))
        }
        return m
    }

    // MARK: - Geometrie

    /// Vier wanden van de schacht.
    static func addWalls(to root: Entity, w: Float, d: Float, y0: Float, h: Float, material: Material) {
        let y1 = y0 + h
        let c: [SIMD3<Float>] = [[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, 0, d / 2], [-w / 2, 0, d / 2]]
        var polys: [[SIMD3<Float>]] = []
        for i in 0..<4 {
            let a = c[i], b = c[(i + 1) % 4]
            polys.append([[a.x, y0, a.z], [b.x, y0, b.z], [b.x, y1, b.z], [a.x, y1, a.z]])
        }
        if let mesh = polygonMesh(polys, inside: [0, y0 + h / 2, 0], uvScale: 1.6) {
            root.addChild(ModelEntity(mesh: mesh, materials: [material]))
        }
    }

    struct Roof {
        var polys: [[SIMD3<Float>]]
        var rafters: [(SIMD3<Float>, SIMD3<Float>)]
        var top: Float
    }

    static func roofPolygons(shape: Shape, w: Float, d: Float, b: Float, pitchDeg: Float) -> Roof {
        let t = tan(pitchDeg * .pi / 180)
        switch shape {
        case .flat:
            return Roof(polys: [[[-w / 2, b, -d / 2], [w / 2, b, -d / 2], [w / 2, b, d / 2], [-w / 2, b, d / 2]]], rafters: [], top: b)
        case .lessenaar:
            let y1 = b + d * t
            let polys: [[SIMD3<Float>]] = [
                [[-w / 2, b, -d / 2], [w / 2, b, -d / 2], [w / 2, y1, d / 2], [-w / 2, y1, d / 2]],
                [[-w / 2, b, -d / 2], [-w / 2, b, d / 2], [-w / 2, y1, d / 2]],
                [[w / 2, b, -d / 2], [w / 2, b, d / 2], [w / 2, y1, d / 2]],
                [[-w / 2, b, d / 2], [w / 2, b, d / 2], [w / 2, y1, d / 2], [-w / 2, y1, d / 2]],
            ]
            var rafters: [(SIMD3<Float>, SIMD3<Float>)] = []
            let n = max(1, Int((w / 0.9).rounded()))
            if n > 1 {
                for i in 1..<n {
                    let x = -w / 2 + w * Float(i) / Float(n)
                    rafters.append(([x, b, -d / 2], [x, y1, d / 2]))
                }
            }
            return Roof(polys: polys, rafters: rafters, top: y1)
        case .zadel, .schild:
            let swap = d > w
            let L = swap ? d : w
            let S = swap ? w : d
            let h = (S / 2) * t
            let r: Float = shape == .schild ? max(0, (L - S) / 2) : L / 2
            func P(_ x: Float, _ y: Float, _ z: Float) -> SIMD3<Float> { swap ? [z, y, x] : [x, y, z] }
            let polys: [[SIMD3<Float>]] = [
                [P(-L / 2, b, -S / 2), P(L / 2, b, -S / 2), P(r, b + h, 0), P(-r, b + h, 0)],
                [P(-L / 2, b, S / 2), P(-r, b + h, 0), P(r, b + h, 0), P(L / 2, b, S / 2)],
                [P(-L / 2, b, -S / 2), P(-r, b + h, 0), P(-L / 2, b, S / 2)],
                [P(L / 2, b, -S / 2), P(r, b + h, 0), P(L / 2, b, S / 2)],
            ]
            var rafters: [(SIMD3<Float>, SIMD3<Float>)] = []
            if r > 0.05 {
                rafters.append((P(-r, b + h, 0), P(r, b + h, 0)))
                let n = max(1, Int((2 * r / 0.9).rounded()))
                if n > 1 {
                    for i in 1..<n {
                        let x = -r + 2 * r * Float(i) / Float(n)
                        rafters.append((P(x, b, -S / 2), P(x, b + h, 0)))
                        rafters.append((P(x, b, S / 2), P(x, b + h, 0)))
                    }
                }
            }
            return Roof(polys: polys, rafters: rafters, top: b + h)
        }
    }

    /// Maakt een mesh van convexe polygonen. Normalen wijzen naar het punt `inside` (naar de kijker).
    static func polygonMesh(_ polys: [[SIMD3<Float>]], inside: SIMD3<Float>, uvScale: Float = 1) -> MeshResource? {
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var uvs: [SIMD2<Float>] = []
        for poly in polys where poly.count >= 3 {
            for i in 1..<(poly.count - 1) {
                let a = poly[0]
                var b = poly[i], c = poly[i + 1]
                var n = simd_cross(b - a, c - a)
                if simd_length_squared(n) < 1e-10 { continue }
                let centroid = (a + b + c) / 3
                if simd_dot(n, inside - centroid) < 0 { swap(&b, &c); n = -n }
                n = simd_normalize(n)
                for v in [a, b, c] {
                    positions.append(v)
                    normals.append(n)
                    // eenvoudige projectie voor textuur
                    let u = abs(n.x) > abs(n.z) ? v.z : v.x
                    uvs.append(SIMD2(u * uvScale, v.y * uvScale * 4))
                }
            }
        }
        guard !positions.isEmpty else { return nil }
        var desc = MeshDescriptor(name: "poly")
        desc.positions = MeshBuffers.Positions(positions)
        desc.normals = MeshBuffers.Normals(normals)
        desc.textureCoordinates = MeshBuffers.TextureCoordinates(uvs)
        desc.primitives = .triangles((0..<UInt32(positions.count)).map { $0 })
        return try? MeshResource.generate(from: [desc])
    }

    /// Rechthoekige ring in het XZ-vlak (y = 0), zichtbaar van onderaf.
    /// `doubleSided` voegt ook naar boven gerichte driehoeken toe (voor de occluder).
    static func ringMesh(outerW: Float, outerD: Float, innerW: Float, innerD: Float, doubleSided: Bool) -> MeshResource? {
        let o: [SIMD3<Float>] = [[-outerW / 2, 0, -outerD / 2], [outerW / 2, 0, -outerD / 2], [outerW / 2, 0, outerD / 2], [-outerW / 2, 0, outerD / 2]]
        let i: [SIMD3<Float>] = [[-innerW / 2, 0, -innerD / 2], [innerW / 2, 0, -innerD / 2], [innerW / 2, 0, innerD / 2], [-innerW / 2, 0, innerD / 2]]
        var polys: [[SIMD3<Float>]] = []
        for k in 0..<4 {
            let k2 = (k + 1) % 4
            polys.append([o[k], o[k2], i[k2], i[k]])
        }
        guard doubleSided else { return polygonMesh(polys, inside: [0, -1, 0]) }
        var positions: [SIMD3<Float>] = []
        for poly in polys {
            for t in 1..<(poly.count - 1) {
                let a = poly[0], b = poly[t], c = poly[t + 1]
                positions += [a, b, c, a, c, b]
            }
        }
        var desc = MeshDescriptor(name: "ring")
        desc.positions = MeshBuffers.Positions(positions)
        desc.primitives = .triangles((0..<UInt32(positions.count)).map { $0 })
        return try? MeshResource.generate(from: [desc])
    }

    static func bar(from a: SIMD3<Float>, to b: SIMD3<Float>, thickness: Float, material: Material) -> ModelEntity {
        let len = simd_distance(a, b)
        let e = ModelEntity(mesh: .generateBox(size: [len + thickness, thickness, thickness]), materials: [material])
        e.position = (a + b) / 2
        let dir = simd_normalize(b - a)
        e.orientation = simd_quatf(from: [1, 0, 0], to: dir)
        return e
    }

    // MARK: - Texturen (worden in code getekend, geen afbeeldingsbestanden nodig)

    private static var skyCache: TextureResource?
    private static var woodCache: [String: TextureResource] = [:]

    static func skyTexture() -> TextureResource? {
        if let c = skyCache { return c }
        let size = CGSize(width: 1024, height: 1024)
        let img = UIGraphicsImageRenderer(size: size).image { ctx in
            let cg = ctx.cgContext
            let colors = [UIColor(red: 0.18, green: 0.44, blue: 0.77, alpha: 1).cgColor,
                          UIColor(red: 0.37, green: 0.61, blue: 0.88, alpha: 1).cgColor,
                          UIColor(red: 0.81, green: 0.89, blue: 0.96, alpha: 1).cgColor] as CFArray
            if let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 0.6, 1]) {
                // radiaal: zenit (midden) dieper blauw, naar de randen lichter
                cg.drawRadialGradient(grad, startCenter: CGPoint(x: 512, y: 512), startRadius: 0,
                                      endCenter: CGPoint(x: 512, y: 512), endRadius: 724, options: [.drawsAfterEndLocation])
            }
            var seed: UInt64 = 42
            func rnd() -> CGFloat { seed = seed &* 6364136223846793005 &+ 1442695040888963407; return CGFloat(seed >> 33) / CGFloat(1 << 31) }
            for _ in 0..<40 {
                let cx = rnd() * 1024, cy = rnd() * 1024, r = 25 + rnd() * 60
                for _ in 0..<6 {
                    let x = cx + (rnd() - 0.5) * r * 1.6, y = cy + (rnd() - 0.5) * r * 0.6
                    let rr = r * (0.4 + rnd() * 0.6)
                    let cols = [UIColor(white: 1, alpha: 0.85).cgColor, UIColor(white: 1, alpha: 0).cgColor] as CFArray
                    if let g = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: cols, locations: [0, 1]) {
                        cg.drawRadialGradient(g, startCenter: CGPoint(x: x, y: y), startRadius: 0, endCenter: CGPoint(x: x, y: y), endRadius: rr, options: [])
                    }
                }
            }
        }
        guard let cgImage = img.cgImage else { return nil }
        skyCache = try? TextureResource.generate(from: cgImage, options: .init(semantic: .color))
        return skyCache
    }

    static func woodTexture(_ wood: Wood) -> TextureResource? {
        if let c = woodCache[wood.id] { return c }
        let size = CGSize(width: 256, height: 256)
        let img = UIGraphicsImageRenderer(size: size).image { ctx in
            let cg = ctx.cgContext
            wood.base.setFill()
            cg.fill(CGRect(origin: .zero, size: size))
            var seed: UInt64 = 7
            func rnd() -> CGFloat { seed = seed &* 6364136223846793005 &+ 1442695040888963407; return CGFloat(seed >> 33) / CGFloat(1 << 31) }
            for i in 0..<70 {
                let y = rnd() * 256
                cg.setStrokeColor(wood.grain.withAlphaComponent(0.08 + rnd() * 0.22).cgColor)
                cg.setLineWidth(0.5 + rnd() * 2.5)
                cg.move(to: CGPoint(x: 0, y: y))
                var x: CGFloat = 0
                while x <= 256 {
                    cg.addLine(to: CGPoint(x: x, y: y + sin(x / 40 + CGFloat(i)) * 3 * rnd()))
                    x += 16
                }
                cg.strokePath()
            }
        }
        guard let cgImage = img.cgImage else { return nil }
        let tex = try? TextureResource.generate(from: cgImage, options: .init(semantic: .color))
        woodCache[wood.id] = tex
        return tex
    }
}
