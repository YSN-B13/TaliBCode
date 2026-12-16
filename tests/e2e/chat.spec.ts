import { expect, test, type Page } from "@playwright/test";

const debugTitle = "Find the missing name";
const replyOpening = "Here is a way in, one step at a time.";

async function openWorkspace(page: Page) {
  await page.goto("/chat?exercise=debug");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(debugTitle);
  await expect(page.getByRole("region", { name: "Conversation transcript" })).toBeVisible();
}

async function ask(page: Page, text: string) {
  await page.getByLabel("Your message or code").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** The server commits the turn before the stream closes, so "Stop" disappearing means persisted. */
async function waitForCompletion(page: Page) {
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
}

test.describe("conversational prototype", () => {
  test("streams a simulated answer and restores the committed turn after reload", async ({ page }) => {
    await openWorkspace(page);
    await ask(page, "Why does the loop stop early?");

    const transcript = page.getByRole("region", { name: "Conversation transcript" });
    await expect(transcript.getByText(replyOpening)).toBeVisible();
    await expect(transcript.getByText(/A loop makes its decision at the condition/)).toBeVisible();
    await expect(transcript.getByText(/Next step: predict the result/)).toBeVisible();
    await expect(transcript.locator("pre.chat-code")).toContainText("names.length - 1");
    await expect(transcript.getByText(/Free lane/)).toBeVisible();
    await waitForCompletion(page);

    await page.reload();

    await expect(page.getByText("Previous turns restored from this session.")).toBeVisible();
    await expect(transcript.getByText("Why does the loop stop early?")).toBeVisible();
    await expect(transcript.getByText(replyOpening)).toBeVisible();
  });

  test("switches the whole workspace to French and answers in French", async ({ page }) => {
    await openWorkspace(page);
    await page.getByLabel("Interface and reply language").selectOption("fr");

    await expect(page.getByRole("heading", { level: 2, name: "Demander à TaliBCode" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trouver le nom manquant");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");

    await page.getByLabel("Ton message ou ton code").fill("Pourquoi ma boucle s'arrête-t-elle trop tôt ?");
    await page.getByRole("button", { name: "Envoyer", exact: true }).click();

    await expect(page.getByText("Voici une piste, étape par étape.")).toBeVisible();
    await expect(page.getByText(/Une boucle décide à la condition/)).toBeVisible();
  });

  test("execution mode gives the direct answer", async ({ page }) => {
    await openWorkspace(page);
    await page.getByRole("radio", { name: "Execution" }).check();
    await expect(page.getByText("Gives direct fixes and complete snippets when asked.")).toBeVisible();

    await ask(page, "Why does the loop stop early?");

    await expect(page.getByText("Here is the direct answer.")).toBeVisible();
  });

  test("stops a slow reply and commits nothing", async ({ page }) => {
    await openWorkspace(page);
    await page.getByLabel("Your message or code").fill("/simulate slow");
    await page.getByRole("button", { name: "Send", exact: true }).click();

    // Wait until the server has started streaming, not just until the client
    // shows Stop: aborting before the request reaches the server commits no turn.
    await expect(page.locator(".chat-message-assistant .chat-prose").last()).toBeVisible();
    await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
    await page.getByRole("button", { name: "Stop" }).click();

    await expect(
      page.getByText("Reply stopped. Nothing was committed to the conversation."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Send", exact: true })).toBeVisible();
    await waitForCompletion(page);

    await page.reload();
    const transcript = page.getByRole("region", { name: "Conversation transcript" });
    await expect(transcript.getByText("/simulate slow")).toBeVisible();
    await expect(transcript.getByText(replyOpening)).toHaveCount(0);
  });

  test("reports a provider failure and offers a retry", async ({ page }) => {
    await openWorkspace(page);
    await ask(page, "/simulate provider-error");

    const alert = page.locator(".chat-error");
    await expect(alert).toContainText("The request failed.");
    await expect(alert).toContainText("The model is temporarily unavailable. No reply was saved.");
    await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("denies an exhausted free lane without switching to a paid model", async ({ page }) => {
    await openWorkspace(page);
    await ask(page, "/simulate free-lane-unavailable");

    await expect(page.locator(".chat-error")).toContainText(
      "Free capacity is unavailable right now. No paid model was used.",
    );
    await expect(page.getByLabel("Model")).toHaveValue("sim-free-fast");
    await expect(page.getByText(replyOpening)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("clears the conversation without resetting the allowance", async ({ page }) => {
    await openWorkspace(page);
    await ask(page, "Why does the loop stop early?");
    await expect(page.getByText(replyOpening)).toBeVisible();
    await waitForCompletion(page);

    await page.getByRole("button", { name: "Clear conversation" }).click();
    await expect(
      page.getByText("Conversation cleared. Your free allowance was not reset."),
    ).toBeVisible();
    await expect(page.getByText(/No messages yet\./)).toBeVisible();

    await page.reload();
    await expect(page.getByText(/No messages yet\./)).toBeVisible();
  });

  test("sends with the keyboard and keeps the paid lane visibly disabled", async ({ page }) => {
    await openWorkspace(page);
    await expect(page.locator('option[value="sim-paid-pro"]')).toBeDisabled();

    const composer = page.getByLabel("Your message or code");
    await composer.fill("Why does the loop stop early?");
    await composer.press("Control+Enter");

    await expect(page.getByText(replyOpening)).toBeVisible();
    await expect(composer).toHaveValue("");
  });

  test("labels a simulated reply and copies its code block", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openWorkspace(page);
    await ask(page, "Why does the loop stop early?");

    const transcript = page.getByRole("region", { name: "Conversation transcript" });
    await expect(transcript.getByText(/Simulated · Free lane/)).toBeVisible();
    await expect(page.getByText(/Simulated response — no model was called/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Developer simulation controls" })).toHaveCount(0);

    const copy = transcript.getByRole("button", { name: "Copy code" }).first();
    await expect(copy).toBeVisible();
    await copy.click();
    await expect(transcript.getByRole("button", { name: "Copied" }).first()).toBeVisible();
  });

  test("keeps technical details collapsed until requested", async ({ page }) => {
    await openWorkspace(page);
    const toggle = page.getByRole("button", { name: "Technical details" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();

    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Policy version, model, lane and exercise identifiers.")).toBeVisible();
    await expect(page.getByText(/Policy 2026-12-14\.1/)).toBeVisible();
    // The hint disclosure must remain the only native <details> on the page.
    await expect(page.locator("details")).toHaveCount(1);
  });

  test("keeps a populated transcript inside a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorkspace(page);
    await ask(page, "Why does the loop stop early?");
    await expect(page.getByText(replyOpening)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
