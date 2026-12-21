import 'dotenv/config';
import { verifySmtpConnection } from '../server/email.js';

const recipient = process.argv[2];
const result = await verifySmtpConnection(recipient);

if (!result.ok) {
  console.error(`SMTP check failed (${result.mode}): ${result.error}`);
  process.exit(1);
}

console.log(`SMTP verified: ${result.user} via ${result.host}:${result.port} (From: ${result.from})`);
if (result.messageId) {
  console.log(`Test email sent to ${recipient} (messageId: ${result.messageId})`);
}
