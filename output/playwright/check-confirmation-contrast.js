async (page) => {
  await page.getByRole('heading',{name:'Registration received.',exact:true}).waitFor();
  const title=page.getByRole('heading',{name:'Dummy Participants Check 04 is registered.',exact:true});
  const color=await title.evaluate(el=>getComputedStyle(el).color);
  if(color!=='rgb(248, 239, 220)') throw new Error('Confirmation heading contrast still incorrect: '+color);
  await page.screenshot({path:'output/playwright/dummy-registration-confirmation.png',fullPage:true});
}
