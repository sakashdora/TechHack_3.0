async (page) => {
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:'output/playwright/registration-event-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'output/playwright/registration-event-mobile.png',fullPage:true});
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Mobile overflow');
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Set up your team',exact:true}).click();
}