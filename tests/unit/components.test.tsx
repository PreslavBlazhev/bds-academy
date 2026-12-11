// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { Alert, ProgressBar } from "@/components/ui/misc";

afterEach(cleanup);

describe("UI компоненти", () => {
  it("бутонът при зареждане е недостъпен и обявен като зает", () => {
    render(<Button loading>Запази</Button>);
    const b = screen.getByRole("button", { name: "Запази" });
    expect(b).toHaveProperty("disabled", true);
    expect(b.getAttribute("aria-busy")).toBe("true");
    expect(b.getAttribute("type")).toBe("button");
  });

  it("грешките се обявяват на екранните четци (role=alert), останалите — като status", () => {
    render(<><Alert tone="error">Грешка</Alert><Alert tone="success">Готово</Alert></>);
    expect(screen.getByRole("alert").textContent).toContain("Грешка");
    expect(screen.getByRole("status").textContent).toContain("Готово");
  });

  it("прогрес лентата ограничава стойността 0–100 и има етикет", () => {
    render(<ProgressBar value={140} label="Прогрес в курса" />);
    const p = screen.getByRole("progressbar", { name: "Прогрес в курса" });
    expect(p.getAttribute("aria-valuenow")).toBe("100");
  });
});
