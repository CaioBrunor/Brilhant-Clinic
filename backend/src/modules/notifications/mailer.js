import nodemailer from "nodemailer";
import { env } from "../../config/env.js";

const TIMEOUT_MS = 10 * 1000;

// Remetente de e-mail por SMTP. Devolve null quando o SMTP nao esta configurado: o recurso que
// depende de e-mail fica indisponivel e nada e simulado. Esta camada nunca registra host,
// usuario, senha nem destinatario; quem chama decide o que vai para o log.
export function createMailer(config = env) {
  if (!config.SMTP_HOST) return null;

  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    // Com STARTTLS (ex.: porta 587), recusa seguir sem TLS: a senha do SMTP e o codigo nao
    // podem trafegar em texto puro se o servidor deixar de oferecer a atualizacao.
    requireTLS: !config.SMTP_SECURE,
    tls: { minVersion: "TLSv1.2" },
    // A mensagem nunca le arquivo local nem baixa URL como anexo ou conteudo.
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
    dnsTimeout: TIMEOUT_MS,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });

  return {
    send: ({ to, subject, text, html }) =>
      transport.sendMail({ from: config.MAIL_FROM, to, subject, text, html }),
  };
}
