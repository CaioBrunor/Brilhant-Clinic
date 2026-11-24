import { beforeEach, describe, expect, it, vi } from "vitest";

// Nenhum SMTP real: o nodemailer e substituido e so se confere como o transporte e configurado.
const { createTransport, sendMail } = vi.hoisted(() => {
  const sendMail = vi.fn();
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});
vi.mock("nodemailer", () => ({ default: { createTransport } }));

const { createMailer } = await import("./mailer.js");

const smtp = {
  SMTP_HOST: "smtp.example.test",
  SMTP_PORT: 587,
  SMTP_SECURE: false,
  SMTP_USER: "usuario-smtp",
  SMTP_PASS: "senha-smtp",
  MAIL_FROM: "Brilhant Clinic <no-reply@example.test>",
};

describe("createMailer", () => {
  beforeEach(() => {
    createTransport.mockClear();
    sendMail.mockReset();
  });

  it("sem SMTP_HOST devolve null e nem cria transporte (nada de envio simulado)", () => {
    expect(createMailer({ ...smtp, SMTP_HOST: undefined })).toBeNull();
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("configura host, porta, credenciais e STARTTLS obrigatorio na porta 587", () => {
    createMailer(smtp);

    expect(createTransport).toHaveBeenCalledTimes(1);
    expect(createTransport.mock.calls[0][0]).toMatchObject({
      host: "smtp.example.test",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "usuario-smtp", pass: "senha-smtp" },
    });
  });

  it("exige TLS 1.2 ou mais e nunca le arquivo local nem URL ao montar a mensagem", () => {
    createMailer(smtp);

    expect(createTransport.mock.calls[0][0]).toMatchObject({
      tls: { minVersion: "TLSv1.2" },
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  });

  it("com TLS implicito (secure) nao exige STARTTLS", () => {
    createMailer({ ...smtp, SMTP_PORT: 465, SMTP_SECURE: true });

    expect(createTransport.mock.calls[0][0]).toMatchObject({ port: 465, secure: true, requireTLS: false });
  });

  it("define timeouts de conexao, saudacao, socket e DNS de no maximo 10 s", () => {
    createMailer(smtp);
    const options = createTransport.mock.calls[0][0];

    for (const key of ["connectionTimeout", "greetingTimeout", "socketTimeout", "dnsTimeout"]) {
      expect(options[key]).toBeGreaterThan(0);
      expect(options[key]).toBeLessThanOrEqual(10_000);
    }
  });

  it("send monta o e-mail com o remetente configurado e devolve o resultado do transporte", async () => {
    sendMail.mockResolvedValue({ accepted: ["maria@example.com"] });
    const mailer = createMailer(smtp);

    const result = await mailer.send({
      to: "maria@example.com",
      subject: "Assunto",
      text: "texto",
      html: "<p>html</p>",
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: "Brilhant Clinic <no-reply@example.test>",
      to: "maria@example.com",
      subject: "Assunto",
      text: "texto",
      html: "<p>html</p>",
    });
    expect(result).toEqual({ accepted: ["maria@example.com"] });
  });

  it("repassa a falha do transporte (quem chama decide o que registrar)", async () => {
    sendMail.mockRejectedValue(Object.assign(new Error("recusado"), { code: "EAUTH" }));
    const mailer = createMailer(smtp);

    await expect(
      mailer.send({ to: "maria@example.com", subject: "x", text: "x", html: "x" }),
    ).rejects.toMatchObject({ code: "EAUTH" });
  });
});
