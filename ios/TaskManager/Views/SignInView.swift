import SwiftUI
import TaskKit

/// Email + password sign-in, with the texts of the Rails sandboxes' login page.
struct SignInView: View {
    @Environment(AuthSession.self) private var session
    @State private var email = ""
    @State private var password = ""
    @FocusState private var focusedField: Field?

    private enum Field { case email, password }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                header

                if let notice = session.notice {
                    message(Localized.message(notice), systemImage: "clock.badge.exclamationmark")
                        .accessibilityIdentifier("sign_in_notice")
                }
                if let error = session.signInError {
                    message(error.localizedMessage, systemImage: "exclamationmark.circle")
                        .accessibilityIdentifier("sign_in_error")
                }

                VStack(alignment: .leading, spacing: 16) {
                    field("Email address", error: session.fieldErrors["email"]) {
                        TextField("you@example.com", text: $email)
                            .textContentType(.username)
                            .keyboardType(.emailAddress)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .focused($focusedField, equals: .email)
                            .submitLabel(.next)
                            .onSubmit { focusedField = .password }
                            .accessibilityLabel("Email address")
                            .accessibilityIdentifier("sign_in_email")
                    }
                    field("Password", error: session.fieldErrors["password"]) {
                        SecureField("Password", text: $password)
                            .textContentType(.password)
                            .focused($focusedField, equals: .password)
                            .submitLabel(.go)
                            .onSubmit(signIn)
                            .accessibilityLabel("Password")
                            .accessibilityIdentifier("sign_in_password")
                    }
                }
            }
            .padding(24)
            .frame(maxWidth: 420)
            .frame(maxWidth: .infinity)
        }
        // Log in is pinned to the bottom, within reach of the thumb; it rides
        // above the keyboard while typing.
        .safeAreaBar(edge: .bottom) {
            Button(action: signIn) {
                Text(session.isSigningIn ? String(localized: "Logging in…") : String(localized: "Log in"))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.gradient)
            .disabled(session.isSigningIn)
            .accessibilityIdentifier("sign_in_submit")
            .padding(.horizontal, 24)
            .frame(maxWidth: 420)
            .padding(.bottom, 8)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(AppColor.ground)
        .onAppear { focusedField = .email }
        .onChange(of: session.signInError) { _, error in announce(error?.localizedMessage) }
        .onChange(of: session.fieldErrors) { _, errors in
            announce(errors.isEmpty ? nil : errors.values.map(Localized.message).sorted().joined(separator: " "))
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            // The shared design system's AppMark symbol (Lucide's "mountain"), not an
            // SF Symbol, so the mark matches the web apps.
            Image("AppMark")
                .resizable()
                .frame(width: 22, height: 22)
                .foregroundStyle(.white)
                .frame(width: 44, height: 44)
                .background(Brand.gradient, in: .rect(cornerRadius: 12))
                .accessibilityHidden(true)
                .padding(.bottom, 8)
            Text("Welcome to Task Manager")
                .font(.title.bold())
                .foregroundStyle(AppColor.ink)
                .accessibilityAddTraits(.isHeader)
            Text("Sign in to create and manage your tasks.")
                .foregroundStyle(AppColor.inkSecondary)
        }
        .padding(.top, 40)
    }

    private func field(
        _ label: LocalizedStringKey, error: String?, @ViewBuilder content: () -> some View
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            // The field itself carries the label for VoiceOver.
            Text(label)
                .font(.footnote.weight(.semibold))
                .foregroundStyle(AppColor.ink)
                .accessibilityHidden(true)
            content()
                .padding(12)
                .background(AppColor.fill, in: .rect(cornerRadius: 10))
            if let error {
                Text(Localized.message(error))
                    .font(.footnote)
                    .foregroundStyle(AppColor.danger)
            }
        }
    }

    private func message(_ text: String, systemImage: String) -> some View {
        Label(text, systemImage: systemImage)
            .font(.subheadline)
            .foregroundStyle(AppColor.danger)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            // The system red only as a fill (as text it fails 4.5:1); the text is `Danger`.
            .background(.red.opacity(0.08), in: .rect(cornerRadius: 10))
    }

    /// VoiceOver users hear errors that appear away from the focused control.
    private func announce(_ message: String?) {
        guard let message else { return }
        AccessibilityNotification.Announcement(message).post()
    }

    private func signIn() {
        focusedField = nil
        Task {
            if await session.signIn(email: email, password: password) {
                password = ""
            } else if session.fieldErrors["email"] != nil {
                focusedField = .email
            } else {
                focusedField = .password
            }
        }
    }
}

#Preview {
    let storage = InMemoryTokenStorage()
    SignInView()
        .environment(
            AuthSession(
                vault: TokenVault(authAPI: InMemoryAuthAPI(), storage: storage), restoredUser: nil))
}
