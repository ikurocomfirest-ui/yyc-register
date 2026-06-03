const express = require("express");
const { chromium } = require("playwright");

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("YYC Playwright API OK");
});

app.post("/register", async (req, res) => {
  const {
    nickname,
    type,
    prefecture,
    year,
    month,
    day,
    password
  } = req.body;

  let browser;

  try {
    browser = await chromium.launch({
      headless: true
    });

    const page = await browser.newPage();

    await page.goto("https://admin-live.yyc.co.jp");

    // Cognitoログイン
    await page.locator('input[name="username"]:visible').fill(process.env.AWS_USERNAME);
    await page.locator('input[name="password"]:visible').fill(process.env.AWS_PASSWORD);
    await page.locator('input[name="signInSubmitButton"]:visible').click();

    // YYCログイン
    await page.waitForURL("**/login/**", { timeout: 20000 });
    await page.locator('input[type="text"]').fill(process.env.YYC_USERNAME);
    await page.locator('input[type="password"]').fill(process.env.YYC_PASSWORD);
    await page.locator('input[type="submit"]').click();

    await page.waitForURL("https://admin-live.yyc.co.jp/", { timeout: 20000 });

    // 登録画面
    await page.goto("https://admin-live.yyc.co.jp/liver/register");

    await page.locator("#input-user_name").fill(nickname);
    await page.locator('select[name="type"]').selectOption(String(type));
    await page.locator('select[name="user_tdfk"]').selectOption(prefecture);
    await page.locator('select[name="user_birth"]').selectOption(String(year));
    await page.locator('select[name="user_birth_month"]').selectOption(String(month));
    await page.locator('select[name="user_birth_day"]').selectOption(String(day));
    await page.locator('input[name="user_pass"]').fill(password);
    await page.locator('input[name="user_pass_confirm"]').fill(password);

    await page.locator("text=確認する").click();

    await page.waitForURL("**/liver/confirm", { timeout: 20000 });

    await page.locator("text=登録する").click();

    await page.waitForURL("**/liver/finished**", { timeout: 20000 });

    const text = await page.locator("body").innerText();

    const match = text.match(/ユーザーID\s+(\d+)/);
    const userId = match ? match[1] : "";

    await browser.close();

    return res.json({
      success: true,
      userId
    });

    } catch (error) {
    let debug = {};

    try {
      if (browser) {
        const pages = browser.contexts()[0]?.pages() || [];
        const page = pages[0];

        if (page) {
          debug.url = await page.url();
          debug.title = await page.title();
          debug.body = (await page.locator("body").innerText()).slice(0, 1000);
        }
      }
    } catch (e) {
      debug.debugError = e.message;
    }

    if (browser) {
      await browser.close();
    }

    return res.status(500).json({
      success: false,
      error: error.message,
      debug
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server Start : ${PORT}`);
});