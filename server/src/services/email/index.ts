import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';

export interface EmailMessage { to: string; subject: string; text: string }

export interface EmailProvider { send(msg: EmailMessage): Promise<void> }

/** Development driver: logs emails. Swap for SES/SendGrid/Resend by implementing EmailProvider. */
class ConsoleEmail implements EmailProvider {
  public outbox: EmailMessage[] = [];
  async send(msg: EmailMessage) {
    this.outbox.push(msg);
    if (this.outbox.length > 100) this.outbox.shift();
    logger.info({ to: msg.to, subject: msg.subject }, `[email:${env.EMAIL_FROM}] ${msg.text}`);
  }
}

export const email = new ConsoleEmail();
