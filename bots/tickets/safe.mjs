// Text typed by strangers, made harmless before the bot repeats it.
const ZERO_WIDTH = "\u200b";

export function clean(text) {
  return text
    .replace(/\r\n?/g, "\n")
    // control characters, and characters that turn the reading direction around
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/@(?=everyone|online|here)/gi, `@${ZERO_WIDTH}`)
    // <@user>, <%role>, <#channel>, </command>, <:emoji>
    .replace(/<(?=[@%#/:])/g, `<${ZERO_WIDTH}`)
    // [harmless words](another address)
    .replace(/\](?=\()/g, `]${ZERO_WIDTH}`)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const oneLine = (text) => clean(text).replace(/\s+/g, " ");

/** Every line as a quote, and never longer than `max` characters */
export function quote(text, max) {
  const quoted = text.split("\n").map((line) => `> ${line}`).join("\n");
  const letters = Array.from(quoted);
  return letters.length <= max ? quoted : `${letters.slice(0, max - 1).join("")}…`;
}
