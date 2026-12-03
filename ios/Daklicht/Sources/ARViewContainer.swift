import SwiftUI
import RealityKit
import ARKit
import Combine

struct ARViewContainer: UIViewRepresentable {
    @ObservedObject var model: AppModel

    func makeCoordinator() -> ARCoordinator { ARCoordinator(model: model) }

    func makeUIView(context: Context) -> ARView {
        let arView = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
        context.coordinator.attach(to: arView)
        return arView
    }

    func updateUIView(_ uiView: ARView, context: Context) {}
}

final class ARCoordinator: NSObject {
    let model: AppModel
    weak var arView: ARView?

    private let anchor = AnchorEntity(world: .zero)
    private var skylight: Entity?
    private let reticle: ModelEntity = {
        var m = UnlitMaterial(color: UIColor(white: 1, alpha: 0.9))
        m.blending = .transparent(opacity: .init(floatLiteral: 0.85))
        return ModelEntity(mesh: .generatePlane(width: 0.22, depth: 0.22, cornerRadius: 0.11), materials: [m])
    }()
    private let reticleAnchor = AnchorEntity(world: .zero)

    private var subscriptions = Set<AnyCancellable>()
    private var updateSub: Cancellable?

    /// Positie en draaiing van het daklicht.
    private var position = SIMD3<Float>(0, 0, 0)
    private var yaw: Float = 0
    private var userYaw: Float = 0
    private var hasTarget = false
    private var lastPanPoint: SIMD3<Float>?

    init(model: AppModel) {
        self.model = model
        super.init()
    }

