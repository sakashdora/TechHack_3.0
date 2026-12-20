async (page) => {
  const fields = [
    ['Team Name *', 'Preview Heritage Team'], ['Project / idea title *', 'Craft Voice Archive'],
    ['Team leader’s full name *', 'Preview Leader'], ['Mobile / WhatsApp Number (10 digits) *', '9876543210'],
    ['Email Address *', 'preview@example.test'], ['Short project description *', 'A multilingual archive of community craft knowledge.'],
    ['Planned technology stack *', 'React, Python'], ['Course / branch / department *', 'MCA'],
    ['Year / semester *', '2'], ['City *', 'Bhubaneswar'], ['State / union territory *', 'Odisha']
  ];
  for (const [name, value] of fields) await page.getByRole('textbox', {name, exact:true}).fill(value);
  await page.getByRole('combobox', {name:'Team leader’s college / institution *', exact:true}).fill('Test College');
  for (const [name, value] of [['Previous hackathon experience *','No'],['Project category *','Web application'],['Team leader’s gender *','Prefer not to say'],['Team leader’s T-shirt size *','M']]) await page.getByRole('combobox',{name,exact:true}).selectOption(value);
  await page.getByRole('button',{name:'Continue to roster',exact:true}).click();
}
