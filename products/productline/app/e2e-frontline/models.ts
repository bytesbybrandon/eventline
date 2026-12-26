import type { Page } from "@playwright/test";

// The models menu (spec 082), for the specs that open an example or read which model is open.
export const menuButton = (page: Page) => page.locator(".models__button");
export const pick = async (page: Page, name: string) => {
  await menuButton(page).click();
  await page.locator("#models-menu").getByRole("button", { name, exact: true }).click();
};
