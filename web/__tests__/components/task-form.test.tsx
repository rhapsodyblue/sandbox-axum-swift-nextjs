import { fireEvent, screen, waitFor } from "@testing-library/react";
import { TaskForm } from "@/components/tasks/task-form";
import type { TaskFormState } from "@/lib/tasks/task";
import { renderIn } from "@/test/render";

function renderForm({
  locale = "en",
  status,
  result,
}: {
  locale?: "en" | "ja";
  status?: "TODO" | "IN_PROGRESS" | "DONE";
  result?: (formData: FormData) => TaskFormState;
} = {}) {
  const action = vi.fn(
    async (_state: TaskFormState, formData: FormData): Promise<TaskFormState> =>
      result?.(formData) ?? {
        values: { title: "", description: "" },
        fieldErrors: {},
      },
  );
  renderIn(
    locale,
    <TaskForm
      initialValues={{
        title: status ? "Write specs" : "",
        description: "",
        ...(status ? { status } : {}),
      }}
      action={action}
      submitLabel={status ? "Save changes" : "Create task"}
      cancelHref="/"
    />,
  );
  return action;
}

describe("TaskForm", () => {
  it("has no status when creating", () => {
    renderForm();
    expect(screen.queryByLabelText("Status")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create task" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("is filled with the task, status included, when editing", () => {
    renderForm({ status: "IN_PROGRESS" });
    expect(screen.getByLabelText(/Task name/)).toHaveValue("Write specs");
    const select = screen.getByLabelText("Status") as HTMLSelectElement;
    expect(select).toHaveValue("IN_PROGRESS");
    expect([...select.options].map((option) => option.text)).toEqual([
      "To do",
      "In progress",
      "Done",
    ]);
  });

  it("checks the title in the browser first and links the message to the field", async () => {
    const action = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Create task" }));

    const title = screen.getByLabelText(/Task name/);
    await waitFor(() => expect(title).toHaveAttribute("aria-invalid", "true"));
    expect(title).toHaveAccessibleDescription("Title is required");
    expect(action).not.toHaveBeenCalled();
  });

  it("shows the API's issues on their fields and keeps the text", async () => {
    const action = renderForm({
      result: (formData) => ({
        values: {
          title: String(formData.get("title")),
          description: String(formData.get("description")),
        },
        fieldErrors: { description: "Description must be a string" },
      }),
    });
    fireEvent.change(screen.getByLabelText(/Task name/), {
      target: { value: "Plan the launch" },
    });
    fireEvent.change(screen.getByLabelText(/Description/), {
      target: { value: "Notes" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create task" }));

    const description = screen.getByLabelText(/Description/);
    await waitFor(() =>
      expect(description).toHaveAccessibleDescription(
        "Description must be a string",
      ),
    );
    expect(action).toHaveBeenCalledTimes(1);
    expect(action.mock.calls[0]![1].get("title")).toBe("Plan the launch");
    expect(screen.getByLabelText(/Task name/)).toHaveValue("Plan the launch");
    expect(description).toHaveValue("Notes");
  });

  it("shows other failures above the fields, in Japanese in Japanese", async () => {
    renderForm({
      locale: "ja",
      status: "DONE",
      result: () => ({
        values: { title: "Write specs", description: "", status: "DONE" },
        fieldErrors: {},
        error:
          "Could not reach the server. Check your connection and try again.",
      }),
    });
    expect(screen.getByLabelText("ステータス")).toHaveDisplayValue("完了");
    // The page passes the translated submit label; this test passes the English one.
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "サーバーに接続できませんでした。通信環境を確認して、もう一度お試しください。",
    );
  });
});
