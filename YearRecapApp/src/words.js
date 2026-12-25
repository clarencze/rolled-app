// Puts the text into the recap. "words" is { slot: { title, text } }, with one slot per month of a year or week of a
// month. A slot without any keeps the app's own text.
export function withWords(story, words) {
  return story.map((c) => {
    const own = c.type === 'month' && words[c.slot];
    if (!own) return c;
    const plain = c.plain ?? { name: c.name, say: c.say, seconds: c.seconds };
    return { ...c, plain, name: own.title, say: own.text, written: true, seconds: plain.seconds + Math.min(2.4, own.text.length / 45) };
  });
}
