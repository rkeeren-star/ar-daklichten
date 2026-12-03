import SwiftUI

@main
struct DaklichtApp: App {
    var body: some Scene {
        WindowGroup { ContentView() }
    }
}

struct ContentView: View {
    @StateObject private var model = AppModel()

    var body: some View {
        ZStack {
            ARViewContainer(model: model)
                .ignoresSafeArea()

            VStack(spacing: 10) {
                HStack(alignment: .top) {
                    logoBadge
                    Spacer()
                }
                if model.phase != .placed {
                    statusPill.transition(.opacity)
                }
                Spacer()
                bottomBar
            }
            .padding(.horizontal, 14)
            .animation(.easeInOut(duration: 0.25), value: model.phase)
        }
        // Keuzemenu: schuift omhoog over het AR-beeld en is weg te vegen.
        .sheet(isPresented: $model.showPanel) {
            ChoicesView(model: model)
                .presentationDetents([.height(330), .large])
                .presentationDragIndicator(.visible)
                .presentationBackgroundInteraction(.enabled(upThrough: .height(330)))
                .presentationCornerRadius(0)
        }
        .sheet(isPresented: $model.showQuote) {
            QuoteView(config: model.config, ceilingHeight: model.ceilingHeight)
        }
        .tint(Brand.accent)
    }

    // MARK: - Zwevende elementen

    private var logoBadge: some View {
        Group {
            if let logo = UIImage(named: "logo-glas123") {
                Image(uiImage: logo).resizable().scaledToFit().frame(height: 16)
            } else {
                Text("GLAS123.NL").font(.caption.weight(.heavy))
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 7)
        .background(Color.white.opacity(0.92))
    }

    private var statusPill: some View {
        Text(model.statusText)
            .font(.footnote)
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(Color.black.opacity(0.65))
    }

    /// Eén compacte balk: huidige keuze (opent het menu), plaatsen, offerte.
    private var bottomBar: some View {
        HStack(spacing: 10) {
            Button { model.showPanel = true } label: {
                HStack(spacing: 8) {
                    Image(systemName: "slider.horizontal.3")
                    VStack(alignment: .leading, spacing: 1) {
                        Text(model.config.product.name).font(.footnote.weight(.bold)).lineLimit(1)
                        Text(model.config.size.label).font(.caption2).foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 0)
                }
                .foregroundStyle(Brand.ink)
                .padding(.horizontal, 12)
                .frame(maxWidth: .infinity, minHeight: 52)
                .background(Color.white.opacity(0.94))
            }
            .accessibilityLabel("Kies daklicht en maat")

            Button {
                if model.phase == .placed { model.resetAction?() } else { model.placeAction?() }
            } label: {
                Image(systemName: model.phase == .placed ? "arrow.up.and.down.and.arrow.left.and.right" : "plus.viewfinder")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(width: 52, height: 52)
                    .background(Brand.accent)
            }
            .disabled(model.phase == .searching)
            .opacity(model.phase == .searching ? 0.5 : 1)
            .accessibilityLabel(model.phase == .placed ? "Verplaats" : "Plaats hier")

            Button { model.showQuote = true } label: {
                Image(systemName: "doc.text")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(Brand.accent)
                    .frame(width: 52, height: 52)
                    .background(Color.white.opacity(0.94))
            }
            .accessibilityLabel("Offerte aanvragen")
        }
        .padding(.bottom, 6)
    }
}

/// Het uitschuifmenu met alle keuzes.
struct ChoicesView: View {
    @ObservedObject var model: AppModel
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Text("Kies je daklicht").font(.headline)
                    Spacer()
                    Button("Klaar") { dismiss() }.font(.subheadline.weight(.semibold))
                }

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(Catalog.products) { p in
                            Chip(label: p.name, active: p.id == model.config.product.id, strong: true) { model.select(p) }
                        }
                    }
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text("Maat (gatmaat)").font(.footnote.weight(.bold))
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            ForEach(model.config.product.sizes, id: \.self) { s in
                                Chip(label: s.label, active: s == model.config.size) { model.config.size = s }
                            }
                        }
                    }
                }

                HStack(spacing: 6) {
                    Text("Glas").font(.footnote.weight(.bold)).frame(width: 64, alignment: .leading)
                    ForEach(model.config.product.glass, id: \.self) { g in
                        Chip(label: Catalog.glass[g]?.label ?? g, active: g == model.config.glass) { model.config.glass = g }
                    }
                }

                if let profiles = model.config.product.profiles {
                    HStack(spacing: 10) {
                        Text("Profiel").font(.footnote.weight(.bold)).frame(width: 64, alignment: .leading)
                        ForEach(profiles, id: \.self) { id in
                            if let pc = Catalog.profiles[id] {
                                Button { model.config.profile = id } label: {
                                    Circle().fill(pc.color)
                                        .frame(width: 30, height: 30)
                                        .overlay(Circle().stroke(id == model.config.profile ? Brand.accent : Color.gray.opacity(0.4),
                                                                 lineWidth: id == model.config.profile ? 3 : 1))
                                }
                                .accessibilityLabel(pc.label)
                            }
                        }
                    }
                }

                if let woods = model.config.product.woods, woods.count > 1 {
                    HStack(spacing: 6) {
                        Text("Hout").font(.footnote.weight(.bold)).frame(width: 64, alignment: .leading)
                        ForEach(woods, id: \.self) { id in
                            Chip(label: Catalog.woods[id]?.label ?? id, active: id == model.config.wood) { model.config.wood = id }
                        }
                    }
                }

                HStack {
                    Text("Plafondhoogte").font(.footnote.weight(.bold))
                    if model.ceilingMeasured {
                        Label("gemeten", systemImage: "checkmark.seal.fill")
                            .font(.caption2)
                            .foregroundStyle(Brand.accent)
                    }
                    Spacer()
                    Stepper(value: $model.ceilingHeight, in: 2.0...4.0, step: 0.05) {
                        Text(String(format: "%.2f m", model.ceilingHeight).replacingOccurrences(of: ".", with: ","))
                            .font(.footnote.monospacedDigit().weight(.semibold))
                    }
                    .fixedSize()
                }
            }
            .padding(16)
        }
    }
}

struct Chip: View {
    let label: String
    let active: Bool
    var strong = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.footnote.weight(active || strong ? .bold : .regular))
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .foregroundStyle(strong && active ? .white : Brand.ink)
                .background(strong && active ? Brand.accent : .white)
                .overlay(Rectangle().stroke(active ? Brand.accent : Color.gray.opacity(0.35), lineWidth: active ? 1.5 : 1))
        }
        .buttonStyle(.plain)
    }
}

struct BrandButton: ButtonStyle {
    let filled: Bool
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .frame(minHeight: 44)
            .padding(.horizontal, 14)
            .font(.body.weight(.semibold))
            .foregroundStyle(filled ? .white : Brand.accent)
            .background(filled ? Brand.accent : .white)
            .overlay(Rectangle().stroke(Brand.accent, lineWidth: 1.5))
            .opacity(isEnabled ? (configuration.isPressed ? 0.8 : 1) : 0.45)
    }
}
