import { expect, test, type Locator, type Page } from "@playwright/test";

const ASSETS = "docs/reports/assets";

function providerCard(page: Page, name: string): Locator {
  return page
    .locator("article.provider-card")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });
}

async function openProviderPage(page: Page) {
  await page.goto("/provider");
  await expect(page.getByRole("heading", { level: 1, name: "Provider manager" })).toBeVisible();
  await expect(providerCard(page, "Mock provider")).toBeVisible();
}

async function selectByText(select: Locator, text: string) {
  const option = select.locator("option", { hasText: text }).first();
  await expect(option).toHaveCount(1);
  const value = await option.getAttribute("value");
  if (!value) throw new Error(`No option value for ${text}`);
  await select.selectOption(value);
  return value;
}

async function connectMockProvider(page: Page) {
  await openProviderPage(page);
  await providerCard(page, "Mock provider").getByRole("button", { name: "Configure" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Connect Mock provider" })).toBeVisible();
  await dialog.getByLabel("Connection name").fill("Local mock");
  await dialog.getByRole("button", { name: "Save connection" }).click();
  await expect(dialog.locator(".provider-connection-head .provider-status").first()).toHaveText(
    "Unverified",
  );
  await dialog.getByRole("button", { name: "Test connection (mock)" }).click();
  await expect(dialog.locator(".provider-connection-head .provider-status").first()).toHaveText(
    "Mock-verified",
  );
  await dialog.getByRole("button", { name: "Discover models (mock)" }).click();
  await expect(dialog.getByText("Mock Tutor Fast")).toBeVisible();
  await expect(dialog.getByText("mock/tutor-fast")).toBeVisible();
  return dialog;
}

test.describe("provider manager", () => {
  test("connects, verifies, discovers, configures fallbacks and answers in chat", async ({
    page,
  }) => {
    const dialog = await connectMockProvider(page);

    // Manual model entry accepts ids with multiple slashes.
    await dialog.getByText("Add a model manually", { exact: true }).click();
    const addModelForm = dialog.locator("details.provider-disclosure", {
      hasText: "Add a model manually",
    });
    await addModelForm.getByLabel(/Upstream model id/).fill("vendor/family/model:v1");
    await addModelForm.getByLabel("Display name").fill("Manual model");
    await addModelForm.getByLabel("Cost class").selectOption("free");
    await addModelForm.getByRole("button", { name: "Add model" }).click();
    await expect(dialog.getByText("Manual model")).toBeVisible();
    await expect(dialog.getByText("mock/vendor/family/model:v1")).toBeVisible();

    await page.screenshot({
      path: `${ASSETS}/phase-05b-provider-dialog-en-desktop.png`,
      fullPage: false,
    });

    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const defaultSelect = page.getByLabel("Default model");
    const fastId = await selectByText(defaultSelect, "Mock Tutor Fast");
    await page.getByLabel("Enable ordered fallback").check();
    const fallbackSelect = page.getByLabel("Model to add as fallback");
    await selectByText(fallbackSelect, "Mock Tutor Balanced");
    await page.getByRole("button", { name: "Save configuration" }).click();
    await expect(page.getByText("Configuration saved.")).toBeVisible();

    await page.goto("/chat?exercise=debug");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Model")).toHaveValue(fastId);
    await expect(
      page.locator('optgroup[label="Your provider models (mock-tested)"]'),
    ).toHaveCount(1);
    await expect(
      page.getByLabel("Model").locator("option", { hasText: "Mock Tutor Fast" }),
    ).toHaveCount(1);
    await expect(
      page.getByText(/Model changes apply to future turns only/),
    ).toBeVisible();

    await page.getByLabel("Your message or code").fill("Why does the loop stop early?");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    const transcript = page.getByRole("region", { name: "Conversation transcript" });
    await expect(
      transcript.getByText(/Mock provider reply from Mock provider \(Mock Tutor Fast\)\./),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
    const assistant = transcript.locator(".chat-message-assistant").last();
    await expect(assistant.locator(".chat-meta")).toContainText("Mock provider");
    await expect(assistant.locator(".chat-meta")).toContainText("Free lane");
    await expect(assistant.locator(".chat-meta")).toContainText("Mock Tutor Fast");
    await expect(page.getByText(/Mock provider response . no network request/)).toBeVisible();

    await page.screenshot({
      path: `${ASSETS}/phase-05b-chat-provider-en-desktop.png`,
      fullPage: false,
    });

    // Switch the primary model to an always-failing mock and let the ordered
    // fallback answer. The transcript must disclose the answering model.
    await openProviderPage(page);
    const outageId = await selectByText(page.getByLabel("Default model"), "Mock Outage");
    await expect(page.getByLabel("Enable ordered fallback")).toBeChecked();
    await page.getByRole("button", { name: "Save configuration" }).click();
    await expect(page.getByText("Configuration saved.")).toBeVisible();

    await page.goto("/chat?exercise=debug");
    await expect(page.getByLabel("Model")).toHaveValue(outageId);
    await page.getByLabel("Your message or code").fill("Try the fallback path.");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(
      transcript.getByText(/Mock provider reply from Mock provider \(Mock Tutor Balanced\)\./),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
    await expect(assistant.locator(".chat-meta")).toContainText("Mock Tutor Balanced");
  });

  test("keeps multiple credentials encrypted and masks secrets everywhere", async ({ page }) => {
    const primarySecret = "sk-e2e-primary-secret-7890";
    const backupSecret = "sk-e2e-backup-secret-cdef";
    await openProviderPage(page);
    await providerCard(page, "OpenAI").getByRole("button", { name: "Configure" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Connect OpenAI" })).toBeVisible();

    await dialog.getByLabel("Connection name").fill("OpenAI personal");
    await dialog.getByLabel("Credential label").fill("Main key");
    await dialog.getByLabel(/API key or token/).fill(primarySecret);
    await dialog.getByRole("button", { name: "Save connection" }).click();
    await expect(dialog.getByRole("heading", { name: "OpenAI personal" })).toBeVisible();
    await expect(dialog.getByText("••••7890")).toBeVisible();
    await expect(dialog.getByText(primarySecret)).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(primarySecret);

    const credentials = dialog.getByRole("region", { name: "Credentials" });
    await credentials.getByText("Add another credential", { exact: true }).click();
    const addForm = credentials.locator("form.provider-form");
    await addForm.getByLabel("Credential label").fill("Backup");
    await addForm.getByLabel(/API key or token/).fill(backupSecret);
    await addForm.getByRole("button", { name: "Add credential" }).click();
    await expect(credentials.getByText("Backup")).toBeVisible();
    await expect(credentials.getByText("••••cdef")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(backupSecret);

    const mainRow = credentials.locator("li.provider-list-row", { hasText: "Main key" });
    await expect(mainRow).toContainText("Active");
    const backupRow = credentials.locator("li.provider-list-row", { hasText: "Backup" });
    await backupRow.getByRole("button", { name: "Make active" }).click();
    await expect(backupRow).toContainText("Active");
    await expect(mainRow).not.toContainText("Active");
    await expect(dialog.locator(".provider-connection-head .provider-status").first()).toHaveText(
      "Unverified",
    );

    await dialog.getByRole("button", { name: "Test connection (mock)" }).click();
    await expect(dialog.locator(".provider-connection-head .provider-status").first()).toHaveText(
      "Mock-verified",
    );

    await mainRow.getByRole("button", { name: "Delete" }).click();
    await expect(credentials.getByText("Main key")).toHaveCount(0);
    await expect(credentials.locator("li.provider-list-row")).toHaveCount(1);
    await expect(credentials.locator("li.provider-list-row")).toContainText("Backup");
    await expect(credentials.locator("li.provider-list-row")).toContainText("••••cdef");
    await expect(page.locator("body")).not.toContainText(backupSecret);

    await dialog.getByRole("button", { name: "Close" }).click();

    // Local or plain-HTTP endpoints are refused in the production build.
    await providerCard(page, "Custom OpenAI-compatible endpoint")
      .getByRole("button", { name: "Configure" })
      .click();
    const customDialog = page.getByRole("dialog");
    await customDialog.getByLabel("Connection name").fill("Local endpoint");
    await customDialog.getByLabel(/Base URL/).fill("http://127.0.0.1:11434/v1");
    await customDialog.getByLabel(/API key or token/).fill("sk-custom-secret-1234");
    await customDialog.getByRole("button", { name: "Save connection" }).click();
    await expect(customDialog.getByRole("alert")).toContainText(
      "That endpoint is not allowed. Use a public HTTPS address.",
    );
    await expect(customDialog.getByRole("heading", { name: "OpenAI personal" })).toHaveCount(0);
    await letDialogEscape(customDialog);
  });

  test("filters the catalogue and stays within 390, 768 and 1440 px viewports", async ({
    page,
  }) => {
    await openProviderPage(page);
    await expect(page.getByText("Live inference: disabled")).toBeVisible();
    await expect(page.getByText("Verification: deterministic mock only")).toBeVisible();

    await page.getByLabel("Search providers").fill("Ollama");
    await expect(providerCard(page, "Ollama")).toBeVisible();
    await expect(providerCard(page, "OpenAI")).toHaveCount(0);
    await page.getByLabel("Search providers").fill("");

    await page.getByRole("button", { name: "OAuth / subscription" }).click();
    await expect(page.locator("article.provider-card")).toHaveCount(2);
    await expect(providerCard(page, "ChatGPT / OpenAI OAuth")).toContainText("Planned");
    await expect(providerCard(page, "GitHub Copilot")).toContainText("Planned");
    await page.getByRole("button", { name: "All", exact: true }).click();

    for (const viewport of [
      { width: 1440, height: 1000, name: "desktop" },
      { width: 768, height: 1024, name: "tablet" },
      { width: 390, height: 844, name: "mobile" },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `${ASSETS}/phase-05b-provider-en-${viewport.name}.png`,
        fullPage: false,
      });
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByLabel("Interface language").selectOption("fr");
    await expect(
      page.getByRole("heading", { level: 1, name: "Gestionnaire de fournisseurs" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByText("Inférence en direct : désactivée")).toBeVisible();
    const frOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(frOverflow).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: `${ASSETS}/phase-05b-provider-fr-desktop.png`,
      fullPage: false,
    });
  });

  test("shows connected providers, model filtering and expandable diagnostics in EN and FR", async ({
    page,
  }) => {
    const dialog = await connectMockProvider(page);
    await dialog.getByRole("button", { name: "Close" }).click();

    const connected = page.getByRole("region", { name: "Your connected providers" });
    await expect(connected).toBeVisible();
    await expect(connected).toContainText("Mock provider");
    await expect(connected).toContainText("Local mock");
    await expect(connected).toContainText("Mock-verified");
    await expect(connected).toContainText("5 model(s)");

    // Lengthy storage/encryption details live behind an accessible disclosure,
    // while the essential "inference disabled / mock only" warnings stay visible.
    const details = page.locator("details.provider-disclosure", {
      hasText: "Storage and encryption details",
    });
    await details.locator("summary").click();
    await expect(details).toBeVisible();
    await expect(details).toContainText(
      "Settings storage: in-memory only (cleared on restart)",
    );
    await expect(page.getByText("Live inference: disabled")).toBeVisible();

    // Filtering the model selector keeps only matching models.
    const filter = page.getByLabel("Filter models");
    await filter.fill("Mock Tutor Fast");
    const options = page.getByLabel("Default model").locator("option");
    await expect(options).toHaveCount(2);
    await filter.fill("");

    for (const viewport of [
      { width: 1440, height: 1000, name: "desktop" },
      { width: 768, height: 1024, name: "tablet" },
      { width: 390, height: 844, name: "mobile" },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `${ASSETS}/phase-05c1-provider-en-${viewport.name}.png`,
        fullPage: false,
      });
    }

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByLabel("Interface language").selectOption("fr");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByText("Tes fournisseurs connectés")).toBeVisible();
    await expect(page.getByText("Inférence en direct : désactivée")).toBeVisible();

    for (const viewport of [
      { width: 1440, height: 1000, name: "desktop" },
      { width: 768, height: 1024, name: "tablet" },
      { width: 390, height: 844, name: "mobile" },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `${ASSETS}/phase-05c1-provider-fr-${viewport.name}.png`,
        fullPage: false,
      });
    }
  });
});

async function letDialogEscape(dialog: Locator) {
  await dialog.getByRole("button", { name: "Close" }).click();
}
