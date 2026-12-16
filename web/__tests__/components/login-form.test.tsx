import { fireEvent, screen, waitFor } from "@testing-library/react";
import { LoginForm } from "@/components/auth/login-form";
import type { LogInState } from "@/lib/actions/auth";
import { renderIn } from "@/test/render";

// The real Server Action imports server-only modules; the form takes the action as a prop in tests.
vi.mock("@/lib/actions/auth", () => ({ logIn: vi.fn() }));

describe("LoginForm", () => {
  it("shows the notice until the first attempt", async () => {
    const action = vi.fn(
      async (_state: LogInState, form: FormData): Promise<LogInState> => ({
        email: String(form.get("email")),
        fieldErrors: {},
        error: "Try another email address or password.",
      }),
    );
    renderIn(
      "en",
      <LoginForm
        returnTo="/"
        notice="Your session has expired. Please log in again."
        action={action}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your session has expired. Please log in again.",
    );

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Try another email address or password.",
      ),
    );
    expect(screen.getByLabelText("Email address")).toHaveValue(
      "alice@example.com",
    );
  });

  it("marks fields with their errors, in Japanese", async () => {
    const action = async (): Promise<LogInState> => ({
      email: "",
      fieldErrors: {
        email: "Email address is required",
        password: "Password is required",
      },
    });
    renderIn("ja", <LoginForm returnTo="/tasks/1" action={action} />);
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "ログイン" }));

    const email = await screen.findByLabelText("メールアドレス");
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
    expect(email).toHaveAccessibleDescription(
      "メールアドレスを入力してください",
    );
    expect(screen.getByLabelText("パスワード")).toHaveAccessibleDescription(
      "パスワードを入力してください",
    );
  });

  it("sends the page to return to", () => {
    const { container } = renderIn(
      "en",
      <LoginForm returnTo="/tasks/1" action={vi.fn()} />,
    );
    expect(container.querySelector('input[name="returnTo"]')).toHaveValue(
      "/tasks/1",
    );
  });
});
