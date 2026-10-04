import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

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

test("practice flow ends with a correct Excel download", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Use dark theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Use light theme" }).click();

  await page.getByLabel("Zoom Meeting ID").fill("555 010 2026");
  await page.getByRole("button", { name: "Start session" }).click();
  await expect(page).toHaveURL(/\/camcheck$/);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Your name").fill("Taylor TF");
  await page.getByLabel("Practice mode").check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("PRACTICE", { exact: true })).toBeVisible();

  const quickAdd = page.getByLabel("Search or add a student");
  await quickAdd.fill("Jamie Park");
  await page.getByRole("button", { name: /Off camera/ }).click();
  await quickAdd.press("Enter");

  await page.getByRole("button", { name: "Sent Prompt 1" }).click();
  await page.getByRole("button", { name: "Sent Prompt 2" }).click();
  await page.getByRole("button", { name: "Move to waiting room" }).click();
  await page.getByRole("button", { name: "Admit from waiting room" }).click();
  await page.getByRole("button", { name: "Resolved", exact: true }).click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "End session" }).click();
  await page.getByRole("button", { name: "End and download" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(
    /^present_555 010 2026_\d{4}-\d{2}-\d{2}\.xlsx$/,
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
