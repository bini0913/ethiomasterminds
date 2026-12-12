import { expect, test } from "@playwright/test";

const protectedRoutes = [
  "/quiz",
  "/multiplayer",
  "/lobby",
  "/leaderboard",
  "/profile",
  "/settings",
  "/notifications",
  "/teacher",
  "/admin",
  "/admin/early-content",
  "/student-dashboard",
  "/school/manager",
  "/school/admin",
  "/school/teacher",
  "/school/parent",
  "/school/finance",
  "/school/student",
  "/school/super-admin",
  "/store",
  "/tournaments",
  "/ai-tutor",
  "/learning-dna",
  "/study-mode",
  "/library",
  "/parent-dashboard",
  "/revision",
  "/avatar-creator",
  "/finance",
  "/super-admin",
  "/root-control-portal-9xA7",
  "/migrate-supabase",
  // Additional guarded routes from the complete App.tsx route registry.
  "/guardian-controls",
  "/early-games",
  "/early-quiz",
  "/early-videos",
  "/early-discover",
  "/early-explore",
  "/early-progress",
  "/early-collection",
  "/early-profile",
  "/early-ranks",
  "/quiz/filter",
  "/profile/00000000-0000-4000-8000-000000000001",
  "/friends",
  "/notification-settings",
  "/chat",
  "/manager",
  "/manager-dashboard",
  "/enhanced-settings",
  "/social",
  "/social/community",
  "/learn/studio",
  "/learn/lesson/ci-lesson",
  "/learn",
  "/academic",
  "/academic/setup",
  "/academic/flashcards",
  "/academic/topics",
  "/academic/exam",
  "/academic/entrance-papers",
  "/academic/planner",
  "/academic/insights",
];

for (const route of protectedRoutes) {
  test(`anonymous access to ${route} is guarded without crashing`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("body")).not.toContainText(/This page couldn't load|unexpected rendering error/i);
    await expect.poll(async () => (await page.locator("body").innerText()).trim().length).toBeGreaterThan(20);
    expect(pageErrors, `${route} should not throw uncaught browser errors`).toEqual([]);
  });
}
