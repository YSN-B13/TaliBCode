import { expect, test } from "@playwright/test";

const debugTitle = "Find the missing name";
const designTitle = "Plan a study circle";

test.describe("landing page", () => {
  test("loads the product entry and exercise cards", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Build software");
    await expect(page.getByRole("link", { name: /Open workspace/ })).toHaveAttribute("href", "/chat");
    await expect(page.getByRole("link", { name: new RegExp(debugTitle) })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(designTitle) })).toBeVisible();
  });

  test("guest entry opens the notebook", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome to the studio.");

    await page.getByRole("link", { name: /Enter workspace/ }).click();
    await expect(page).toHaveURL(/\/chat/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
  });
});

test.describe("exercise notebook", () => {
  test("navigates between exercises and marks the current one", async ({ page }) => {
    await page.goto("/chat?exercise=debug");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
    await expect(page.getByRole("link", { name: debugTitle })).toHaveAttribute("aria-current", "page");

    await page.getByRole("link", { name: designTitle }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(designTitle);
    await expect(page.getByText("System design", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: designTitle })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("small, testable data model")).toBeVisible();
  });

  test("falls back to the first exercise for an unknown id", async ({ page }) => {
    await page.goto("/chat?exercise=does-not-exist");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
    await expect(page.getByRole("link", { name: debugTitle })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("details summary")).toHaveCount(1);
  });

  test("keeps notes scoped to the current exercise", async ({ page }) => {
    await page.goto("/chat?exercise=debug");

    await page.getByLabel("Your scratchpad").fill("Check the loop bound");
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(page.getByText("Check the loop bound")).toBeVisible();

    await page.getByRole("link", { name: designTitle }).click();
    await expect(page.getByText("Check the loop bound")).toHaveCount(0);

    await page.getByRole("link", { name: debugTitle }).click();
    await expect(page.getByText("Check the loop bound")).toHaveCount(0);
  });

  test("clears the draft note when the exercise changes", async ({ page }) => {
    await page.goto("/chat?exercise=debug");
    await page.getByLabel("Your scratchpad").fill("draft only");

    await page.getByRole("link", { name: designTitle }).click();
    await expect(page.getByLabel("Your scratchpad")).toHaveValue("");
  });
});

test.describe("hint disclosure regression", () => {
  test("renders exactly one hint for the current exercise after opening and navigating", async ({ page }) => {
    await page.goto("/chat?exercise=debug");

    await page.locator("details summary").click();
    await expect(page.locator("details")).toHaveAttribute("open", "");

    await page.getByRole("link", { name: designTitle }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(designTitle);
    await expect(page.locator("summary")).toHaveCount(1);
    await expect(page.locator("details")).not.toHaveAttribute("open", "");
    await expect(page.locator("details p")).toContainText("identify a student");

    await page.getByRole("link", { name: debugTitle }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
    await expect(page.locator("summary")).toHaveCount(1);
    await expect(page.locator("details")).not.toHaveAttribute("open", "");
    await expect(page.locator("details p")).toContainText("Write down i");
  });

  test("does not duplicate hints when the previous disclosure was closed first", async ({ page }) => {
    await page.goto("/chat?exercise=design");

    await page.locator("details summary").click();
    await expect(page.locator("details")).toHaveAttribute("open", "");
    await page.locator("details summary").click();
    await expect(page.locator("details")).not.toHaveAttribute("open", "");

    await page.getByRole("link", { name: debugTitle }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
    await expect(page.locator("summary")).toHaveCount(1);
    await expect(page.locator("details p")).toContainText("Write down i");

    await page.getByRole("link", { name: designTitle }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(designTitle);
    await expect(page.locator("summary")).toHaveCount(1);
    await expect(page.locator("details p")).toContainText("identify a student");
  });
});

test.describe("layout and keyboard", () => {
  test("fits a mobile viewport without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/chat?exercise=debug");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("fits a desktop viewport without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("starts keyboard navigation at the skip link", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const skipLink = page.getByRole("link", { name: "Skip to content" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
  });

  test("opens an exercise with the keyboard", async ({ page }) => {
    await page.goto("/");
    const designLink = page.getByRole("link", { name: new RegExp(designTitle) });
    await designLink.focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/exercise=design/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(designTitle);
  });
});
