import { afterEach, describe, expect, it, vi } from "vitest";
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

afterEach(() => vi.unstubAllEnvs());

describe("RecipeAssistantAsk capture entry", () => {
  it("hides capture in production builds unless VITE_CAPTURE_ENABLED=true (review I1)", () => {
    auth.user = { id: 1, username: "cook" };
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_CAPTURE_ENABLED", "");
    const { unmount } = renderAsk();
    expect(screen.queryByLabelText(/choose a photo or pdf/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /log in/i })).not.toBeInTheDocument();
    unmount();
    vi.stubEnv("VITE_CAPTURE_ENABLED", "true");
    renderAsk();
    expect(screen.getByLabelText(/choose a photo or pdf/i)).toBeInTheDocument();
  });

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
