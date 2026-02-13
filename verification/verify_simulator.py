from playwright.sync_api import sync_playwright
import os
import time

def verify_simulator():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        filepath = os.path.abspath("index.html")
        page.goto(f"file://{filepath}")

        # Unlock
        page.locator("#lock-screen").click()
        time.sleep(1)

        # Screenshot
        page.screenshot(path="verification/2_start_screen.png")
        browser.close()

if __name__ == "__main__":
    verify_simulator()
