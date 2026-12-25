// What a photo can be about. The AI says what it sees in plain words, and this turns it into a thing worth a mention.
const name = (label, words) => [new RegExp(`\\b(${words})\\b`, 'i'), label];

// "fun" says how much a thing is worth talking about. "aside" is a short remark for when it keeps coming back.
const TOPICS = [
  { id: 'party', fun: 3, aside: 'Any excuse works.', names: [name('birthday cake', 'birthday cakes?|cakes?\\b.*\\bcandles?|candles?\\b.*\\bcakes?'), name('a wedding', 'weddings?|bride|groom'), name('balloons', 'balloons?'), name('confetti', 'confetti'), name('a party', 'party|disco')] },
  { id: 'fireworks', fun: 2.8, aside: 'You will never watch those videos back.', names: [name('fireworks', 'fireworks?|sparklers?')] },
  { id: 'concert', fun: 3.2, aside: 'Your ears would like a word.', names: [name('a concert', 'concerts?|(concert|stage|music|festival) (crowd|lights?)|stage|spotlights?|band|festival|guitarist|dj|singer')] },
  { id: 'pet', fun: 3.4, aside: 'Fair enough.', names: [name('a puppy', 'pupp(y|ies)'), name('a kitten', 'kittens?'), name('a dog', '(?<!hot )dogs?'), name('a cat', 'cats?'), name('a bunny', 'rabbits?|bunny|bunnies'), name('a hamster', 'hamsters?|guinea pigs?')] },
  { id: 'drinks', fun: 2, aside: 'That explains the energy.', names: [name('iced coffee', 'iced (coffee|latte)s?'), name('coffee', 'coffees?|lattes?|cappuccinos?|espressos?'), name('milk tea', 'milk tea|bubble tea|boba'), name('matcha', 'matcha'), name('drinks', 'cocktails?|smoothies?|milkshakes?|glass(es)? of juice')] },
  { id: 'food', fun: 2.4, aside: 'It went cold every time.', names: [
    name('hot dogs', 'hot ?dogs?'), name('ramen', 'ramen'), name('pizza', 'pizzas?'), name('sushi', 'sushi'), name('burgers', '(ham|cheese)?burgers?'), name('fried chicken', 'fried chicken|chicken wings?'), name('noodles', 'noodles?'),
    name('pasta', 'pasta|spaghetti'), name('tacos', 'tacos?|burritos?'), name('pancakes', 'pancakes?|waffles?'), name('ice cream', 'ice[ -]?cream|gelato|sundae'), name('donuts', 'do(ugh)?nuts?'), name('barbecue', 'barbecue|bbq|grilled (meat|pork|beef)|samgyeopsal'),
    name('steak', 'steaks?'), name('dumplings', 'dumplings?|dim sum'), name('fries', 'fries'), name('soup', 'soups?|stew|hot ?pot'), name('cake', 'cakes?|cupcakes?|cheesecakes?'), name('dessert', 'desserts?|cookies?|brownies?|pastr(y|ies)|chocolates?'),
    name('a sandwich', 'sandwich(es)?'), name('food', '(fried |two |boiled )?eggs?|(fried )?rice|food|meal|dish(es)?|plate of|bowl of|breakfast|lunch|dinner|salad|seafood|shrimps?|buffet'),
  ] },
  { id: 'beach', fun: 2.6, aside: 'Must be nice.', names: [name('the beach', 'beach(es)?|(sandy )?shore|sand castle'), name('the pool', '(swimming |inflatable )?pools?|pool float|swim ring|life ?buoy|inflatable ring'), name('the sea', 'ocean|sea|waves|surf(ing|board)?'), name('a boat', 'boats?|yacht|kayak')] },
  { id: 'christmas', fun: 2.5, aside: 'Subtle was not on the list.', names: [name('a Christmas tree', '(christmas|xmas|decorated|holiday) trees?'), name('presents', 'presents|gifts?|gift box(es)?'), name('Christmas lights', 'christmas|xmas|santa|ornaments?')] },
  { id: 'trip', fun: 2.2, aside: 'Home must feel ignored.', names: [name('a plane', '(air)?planes?|airport|aircraft'), name('a train', 'trains?|subway|metro'), name('the road', 'roads?|highway|car window|dashboard|windshield'), name('a tent', 'tents?|camping|campfire')] },
  { id: 'snow', fun: 2.3, aside: 'Your fingers disagree.', names: [name('a snowman', 'snow ?m[ae]n'), name('skiing', 'ski(s|ing|er|ers)?|snowboard(ing|er)?'), name('snow', 'snow(?!-capped| capped)(y|ing|fall)?')] },
  { id: 'hike', fun: 1.9, aside: 'Your screen time took a hit.', names: [name('a waterfall', 'waterfalls?'), name('the mountains', 'mountains?|hills?|cliffs?|summit'), name('the forest', 'forests?|woods|pine trees|jungle'), name('a lake', 'lakes?|river')] },
  { id: 'sky', fun: 1.7, aside: 'It never looks the same on camera.', names: [name('a sunset', 'sunsets?|sun setting|dusk'), name('a sunrise', 'sunrise|dawn'), name('the moon', '(full )?moon'), name('a rainbow', 'rainbows?')] },
  { id: 'city', fun: 2, aside: 'Going straight home is boring.', names: [name('city lights', 'city(scape)?( lights| skyline| at night)?|skyline|skyscrapers?|neon( signs?| lights?)?|downtown')] },
  { id: 'sport', fun: 2.3, aside: 'If there is a photo, it counts.', names: [name('a game', 'stadium|(basketball|football|soccer|volleyball|tennis|baseball)( game| court| match| field)?'), name('the gym', 'gym|dumbbells?|weights|treadmill|workout'), name('a bike', 'bikes?|bicycles?|cycling'), name('a skateboard', 'skate ?boards?|skatepark')] },
  { id: 'games', fun: 2.1, aside: 'The last round was never the last.', names: [name('a gaming setup', 'gaming (setup|pc|computer|chair|room)|game controllers?|video games?|console|playstation|xbox|nintendo'), name('an arcade', 'arcades?'), name('board games', 'board games?|chess|playing cards|dice')] },
  { id: 'group', fun: 2.7, aside: 'Send them these before they ask.', names: [name('the whole group', 'group of (people|friends|men|women|kids|children|students|teens|teenagers)|friends|family|(three|four|five|six|several|many) (people|friends|men|women|boys|girls)|people (sitting|standing|posing|smiling|eating|gathered)')] },
  { id: 'mirror', fun: 1.9, aside: 'The mirror had no complaints.', names: [name('mirror selfies', 'mirror( selfie)?'), name('selfies', 'selfies?')] },
  { id: 'flowers', fun: 1.6, aside: 'Soft side confirmed.', names: [name('flowers', 'flowers?|sunflowers?|roses?|tulips?|bouquets?|blossoms?|daisies')] },
  { id: 'school', fun: 1.6, aside: 'Taking the photo is not studying.', names: [name('homework', 'notebooks?|textbooks?|homework|whiteboard|classroom|worksheets?|handwritten')] },
];

