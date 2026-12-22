async (page) => {
  await page.getByRole('textbox',{name:'Project / idea title *',exact:true}).fill('Community Craft Archive');
  await page.getByRole('combobox',{name:'Project category *',exact:true}).selectOption('Web application');
  await page.getByRole('textbox',{name:'Short project description *',exact:true}).fill('An accessible archive that helps local artisans record craft techniques in their own language and helps students discover them.');
  await page.getByRole('textbox',{name:'Planned technology stack *',exact:true}).fill('React, Node.js, PostgreSQL');
  await page.getByRole('button',{name:'Review & confirm',exact:true}).click();
}
