import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';

export interface EmailMessage { to: string; subject: string; text: string }

export interface EmailProvider { send(msg: EmailMessage): Promise<void> }

/** Development driver: logs emails (and keeps the last 100 for tests). */
class ConsoleEmail implements EmailProvider {
  public outbox: EmailMessage[] = [];
  async send(msg: EmailMessage) {
    this.outbox.push(msg);
    if (this.outbox.length > 100) this.outbox.shift();
    logger.info({ to: msg.to, subject: msg.subject }, `[email:${env.EMAIL_FROM}] ${msg.text}`);
  }
}

/** Any SMTP service (Amazon SES, SendGrid, Mailgun, Postmark, Gmail Workspace...). */
class SmtpEmail implements EmailProvider {
  private transport = nodemailer.createTransport(env.SMTP_URL);
  async send(msg: EmailMessage) {
    await this.transport.sendMail({ from: env.EMAIL_FROM, to: msg.to, subject: msg.subject, text: msg.text });
  }
}

export const consoleEmail = new ConsoleEmail();
const provider: EmailProvider = env.EMAIL_DRIVER === 'smtp' ? new SmtpEmail() : consoleEmail;

/** Sends right now. Called by the job worker. */
export const deliverEmail = (msg: EmailMessage) => provider.send(msg);

/**
 * Application entry point: queues the email so a slow mail server never delays an API response.
 * (Imported lazily to avoid a module cycle with the job queue.)
 */
export const email = {
  async send(msg: EmailMessage) {
    const { enqueue } = await import('../../jobs/queue.js');
    await enqueue('email.send', msg);
  },
  get outbox() { return consoleEmail.outbox; },
};