    func attach(to arView: ARView) {
        self.arView = arView

        let config = ARWorldTrackingConfiguration()
        config.planeDetection = [.horizontal]
        config.environmentTexturing = .automatic
        if ARWorldTrackingConfiguration.supportsSceneReconstruction(.meshWithClassification) {
            // LiDAR: betere en snellere plafond- en vloerherkenning.
            // Let op: GEEN scene-occlusie aanzetten, anders verbergt het echte plafond de schacht.
            config.sceneReconstruction = .meshWithClassification
        }
        arView.session.run(config)
        arView.renderOptions.insert(.disableMotionBlur)

        arView.scene.addAnchor(anchor)
        arView.scene.addAnchor(reticleAnchor)
        reticleAnchor.addChild(reticle)
        anchor.isEnabled = false

        rebuild()
        model.$config
            .dropFirst()
            .receive(on: RunLoop.main)
            .sink { [weak self] _ in self?.rebuild() }
            .store(in: &subscriptions)
        model.$ceilingHeight
            .dropFirst()
            .receive(on: RunLoop.main)
            .sink { [weak self] h in self?.applyHeightChange(Float(h)) }
            .store(in: &subscriptions)

        updateSub = arView.scene.subscribe(to: SceneEvents.Update.self) { [weak self] _ in
            self?.onFrame()
        }

        let tap = UITapGestureRecognizer(target: self, action: #selector(onTap(_:)))
        let pan = UIPanGestureRecognizer(target: self, action: #selector(onPan(_:)))
        pan.maximumNumberOfTouches = 1
        let rot = UIRotationGestureRecognizer(target: self, action: #selector(onRotate(_:)))
        arView.addGestureRecognizer(tap)
        arView.addGestureRecognizer(pan)
        arView.addGestureRecognizer(rot)

        model.placeAction = { [weak self] in self?.place() }
        model.resetAction = { [weak self] in self?.unplace() }
    }

    private func rebuild() {
        skylight?.removeFromParent()
        let e = SkylightBuilder.build(model.config)
        anchor.addChild(e)
        skylight = e
    }

    // MARK: - Richten (voor plaatsing)

    private var floorPoint: SIMD3<Float>?

    private func onFrame() {
        guard let arView else { return }
        updateMeasuredCeiling()
        guard model.phase != .placed else { return }

        let center = CGPoint(x: arView.bounds.midX, y: arView.bounds.midY)
        let hit = arView.raycast(from: center, allowing: .existingPlaneGeometry, alignment: .horizontal).first
            ?? arView.raycast(from: center, allowing: .estimatedPlane, alignment: .horizontal).first
        guard let hit else {
            reticle.isEnabled = false
            if !hasTarget { setPhase(.searching) }
            return
        }
        let p = SIMD3<Float>(hit.worldTransform.columns.3.x, hit.worldTransform.columns.3.y, hit.worldTransform.columns.3.z)
        let cam = arView.cameraTransform
        let camPos = cam.translation

        // Richting: lange kant dwars op de kijkrichting
        let fwd = -SIMD3<Float>(cam.matrix.columns.2.x, 0, cam.matrix.columns.2.z)
        if simd_length(fwd) > 0.01 {
            let f = simd_normalize(fwd)
            yaw = atan2(-f.x, -f.z)
        }

        reticle.isEnabled = true
        if p.y > camPos.y + 0.15 {
            // plafond
            reticleAnchor.transform = Transform(scale: .one, rotation: simd_quatf(angle: .pi, axis: [1, 0, 0]), translation: p - [0, 0.01, 0])
            floorPoint = nil
            position = p
            setPhase(.aiming(.ceiling))
        } else {
            // vloer (of tafel): daklicht op plafondhoogte erboven
            reticleAnchor.transform = Transform(scale: .one, rotation: simd_quatf(), translation: p + [0, 0.005, 0])
            floorPoint = p
            position = p + [0, Float(model.ceilingHeight), 0]
            setPhase(.aiming(.floor))
        }
        hasTarget = true
        applyTransform()
        anchor.isEnabled = true
    }

    /// Met LiDAR herkent ARKit het plafond en de vloer als vlakken: dan meten we de hoogte automatisch.
    private func updateMeasuredCeiling() {
        guard let frame = arView?.session.currentFrame else { return }
        var ceilingY: Float?
        var floorY: Float?
        for case let plane as ARPlaneAnchor in frame.anchors {
            let y = plane.transform.columns.3.y
            switch plane.classification {
            case .ceiling: ceilingY = max(ceilingY ?? -.infinity, y)
            case .floor: floorY = min(floorY ?? .infinity, y)
            default: break
            }
        }
        if let c = ceilingY, let f = floorY, c - f > 1.8, c - f < 6 {
            let h = (Double(c - f) * 100).rounded() / 100
            if !model.ceilingMeasured || abs(h - model.ceilingHeight) > 0.02 {
                model.ceilingMeasured = true
                model.ceilingHeight = h
            }
        }
    }

    private func setPhase(_ p: PlacementPhase) {
        if model.phase != p { model.phase = p }
    }

    private func applyTransform() {
        anchor.transform = Transform(scale: .one, rotation: simd_quatf(angle: yaw + userYaw, axis: [0, 1, 0]), translation: position)
    }

    private func applyHeightChange(_ h: Float) {
        guard let fp = floorPoint else { return }
        position.y = fp.y + h
        applyTransform()
    }

    // MARK: - Plaatsen en gebaren

    func place() {
        guard hasTarget else { return }
        model.phase = .placed
        reticle.isEnabled = false
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }

    func unplace() {
        model.phase = .searching
        hasTarget = false
    }

    @objc private func onTap(_ g: UITapGestureRecognizer) {
        if model.phase != .placed { place() }
    }

    /// Verschuiven: snijpunt van de vingerstraal met het horizontale vlak op plafondhoogte.
    @objc private func onPan(_ g: UIPanGestureRecognizer) {
        guard model.phase == .placed, let arView else { return }
        let pt = g.location(in: arView)
        guard let ray = arView.ray(through: pt), abs(ray.direction.y) > 0.05 else { return }
        let t = (position.y - ray.origin.y) / ray.direction.y
        guard t > 0, t < 20 else { return }
        let hit = ray.origin + ray.direction * t
        switch g.state {
        case .began:
            lastPanPoint = hit
        case .changed:
            if let last = lastPanPoint {
                position.x += hit.x - last.x
                position.z += hit.z - last.z
                if floorPoint != nil {
                    floorPoint!.x = position.x
                    floorPoint!.z = position.z
                }
                applyTransform()
            }
            lastPanPoint = hit
        default:
            lastPanPoint = nil
        }
    }

    /// Draaien met twee vingers. Kijk je omhoog naar het daklicht, dan moet de draairichting
    /// omgekeerd worden ten opzichte van bovenaf; zo draait het daklicht met je vingers mee.
    @objc private func onRotate(_ g: UIRotationGestureRecognizer) {
        guard let arView else { return }
        let lookingUp = -arView.cameraTransform.matrix.columns.2.y > 0
        let sign: Float = lookingUp ? 1 : -1
        userYaw += sign * Float(g.rotation)
        g.rotation = 0
        applyTransform()
    }
}
