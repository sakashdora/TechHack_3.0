import { ExternalLink } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useId, useState } from 'react';
import { WHATSAPP_GROUP_URL } from '../lib/eventInfo';

interface WhatsAppJoinProps {
  teamCode: string;
  leaderPhone: string;
  onJoined: (joinedAt: string) => void;
}

/** Compulsory step after registration. WhatsApp cannot report who joined, so the leader confirms it here. */
export function WhatsAppJoin({ teamCode, leaderPhone, onJoined }: WhatsAppJoinProps) {
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const titleId = useId();

  async function confirm() {
    if (!checked || saving) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/registrations/whatsapp-joined', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamCode, leaderPhone }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.whatsappJoinedAt) {
        throw new Error(json?.error || 'Could not save your confirmation. Please try again.');
      }
      onJoined(json.whatsappJoinedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your confirmation. Please try again.');
      setSaving(false);
    }
  }

  return (
    <section className="reg-wa no-print" aria-labelledby={titleId}>
      <div className="reg-wa-copy">
        <h3 id={titleId}>Join the official WhatsApp group</h3>
        <p>
          This is compulsory for every team. Schedule changes, the team announcement and workshop details are shared
          there. Your check-in pass stays locked until you confirm.
        </p>
        <a className="reg-wa-open" href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">
          Open WhatsApp group <ExternalLink size={15} aria-hidden="true" />
        </a>
        <label className="reg-wa-check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>I am the team leader. I have joined the group and will make sure every team member joins too.</span>
        </label>
        {error && <p role="alert" className="reg-wa-error">{error}</p>}
        <button type="button" className="reg-next" disabled={!checked || saving} onClick={() => void confirm()}>
          {saving ? 'Saving…' : 'Confirm we have joined'}
        </button>
      </div>
      <figure className="reg-wa-qr">
        <QRCodeSVG value={WHATSAPP_GROUP_URL} size={168} level="M" marginSize={3} title="QR code: join the Srusti TechHack 3.0 WhatsApp group" />
        <figcaption>Scan with your phone</figcaption>
      </figure>
    </section>
  );
}
