import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

import { createAccessCode } from "../../src/lib/access/control";

test.setTimeout(45_000);

const REQUIRED_HEADERS = [
  "Session Date",
  "Student Name",
  "Reason",
  "TF",
  "1st Check-in",
  "1st Check-in Timestamp",
  "2nd Check-in",
  "2nd Check-in Timestamp",
  "Handoff Status",
  "TF Notes",
];
const ACCESS_CODE_SECRET = "playwright-access-code-secret";

test("practice flow ends with a correct Excel download", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/access");
  await page.evaluate(() => window.localStorage.clear());
  await page.getByLabel("Access code").fill(await createAccessCode(ACCESS_CODE_SECRET));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Use light theme" }).click();

  await page.getByRole("button", { name: "Start today’s CamCheck" }).click();
  await expect(page).toHaveURL(/\/camcheck$/);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Your name").fill("Taylor TF");
  await page.getByLabel("Practice mode").check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("PRACTICE", { exact: true })).toBeVisible();

  const quickAdd = page.getByLabel("Search or add a student");
  await quickAdd.fill("Jamie Park");
  await page.getByRole("button", { name: /Off camera/ }).click();
  await page.getByRole("button", { name: "Add student", exact: true }).click();

  await page.getByRole("button", { name: "Prompt 1", exact: true }).click();
  await expect(page.getByText(/Copied · 0:0[1-5]/)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("camera is off");
  await expect(page.getByRole("button", { name: "Prompt 2", exact: true })).toBeVisible({
    timeout: 7_000,
  });

  await page.getByRole("button", { name: "Prompt 2", exact: true }).click();
  await expect(page.getByRole("button", { name: "1. Notice" })).toBeVisible({
    timeout: 7_000,
  });
  await page.getByRole("button", { name: "Change progress to Prompt 1" }).click();
  await page.getByRole("button", { name: "Confirm correction" }).click();
  await page.getByRole("button", { name: "Prompt 2", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Popping this message here once more");
  await expect(page.getByRole("button", { name: "1. Notice" })).toBeVisible({
    timeout: 7_000,
  });
  await page.getByRole("button", { name: "1. Notice" }).click();
  await expect(page.getByRole("button", { name: "Notice copied" })).toBeVisible();
  await page.getByRole("button", { name: "2. In room" }).click();
  await page.getByRole("button", { name: "Admit", exact: true }).click();
  await page.getByRole("button", { name: "1. Return" }).click();
  await page.getByRole("button", { name: "Resolved", exact: true }).click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "End session" }).click();
  await page.getByRole("button", { name: "End and download" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(
    /^present_camcheck_\d{4}-\d{2}-\d{2}\.xlsx$/,
  );
  const path = await download.path();
  expect(path).not.toBeNull();

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path!);
  const sheet = workbook.getWorksheet("Session Report");
  expect(sheet).toBeDefined();
  expect(
    Array.from({ length: 10 }, (_, index) => sheet!.getCell(1, index + 1).value),
  ).toEqual(REQUIRED_HEADERS);
  expect(sheet!.getCell("B2").value).toBe("Jamie Park");
  expect(sheet!.getCell("D2").value).toBe("Taylor TF");
  expect(sheet!.getCell("E2").value).toBe("Sent");
  expect(sheet!.getCell("G2").value).toBe("Sent");
  expect(sheet!.getCell("I2").value).toBe("Resolved");
});
