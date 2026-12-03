import SwiftUI

/// Offerteformulier. Demo: de aanvraag wordt nog niet verstuurd.
struct QuoteView: View {
    let config: SkylightConfig
    let ceilingHeight: Double
    @Environment(\.dismiss) private var dismiss

    @State private var naam = ""
    @State private var email = ""
    @State private var telefoon = ""
    @State private var postcode = ""
    @State private var opmerking = ""
    @State private var error: String?
    @State private var done = false

    var body: some View {
        NavigationStack {
            Group {
                if done { doneView } else { form }
            }
            .navigationTitle(done ? "" : "Offerte aanvragen")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Sluiten") { dismiss() } }
            }
        }
    }

    private var form: some View {
        Form {
            Section("Jouw daklicht") {
                let rows = config.summary
                ForEach(rows.indices, id: \.self) { i in
                    LabeledContent(rows[i].0, value: rows[i].1)
                }
                LabeledContent("Plafondhoogte", value: String(format: "%.2f m", ceilingHeight).replacingOccurrences(of: ".", with: ","))
            }
            Section("Je gegevens") {
                TextField("Naam", text: $naam).textContentType(.name)
                TextField("E-mailadres", text: $email)
                    .textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never)
                TextField("Telefoon (optioneel)", text: $telefoon).textContentType(.telephoneNumber).keyboardType(.phonePad)
                TextField("Postcode", text: $postcode).textContentType(.postalCode).textInputAutocapitalization(.characters)
                TextField("Opmerking (optioneel)", text: $opmerking, axis: .vertical).lineLimit(3...6)
            }
            if let error {
                Text(error).foregroundStyle(.red).font(.footnote)
            }
            Section {
                Button {
                    submit()
                } label: {
                    Text("Verstuur aanvraag").frame(maxWidth: .infinity, minHeight: 48)
                }
                .buttonStyle(BrandButton(filled: true))
                .listRowInsets(EdgeInsets())
            } footer: {
                Text("Demo: deze aanvraag wordt nog niet verstuurd. In de echte versie komt hij binnen bij glas123.")
            }
        }
    }

    private var doneView: some View {
        VStack(spacing: 16) {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 56))
                .foregroundStyle(Brand.accent)
            Text("Bedankt voor je aanvraag").font(.title2.weight(.bold))
            Text("\(naam.split(separator: " ").first.map(String.init) ?? naam), we hebben je aanvraag voor de \(config.product.name) (\(config.size.label)) ontvangen. Je hoort snel van ons.")
                .multilineTextAlignment(.center)
            Text("Demo: er is nog niets verstuurd.").font(.footnote).foregroundStyle(.secondary)
            Button("Sluiten") { dismiss() }
                .buttonStyle(BrandButton(filled: true))
                .frame(maxWidth: 240)
        }
        .padding(24)
    }

    private func submit() {
        let validEmail = email.range(of: #"^[^@\s]+@[^@\s]+\.[^@\s]+$"#, options: .regularExpression) != nil
        guard !naam.trimmingCharacters(in: .whitespaces).isEmpty,
              !postcode.trimmingCharacters(in: .whitespaces).isEmpty,
              validEmail else {
            error = "Vul je naam, een geldig e-mailadres en je postcode in."
            return
        }
        error = nil
        // Hier komt later de koppeling met glas123 (e-mail, CRM of webshop).
        done = true
    }
}
