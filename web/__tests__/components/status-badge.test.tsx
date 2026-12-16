import { screen } from "@testing-library/react";
import { StatusBadge } from "@/components/tasks/status-badge";
import { renderIn } from "@/test/render";

describe("StatusBadge", () => {
  it("shows the label, read out as “Status: …”, in the attention colors", () => {
    renderIn("en", <StatusBadge status="IN_PROGRESS" />);
    const badge = screen.getByText("In progress");
    expect(badge).toHaveTextContent("Status: In progress");
    expect(badge).toHaveClass("bg-attention-bg", "text-attention-fg");
  });

  it("is Japanese in Japanese", () => {
    renderIn("ja", <StatusBadge status="DONE" />);
    const badge = screen.getByText("完了");
    expect(badge).toHaveTextContent("ステータス：完了");
    expect(badge).toHaveClass("bg-positive-bg");
  });
});
