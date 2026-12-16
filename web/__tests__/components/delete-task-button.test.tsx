import { fireEvent, screen, waitFor } from "@testing-library/react";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import { polyfillDialog } from "@/test/dialog";
import { renderIn } from "@/test/render";

// The real Server Action imports server-only modules; the button takes the action as a prop in tests.
vi.mock("@/lib/actions/tasks", () => ({ deleteTask: vi.fn() }));

beforeAll(polyfillDialog);

const task = { id: "t1", title: "Quarterly report" };

function renderButton(
  variant: "icon" | "button",
  result: { error?: string } = {},
) {
  const action = vi.fn(async () => result);
  const onError = vi.fn();
  renderIn(
    "en",
    <DeleteTaskButton
      task={task}
      variant={variant}
      onError={onError}
      action={action}
    />,
  );
  return { action, onError };
}

function dialog() {
  return screen.getByRole("alertdialog", { hidden: true }) as HTMLDialogElement;
}

describe("DeleteTaskButton", () => {
  it("asks first and deletes nothing on Cancel", () => {
    const { action } = renderButton("icon");
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Quarterly report" }),
    );

    expect(dialog().open).toBe(true);
    expect(dialog()).toHaveAccessibleName("Delete task?");
    expect(dialog()).toHaveAccessibleDescription(
      "Delete “Quarterly report”? This action cannot be undone.",
    );
    dialog().close("cancel");

    expect(dialog().open).toBe(false);
    expect(action).not.toHaveBeenCalled();
  });

  it("deletes after the confirmation, staying on the list", async () => {
    const { action, onError } = renderButton("icon");
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Quarterly report" }),
    );
    dialog().close("confirm");

    await waitFor(() => expect(action).toHaveBeenCalledWith("t1", "stay"));
    expect(onError).toHaveBeenCalledWith(null);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("goes to the list from the detail page, and reports a failure", async () => {
    const { action, onError } = renderButton("button", {
      error: "The task could not be deleted. Please try again.",
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Quarterly report" }),
    );
    dialog().close("confirm");

    await waitFor(() =>
      expect(onError).toHaveBeenLastCalledWith(
        "The task could not be deleted. Please try again.",
      ),
    );
    expect(action).toHaveBeenCalledWith("t1", "list");
  });

  it("is Japanese in Japanese", () => {
    const action = vi.fn(async () => ({}));
    renderIn(
      "ja",
      <DeleteTaskButton
        task={task}
        variant="button"
        onError={vi.fn()}
        action={action}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Quarterly reportを削除",
    });
    expect(button).toHaveTextContent("削除");
    fireEvent.click(button);

    expect(dialog()).toHaveAccessibleName("タスクを削除しますか？");
    expect(dialog()).toHaveAccessibleDescription(
      "「Quarterly report」を削除しますか？この操作は取り消せません。",
    );
    expect(
      screen.getByRole("button", { name: "キャンセル", hidden: true }),
    ).toBeInTheDocument();
  });
});
