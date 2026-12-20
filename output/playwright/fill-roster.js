async (page) => {
  await page.getByRole('textbox',{name:'Full name *',exact:true}).fill('Preview Member');
  for (let i=0;i<2;i++) {
    await page.getByRole('textbox',{name:'Role / Skill *',exact:true}).nth(i).fill('Developer');
    await page.getByRole('textbox',{name:'College Roll No. / Student ID *',exact:true}).nth(i).fill('PREVIEW00'+i);
    await page.getByRole('combobox',{name:'Academic program / level *',exact:true}).nth(i).selectOption('MCA');
  }
  await page.getByRole('button',{name:'Same as team leader: Test College',exact:true}).click();
  await page.getByRole('checkbox',{name:'I confirm every team member is an eligible student and will carry a valid College/Institution photo ID card to campus check-in.',exact:true}).check();
  await page.getByRole('checkbox',{name:'We acknowledge the data-consent guideline: we will use sample data for our repository and use real community recordings or site data only with the consent of the people and authorities concerned. I agree that organisers may use our submitted team details to manage registration, contact our team and arrange check-in.',exact:true}).check();
  await page.getByRole('button',{name:'Review & submit',exact:true}).click();
}
