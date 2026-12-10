import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RecipeAssistantAsk from "./RecipeAssistantAsk.jsx";

const auth = vi.hoisted(() => ({ user: null }));
vi.mock("../context/AuthContext.jsx", () => ({ useAuth: () => auth }));

function renderAsk() {
  return render(
    <MemoryRouter>
      <RecipeAssistantAsk />
    </MemoryRouter>
  );
}

describe("RecipeAssistantAsk capture entry", () => {
  it("offers photo/PDF capture to signed-in users", () => {
    auth.user = { id: 1, username: "cook" };
    renderAsk();
    expect(screen.getByLabelText(/choose a photo or pdf/i)).toBeInTheDocument();
  });

  it("asks guests to log in before capturing", () => {
    auth.user = null;
    renderAsk();
    expect(screen.queryByLabelText(/choose a photo or pdf/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /log in/i })).toHaveAttribute("href", "/login");
  });
});
