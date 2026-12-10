import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import RecipeCapture from "./RecipeCapture.jsx";

const api = vi.hoisted(() => ({ uploadCapture: vi.fn(), createRecipe: vi.fn() }));
const analytics = vi.hoisted(() => ({ trackEvent: vi.fn() }));
vi.mock("../api.js", () => api);
vi.mock("../lib/analytics.js", () => analytics);

const RESPONSE = {
  draft: {
    title: "Garlic Rice",
    instructions: "Cook the rice.",
    ingredients: [
      { name: "garlic", amount: "2 cloves", ingredientId: 7, matched: true },
      { name: "fish sauce", amount: "1 tbsp", ingredientId: null, matched: false },
    ],
  },
  source: "llm-text",
  attempts: [{ stage: "llm-text", outcome: "ok", ms: 900 }],
  warnings: [],
  traceId: "abc123",
};

function renderCapture() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<RecipeCapture />} />
        <Route path="/recipes/:id" element={<p>Recipe page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

async function uploadFile(user) {
  const file = new File(["%PDF-1.7"], "rice.pdf", { type: "application/pdf" });
  await user.upload(screen.getByLabelText(/choose a photo or pdf/i), file);
  return file;
}

const eventNames = () => analytics.trackEvent.mock.calls.map((c) => c[0]);

beforeEach(() => {
  api.uploadCapture.mockReset().mockResolvedValue(RESPONSE);
  api.createRecipe.mockReset().mockResolvedValue({ recipe: { id: 42 } });
  analytics.trackEvent.mockReset();
});

describe("RecipeCapture", () => {
  it("shows the extracted draft on an editable card", async () => {
    const user = userEvent.setup();
    renderCapture();
    const file = await uploadFile(user);

    expect(api.uploadCapture).toHaveBeenCalledWith(file, expect.any(Function));
    expect(await screen.findByDisplayValue("Garlic Rice")).toBeInTheDocument();
    expect(screen.getByDisplayValue("2 cloves")).toBeInTheDocument();
    expect(screen.getByText(/found by: ai \(text\)/i)).toBeInTheDocument();
    expect(screen.getByText(/not in catalog/i)).toBeInTheDocument();
    expect(eventNames()).toEqual(["capture_started", "capture_uploaded", "capture_extracted"]);
    expect(analytics.trackEvent).toHaveBeenCalledWith(
      "capture_extracted",
      expect.objectContaining({ source: "llm-text", traceId: "abc123", draftId: expect.any(String) })
    );
  });

  it("labels fallback sources", async () => {
    api.uploadCapture.mockResolvedValue({ ...RESPONSE, source: "ocr-parser", warnings: ["Check the amounts."] });
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    expect(await screen.findByText(/found by: text recognition \(offline\)/i)).toBeInTheDocument();
    expect(screen.getByText("Check the amounts.")).toBeInTheDocument();
  });

  it("fires capture_field_edited once per field", async () => {
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    const title = await screen.findByLabelText(/^title$/i);
    await user.type(title, "!!");
    const edits = analytics.trackEvent.mock.calls.filter((c) => c[0] === "capture_field_edited");
    expect(edits).toHaveLength(1);
    expect(edits[0][1]).toMatchObject({ field: "title" });
  });

  it("saves the merged payload and opens the new recipe", async () => {
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    await user.type(await screen.findByLabelText(/^title$/i), " Bowl");
    await user.click(screen.getByRole("button", { name: /save recipe/i }));

    expect(api.createRecipe).toHaveBeenCalledWith({
      title: "Garlic Rice Bowl",
      instructions: "Cook the rice.\n\nOther ingredients: 1 tbsp fish sauce",
      ingredients: [{ ingredientId: 7, amount: "2 cloves" }],
    });
    expect(analytics.trackEvent).toHaveBeenCalledWith("capture_saved", expect.objectContaining({ editedFieldCount: 1 }));
    expect(await screen.findByText("Recipe page")).toBeInTheDocument();
  });

  it("lets the user remove an ingredient row", async () => {
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    await user.click(await screen.findByRole("button", { name: /remove fish sauce/i }));
    await user.click(screen.getByRole("button", { name: /save recipe/i }));
    expect(api.createRecipe.mock.calls[0][0].instructions).toBe("Cook the rice.");
  });

  it("discards the draft", async () => {
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    await user.click(await screen.findByRole("button", { name: /discard/i }));
    expect(screen.queryByDisplayValue("Garlic Rice")).not.toBeInTheDocument();
    expect(eventNames()).toContain("capture_discarded");
  });

  it("shows an alert when the upload fails", async () => {
    api.uploadCapture.mockRejectedValue(new Error("File is larger than 8 MB"));
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("File is larger than 8 MB");
  });

  it("shows save errors without losing the draft", async () => {
    api.createRecipe.mockRejectedValue(new Error("Validation failed"));
    const user = userEvent.setup();
    renderCapture();
    await uploadFile(user);
    await user.click(await screen.findByRole("button", { name: /save recipe/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Validation failed"));
    expect(screen.getByDisplayValue("Garlic Rice")).toBeInTheDocument();
  });
});
