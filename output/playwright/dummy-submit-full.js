async (page) => {
  if(!await page.getByRole('button',{name:'Confirm acknowledgement',exact:true}).isDisabled()) throw new Error('Acknowledgement gate is open');
  await page.getByRole('checkbox',{name:'I am the team leader. I have read these rules and will ensure every team member respects others, maintains discipline and follows the event requirements.',exact:true}).check();
  await page.getByRole('button',{name:'Confirm acknowledgement',exact:true}).click();
  await page.getByRole('checkbox',{name:'I confirm every team member is an eligible student and will carry a valid College/Institution photo ID card to campus check-in.',exact:true}).check();
  await page.getByRole('checkbox',{name:'We acknowledge the data-consent guideline: we will use sample data for our repository and use real community recordings or site data only with the consent of the people and authorities concerned. I agree that organisers may use our submitted team details to manage registration, contact our team and arrange check-in.',exact:true}).check();
  const responsePromise=page.waitForResponse(response=>response.url().endsWith('/api/registrations') && response.request().method()==='POST');
  await page.getByRole('button',{name:'Submit registration',exact:true}).click();
  const response=await responsePromise;
  const result=await response.json();
  if(response.status()!==201) throw new Error(JSON.stringify(result));
  if(result.members.length!==4 || result.members.some(member=>!member.profile.email || !member.profile.tshirtSize)) throw new Error('Participant data lost');
  if(result.members[1].profile.whatsappPhone!=='9876500001') throw new Error('Distinct WhatsApp number lost');
  await page.getByRole('heading',{name:'Dummy Participants Check 04 is registered.',exact:true}).waitFor();
  await page.screenshot({path:'output/playwright/dummy-registration-confirmation.png',fullPage:true});
  console.log(JSON.stringify({teamCode:result.registration.teamCode,status:result.registration.status,members:result.members.length,tshirts:result.members.map(m=>m.profile.tshirtSize),allEmailsSaved:result.members.every(m=>Boolean(m.profile.email)),separateWhatsAppSaved:true}));
}
