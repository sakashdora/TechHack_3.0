async (page) => {
  if (!await page.getByRole('button',{name:'Confirm acknowledgement',exact:true}).isDisabled()) throw new Error('Unchecked acknowledgement enabled');
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'output/playwright/registration-rules-mobile.png'});
  const box = await page.getByRole('dialog').boundingBox();
  if (!box || box.x < 0 || box.y < 0 || box.x + box.width > 390 || box.y + box.height > 844) throw new Error('Dialog exceeds viewport');
  await page.getByRole('button',{name:'Close rules dialog',exact:true}).click();
  if (!await page.getByRole('button',{name:'Submit Registration',exact:true}).isDisabled()) throw new Error('Dismissal accepted rules');
  await page.getByRole('button',{name:'Read & acknowledge rules',exact:true}).click();
  await page.getByRole('checkbox',{name:'I am the team leader. I have read these rules and will ensure every team member respects others, maintains discipline and follows the event requirements.',exact:true}).check();
  await page.getByRole('button',{name:'Confirm acknowledgement',exact:true}).click();
  await page.reload();
  await page.getByRole('button',{name:'Review acknowledged rules',exact:true}).waitFor();
  if (await page.getByRole('button',{name:'Submit Registration',exact:true}).isDisabled()) throw new Error('Acknowledgement did not survive draft restore');
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Review acknowledged rules',exact:true}).click();
  await page.screenshot({path:'output/playwright/registration-rules-desktop.png'});
  await page.getByRole('button',{name:'Close rules dialog',exact:true}).click();
  await page.getByRole('button',{name:'Submit Registration',exact:true}).click();
  await page.getByRole('heading',{name:'Registration Submitted',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Rules & code of conduct',exact:true}).waitFor();
  await page.screenshot({path:'output/playwright/registration-confirmation.png',fullPage:true});
  console.log('Verified mobile dialog bounds, required checkbox, dismissal, draft recovery, submission and confirmation rules.');
}
