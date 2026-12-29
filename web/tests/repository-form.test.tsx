import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RepositoryForm } from "../components/repository-form";
import { analyzeRepository } from "../lib/api";

describe("repository analysis", () => {
  it("shows the empty, loading and error states", () => {
    const props = { value: "", onChange: vi.fn(), onSubmit: vi.fn(), loading: false, error: "" };
    expect(renderToStaticMarkup(<RepositoryForm {...props} />)).toContain("Enter a public GitHub repository link.");
    expect(renderToStaticMarkup(<RepositoryForm {...props} loading />)).toContain("Analyzing");
    expect(renderToStaticMarkup(<RepositoryForm {...props} error="Analysis failed" />)).toContain("Analysis failed");
  });

  it("posts the repository URL and surfaces API errors", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      Response.json({ detail: "Repository not found" }, { status: 404 }),
    );
    await expect(analyzeRepository("https://github.com/example/repo", fetcher)).rejects.toThrow("Repository not found");
    expect(fetcher).toHaveBeenCalledWith("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://github.com/example/repo" }),
    });
  });
});
