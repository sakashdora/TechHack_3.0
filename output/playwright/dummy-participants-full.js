async (page) => {
  await page.getByRole('button',{name:'Continue to Project idea',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'A few participant details still need attention.'}).waitFor();
  const names = ['Asha Test','Biren Test','Chitra Test','Dev Test'];
  const labels = ['Member 1 · Team Leader','Member 2','Member 3','Member 4'];
  for (let i=0;i<4;i++) {
    const card=page.getByRole('region',{name:labels[i],exact:true});
    if(i) {
      await card.getByRole('textbox',{name:'Full name *',exact:true}).fill(names[i]);
      await card.getByRole('button',{name:'Same as team leader: Preview Institute of Technology',exact:true}).click();
    }
    await card.getByRole('textbox',{name:'Role / Skill *',exact:true}).fill(['Frontend','Backend','Design','Testing'][i]);
    await card.getByRole('textbox',{name:'College Roll No. / Student ID *',exact:true}).fill('DUMMYDEC21'+i);
    const program=card.getByRole('combobox',{name:'Academic program / level *',exact:true});
    const options=await program.locator('option').allTextContents();
    if(options.some(text=>/MBA|M.Sc|B.Sc|11th|12th/.test(text))) throw new Error('Removed academic option remains');
    await program.selectOption(['MCA','B.Tech / B.E.','BCA','MCA'][i]);
    await card.getByRole('textbox',{name:'Contact number *',exact:true}).fill('987654321'+i);
    if(await card.getByRole('textbox',{name:'WhatsApp number *',exact:true}).inputValue() !== '987654321'+i) throw new Error('Same-number sync failed');
    if(i===1) { await card.getByRole('checkbox',{name:'Same as contact number',exact:true}).uncheck(); await card.getByRole('textbox',{name:'WhatsApp number *',exact:true}).fill('9876500001'); }
    await card.getByRole('textbox',{name:'Email address *',exact:true}).fill(['asha','biren','chitra','dev'][i]+'@example.test');
    await card.getByRole('combobox',{name:'Gender *',exact:true}).selectOption('Prefer not to say');
    await card.getByRole('textbox',{name:'Course / branch / department *',exact:true}).fill('Computer Science');
    await card.getByRole('textbox',{name:'Year / semester *',exact:true}).fill('Year 2');
    const state=card.getByRole('combobox',{name:'State / union territory *',exact:true});
    if(await state.locator('option').count()!==37) throw new Error('State list is incomplete');
    await state.selectOption(i===1?'Maharashtra':'Odisha');
    const city=card.getByRole('combobox',{name:'City *',exact:true});
    if(i===2) { await city.selectOption('__other'); await card.getByRole('textbox',{name:'Enter city / town *',exact:true}).fill('Preview Township'); }
    else await city.selectOption(i===1?'Mumbai':i===3?'Cuttack':'Bhubaneswar');
    await card.getByRole('combobox',{name:'T-shirt size *',exact:true}).selectOption(['S','M','L','XL'][i]);
  }
  await page.getByText('4 of 4 ready',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('4 of 4 ready',{exact:true}).waitFor();
  await page.setViewportSize({width:390,height:844});
  const first=page.getByRole('region',{name:'Member 1 · Team Leader',exact:true});
  await first.screenshot({path:'output/playwright/participant-details-mobile.png'});
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) throw new Error('Mobile overflow');
  await page.setViewportSize({width:1440,height:1000});
  await first.screenshot({path:'output/playwright/participant-details-desktop.png'});
  await page.getByRole('button',{name:'Continue to Project idea',exact:true}).click();
  await page.getByRole('heading',{name:'What will your team build?',exact:true}).waitFor();
}
