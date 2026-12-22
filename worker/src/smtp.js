import { connect } from "cloudflare:sockets";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function b64(value) {
  return btoa(value);
}

async function readReply(reader, buffer) {
  let text = buffer;
  while (!/\r\n/.test(text) || !/^\d{3} /m.test(text.split("\r\n").filter(Boolean).pop() || "")) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    const lines = text.split("\r\n").filter(Boolean);
    const last = lines[lines.length - 1] || "";
    if (/^\d{3} /.test(last)) break;
  }
  return text;
}

async function writeLine(writer, line) {
  await writer.write(encoder.encode(line + "\r\n"));
}

function expect(reply, code) {
  if (!reply.includes(String(code))) {
    throw new Error("SMTP reply " + reply.trim());
  }
}

export async function sendProtonMail({ user, token, to, replyTo, subject, text }) {
  const socket = connect(
    { hostname: "smtp.protonmail.ch", port: 587 },
    { secureTransport: "starttls" }
  );
  let reader = socket.readable.getReader();
  let writer = socket.writable.getWriter();
  let buffer = "";

  buffer = await readReply(reader, buffer);
  expect(buffer, 220);

  await writeLine(writer, "EHLO consulting.ezralabsai.dev");
  buffer = await readReply(reader, "");
  expect(buffer, 250);

  await writeLine(writer, "STARTTLS");
  buffer = await readReply(reader, "");
  expect(buffer, 220);

  reader.releaseLock();
  writer.releaseLock();
  const secure = socket.startTls();
  reader = secure.readable.getReader();
  writer = secure.writable.getWriter();

  await writeLine(writer, "EHLO consulting.ezralabsai.dev");
  buffer = await readReply(reader, "");
  expect(buffer, 250);

  await writeLine(writer, "AUTH LOGIN");
  buffer = await readReply(reader, "");
  expect(buffer, 334);
  await writeLine(writer, b64(user));
  buffer = await readReply(reader, "");
  expect(buffer, 334);
  await writeLine(writer, b64(token));
  buffer = await readReply(reader, "");
  expect(buffer, 235);

  await writeLine(writer, "MAIL FROM:<" + user + ">");
  buffer = await readReply(reader, "");
  expect(buffer, 250);
  await writeLine(writer, "RCPT TO:<" + to + ">");
  buffer = await readReply(reader, "");
  expect(buffer, 250);
  await writeLine(writer, "DATA");
  buffer = await readReply(reader, "");
  expect(buffer, 354);

  const body = [
    "From: Ezra Labs AI <" + user + ">",
    "To: " + to,
    "Reply-To: " + replyTo,
    "Subject: " + subject,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    text.replace(/\n\./g, "\n.."),
    "."
  ].join("\r\n");
  await writer.write(encoder.encode(body + "\r\n"));
  buffer = await readReply(reader, "");
  expect(buffer, 250);

  await writeLine(writer, "QUIT");
  await writer.close();
  reader.releaseLock();
}
