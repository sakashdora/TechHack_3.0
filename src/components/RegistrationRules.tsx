import { useRef, useState } from 'react';
import { CONDUCT_RULES } from '../lib/registrationDetails';

export function RegistrationRules({ trackRules = [] }: { trackRules?: string[] }) {
  return <div className="reg-rules-copy">
    <h3>Rules &amp; code of conduct</h3>
    <ul>{CONDUCT_RULES.map(rule => <li key={rule}>{rule}</li>)}</ul>
    {trackRules.length > 0 && <><h4>Your track requirements</h4><ul>{trackRules.map(rule => <li key={rule}>{rule}</li>)}</ul></>}
  </div>;
}

export function RegistrationRulesDialog({ accepted, onAccept, trackRules }: {
  accepted: boolean; onAccept: () => void; trackRules: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [checked, setChecked] = useState(false);
  return <div className="reg-rules-gate">
    <p>{accepted ? 'The team leader has acknowledged the rules.' : 'The team leader must read and acknowledge the rules before submitting.'}</p>
    <button ref={trigger} type="button" className="reg-rules-button" onClick={() => { setChecked(accepted); dialog.current?.showModal(); }}>
      {accepted ? 'Review acknowledged rules' : 'Read & acknowledge rules'}
    </button>
    <dialog ref={dialog} className="reg-rules-dialog" aria-labelledby="rules-dialog-title" onClose={() => trigger.current?.focus()}>
      <div className="reg-rules-dialog-header"><div><span>SRUSTI TECHHACK 3.0</span><h2 id="rules-dialog-title">A commitment from your team</h2></div>
        <button type="button" aria-label="Close rules dialog" onClick={() => dialog.current?.close()}>×</button></div>
      <div className="reg-rules-dialog-body"><RegistrationRules trackRules={trackRules} /></div>
      <div className="reg-rules-dialog-footer">
        <label><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} />
          <span>I am the team leader. I have read these rules and will ensure every team member respects others, maintains discipline and follows the event requirements.</span></label>
        <button type="button" className="reg-rules-button" disabled={!checked} onClick={() => { onAccept(); dialog.current?.close(); }}>Confirm acknowledgement</button>
      </div>
    </dialog>
  </div>;
}
