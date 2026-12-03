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

            VStack(spacing: 8) {
                header
                statusPill
                Spacer()
                bottomPanel
            }
        }
        .sheet(isPresented: $model.showQuote) {
            QuoteView(config: model.config, ceilingHeight: model.ceilingHeight)
        }
        .tint(Brand.accent)
    }

    // MARK: - Kop

    private var header: some View {
        HStack {
            if let logo = UIImage(named: "logo-glas123") {
                Image(uiImage: logo).resizable().scaledToFit().frame(height: 20)
            } else {
                Text("GLAS123.NL").font(.headline.weight(.heavy))
            }
            Spacer()
            Text("DAKLICHT BIJ JOU THUIS")
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(Brand.accent)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
        .background(Color.white)
    }

    private var statusPill: some View {
        Text(model.statusText)
            .font(.subheadline)
            .foregroundStyle(.white)
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(Color.black.opacity(0.75))
            .padding(.horizontal, 16)
            .animation(.easeInOut, value: model.phase)
    }

    // MARK: - Onderpaneel

    private var bottomPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Button {
                    withAnimation { model.showPanel.toggle() }
                } label: {
                    Label(model.showPanel ? "Verberg keuzes" : "Kies daklicht",
                          systemImage: model.showPanel ? "chevron.down" : "slider.horizontal.3")
                        .font(.footnote.weight(.semibold))
                }
                Spacer()
                Text(model.config.product.name + " · " + model.config.size.label)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }

            if model.showPanel { choices }

            HStack(spacing: 10) {
                Button {
                    if model.phase == .placed { model.resetAction?() } else { model.placeAction?() }
                } label: {
                    Text(model.phase == .placed ? "Verplaats" : "Plaats hier")
                        .frame(maxWidth: .infinity, minHeight: 48)
                }
                .buttonStyle(BrandButton(filled: true))
                .disabled(model.phase == .searching)

                Button { model.showQuote = true } label: {
                    Text("Offerte aanvragen").frame(maxWidth: .infinity, minHeight: 48)
                }
                .buttonStyle(BrandButton(filled: false))
            }
        }
        .padding(16)
        .background(Color.white.opacity(0.96))
    }

    private var choices: some View {
        VStack(alignment: .leading, spacing: 12) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Catalog.products) { p in
                        Chip(label: p.name, active: p.id == model.config.product.id, strong: true) { model.select(p) }
                    }
                }
            }

            HStack {
                Text("Maat").font(.footnote.weight(.bold))
                Spacer()
                Menu {
                    ForEach(model.config.product.sizes, id: \.self) { s in
                        Button(s.label) { model.config.size = s }
                    }
                } label: {
                    HStack(spacing: 4) {
                        Text(model.config.size.label)
                        Image(systemName: "chevron.up.chevron.down")
                    }
                    .font(.footnote.weight(.semibold))
                }
            }

            HStack(spacing: 6) {
                Text("Glas").font(.footnote.weight(.bold)).frame(width: 64, alignment: .leading)
                ForEach(model.config.product.glass, id: \.self) { g in
                    Chip(label: Catalog.glass[g]?.label ?? g, active: g == model.config.glass) {
                        model.config.glass = g
                    }
                }
            }

            if let profiles = model.config.product.profiles {
                HStack(spacing: 6) {
                    Text("Profiel").font(.footnote.weight(.bold)).frame(width: 64, alignment: .leading)
                    ForEach(profiles, id: \.self) { id in
                        if let pc = Catalog.profiles[id] {
                            Button { model.config.profile = id } label: {
                                Circle().fill(pc.color)
                                    .frame(width: 28, height: 28)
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
