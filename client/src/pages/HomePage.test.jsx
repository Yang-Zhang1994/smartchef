import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HomePage from "./HomePage.jsx";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: null }),
}));

function renderGuest() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>
  );
}

describe("HomePage", () => {
  it("renders the product title and primary navigation links", () => {
    renderGuest();

    expect(screen.getByRole("heading", { level: 1, name: /smartchef/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse recipes/i })).toHaveAttribute("href", "/recipes");
    expect(screen.getByRole("link", { name: /search by ingredients/i })).toHaveAttribute("href", "/search");
  });

  it("shows register and login for guests", () => {
    renderGuest();

    expect(screen.getByRole("link", { name: /create account/i })).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: /^log in$/i })).toHaveAttribute("href", "/login");
  });
});