// Nothing here is something to write about, so the app forgets it was ever seen.
const PRIVATE = /\b(funeral|casket|coffin|grave|cemetery|hospital|ambulance|bandage|wound|blood|injur\w*|medic\w*|pills?|nake\w*|nud\w*|underwear|lingerie|bra|shirtless|guns?|rifle|weapons?|passport|licen[cs]e|id card|credit card|bank|receipt|documents?|password|cry\w*|cigarettes?|drugs?|toilet)\b/i;
// Not the real thing, so it says nothing about what you did.
const FAKE = /\b(toys?|statues?|posters?|t-?shirts?|logos?|stickers?|plush(ie|ies)?|figurines?|billboards?|advert\w*|magazines?|screenshots?|abstract)\b/i;
// Things that are in every photo and say nothing.
const DULL = /^(man|men|woman|women|person|people|boys?|girls?|child|children|kids?|baby|someone|hands?|face|head|hair|eyes?|walls?|floor|ceiling|doors?|windows?|rooms?|bedroom|bathroom|hallway|corridor|kitchen|office|tables?|desks?|chairs?|sofa|couch|beds?|shel(f|ves)|curtains?|lamps?|lights?|clocks?|screens?|phones?|laptops?|computers?|monitors?|keyboards?|cables?|papers?|signs?|text|letters?|words?|numbers?|photos?|pictures?|images?|frames?|background|foreground|shapes?|circles?|squares?|lines?|patterns?|colou?rs?|surfaces?|objects?|items?|things?|scenes?|views?|area|space|side|top|front|back|buildings?|houses?|streets?|trees?|grass|sky|clouds?|sun|ground|water|box(es)?|bags?|bottles?|cups?|shirts?|pants|jeans|shoes?|clothes|clothing|jackets?|dress|hats?|glasses|night|day|light|dark|close-?up|blur|orb|glow|cluster|row|pair|bunch|piece|group|lot)$/;
const STOP = /,| (?:with|in|on|at|under|over|of|and|near|by|behind|beside|next|from|to|for|inside|outside|above|below|through|against|between|around|that|which|is|are|\w+ing|parked|covered|surrounded|filled|lit|worn|placed|made) /;
const NOUNLESS = /(ing|ed|ly|y|ous|ful|ive)$/;

export const isPrivate = (seen) => PRIVATE.test(seen);
export const bare = (it) => it.replace(/^(an?|the( whole)?) /, '');

// What a photo is about: { id, it, fun, aside }, or null when it is nothing to talk about. Things that are not on the
// list above come back with "rare", and only count when they come back more than once.
export function subjectOf(seen) {
  if (!seen || PRIVATE.test(seen) || FAKE.test(seen)) return null;
  for (const { id, fun, aside, names } of TOPICS) {
    const found = names.find(([words]) => words.test(seen));
    if (found) return { id, it: found[1], fun, aside };
  }
  const first = `${seen.toLowerCase().replace(/[.]+$/, '')} `.split(STOP)[0].trim().split(' ');
  const noun = first.at(-1);
  if (first.length > 4 || !/^[a-z]{3,16}$/.test(noun) || DULL.test(noun) || NOUNLESS.test(noun)) return null;
  const single = /^(an?|the|one)$/.test(first[0]) && first.length > 1;
  if (!single && !noun.endsWith('s')) return null;
  return { id: `other:${noun}`, it: single ? `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}` : noun, fun: 1.2, rare: true };
}
// "- Photo 2: a dog." becomes "a dog".
export const tidy = (seen) => String(seen ?? '').replace(/[\p{C}\p{Extended_Pictographic}#*_"“”<>{}]/gu, ' ').replace(/^[^\p{L}\d]+/u, '').replace(/^(photo|image|picture)\s*\d*\s*[:.)-]\s*/i, '').replace(/^\d+[.):]\s*/, '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim().slice(0, 90);
