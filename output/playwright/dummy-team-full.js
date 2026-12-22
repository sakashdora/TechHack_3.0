async (page) => {
  await page.getByRole('textbox',{name:'Team Name *',exact:true}).fill('Dummy Participants Check 04');
  await page.getByRole('combobox',{name:'Team leader’s college / institution *',exact:true}).fill('Preview Institute');
  await page.getByRole('option',{name:'Other college / institution',exact:true}).click();
  await page.getByRole('textbox',{name:'Enter college / institution name *',exact:true}).fill('Preview Institute of Technology');
  await page.getByRole('textbox',{name:'Team leader’s full name *',exact:true}).fill('Asha Test');
  await page.getByRole('textbox',{name:'Team leader’s contact number (10 digits) *',exact:true}).fill('9876543210');
  await page.getByRole('textbox',{name:'Email Address *',exact:true}).fill('asha@example.test');
  await page.getByRole('combobox',{name:'Number of team members, including the leader *',exact:true}).selectOption('4');
  await page.getByRole('combobox',{name:'Previous hackathon experience *',exact:true}).selectOption('No');
  await page.getByRole('button',{name:'Continue to Participants',exact:true}).click();
}
