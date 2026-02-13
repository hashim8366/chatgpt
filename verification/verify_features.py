from playwright.sync_api import sync_playwright
import os
import time

def verify_features():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        filepath = os.path.abspath("index.html")
        page.goto(f"file://{filepath}")

        # Unlock
        page.locator("#lock-screen").click()
        time.sleep(1)

        # 3. App List Jump List
        print("Going to App List...")
        page.locator("#btn-to-list").click()
        time.sleep(0.5)
        print("Opening Jump List...")
        page.locator(".list-group-header").first.click()
        time.sleep(0.5)
        page.screenshot(path="verification/feature_jumplist.png")

        browser.close()

if __name__ == "__main__":
    verify_features()
