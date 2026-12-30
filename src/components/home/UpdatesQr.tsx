import { QRCodeSVG } from 'qrcode.react';
import { WHATSAPP_GROUP_URL } from '../../lib/eventInfo';

export default function UpdatesQr() {
  return <QRCodeSVG value={WHATSAPP_GROUP_URL} size={184} level="M" marginSize={4} title="QR code: join the Srusti TechHack 3.0 WhatsApp group" />;
}
