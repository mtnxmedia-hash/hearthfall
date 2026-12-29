// The chapters the endless story is made from. Each tale casts people who remember something, asks for something, and leaves a mark.
// make(E) picks the cast, or returns null when the tale cannot happen now. beats(v, E) lists what happens. pick(key, v, E) is a choice. close(v, E) is how it is remembered.
// E is the engine in endless.js. Lines are [speaker, text] or ['soul', text, person].
import { landOf, why } from './abroad.js';
const M = t => ['maren', t], R = t => ['rowan', t], O = t => ['osric', t], T = t => ['tamsin', t], S = (f, t) => ['soul', t, f];
const he = (f, a, b) => f.f ? b : a; // he/she, his/her, him/her

export const TALES = {
  // ---------- New faces ----------
  refuge: {
    w: () => 3, title: 'Someone at the gate',
    make: E => ({ a: E.fresh(), p: E.place(55, 105), n: E.int(3, 5) }),
    card: (v, E) => `${E.f(v.a).n} came out of the trees at first light, with ${E.words(v.n)} people behind ${he(E.f(v.a), 'him', 'her')} and nothing in their hands.`,
    beats: (v, E) => { const a = E.f(v.a); return [
      { title: 'Someone at the gate', hint: `Hear what ${a.n} has to say.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, E.pick(v, 1, [`I was a ${a.r}. Then I was a ${a.r} with a sword at my door. Now I’m whatever you say I am.`, `They took the roof first, for the beams. Then they came back for us.`, `We followed your smoke for nine days. The children think it’s a story I made up.`])), S(v.a, `There are ${E.words(v.n)} of us. We’ll work. We just need somebody to stop walking us in circles.`), ...(E.S.n > 3 ? [M(E.pick(v, 2, ['You know what I’ll say about the stores. You also know I’ll stop saying it.', 'They’ve heard of you, Rowan. That’s why they came here and not the next valley.'])) ] : [M('Our stores are ours, Rowan. But so is the gate. Your word.')]),
        { choice: [{ text: 'Come in. There’s room at the fire. (60 food, 2 villagers join)', key: 'in', then: [S(v.a, 'Just like that? …No. Don’t explain it. Just like that is fine.')] }, { text: `You can stay if you help me get your things back`, key: 'earn', then: [S(v.a, `Our cart is still out by ${v.p.n}. So are the people who took it.`)] }, { text: 'Not here. Keep walking', key: 'out', then: [S(v.a, 'I’ll remember the way you said that. I don’t mean it as a threat. I just will.')] }] }] },
      ...(v.c === 'earn' ? [{ title: 'What was taken', hint: `Take the cart back from the raiders at ${v.p.n}.`, goal: [{ k: 'kill', at: v.p, m: 0.8, label: 'Drive the thieves off' }], end: [S(v.a, 'That’s my mother’s kettle. Of everything they could have kept. Thank you.')] }] : []),
    ]; },
    pick(k, v, E) { if (k === 'in') { E.cost({ food: 60 }); E.join('villager', 2); E.tag(v.a, 'in', 35); E.f(v.a).k = 'here'; } if (k === 'earn') { E.f(v.a).k = 'here'; } if (k === 'out') { E.tag(v.a, 'out', -35); E.f(v.a).k = 'away'; } },
    close(v, E) { const a = E.f(v.a); if (v.c === 'earn') { E.tag(v.a, 'saved', 45); E.join('villager', 2); } return { in: `You let ${a.n} in, and asked for nothing`, earn: `You fought for ${a.n}’s cart, and ${he(a, 'he', 'she')} stayed`, out: `You turned ${a.n} away at the gate` }[v.c]; },
    lose(v, E) { E.tag(v.a, 'out', -10); return [`${E.f(v.a).n} never got the cart back`, [S(v.a, 'Forget it. It was only everything we had.')]]; },
  },
  toll: {
    w: () => 3, title: 'The toll road',
    make: E => ({ a: E.fresh(), b: E.fresh('foe'), p: E.place(70, 135) }),
    card: (v, E) => `Traders have stopped coming. The ones who still do arrive with empty carts, and they all say one name: ${E.f(v.b).n}.`,
    beats: (v, E) => { const a = E.f(v.a), b = E.f(v.b), x = he(b, 'he', 'she'); return [
      { title: 'The toll road', hint: `Speak with ${a.n}, a ${a.r} who paid the toll.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, `${b.n} sits by ${v.p.n} and calls it a toll. A third of the cart going in. A third of what’s left going out.`), S(v.a, E.pick(v, 1, [`I asked what the toll was for. ${x === 'he' ? 'He' : 'She'} said, “For having met me.”`, 'I’ve been robbed before. Never by someone who gave me a receipt.', `The last one who argued is still there. ${x === 'he' ? 'He' : 'She'} uses him to mark the turning.`])), O('A bandit with a ledger. I hate the clever ones.')] },
      { title: `${b.n}’s toll`, hint: `Fight your way to ${b.n} at ${v.p.n}. Take soldiers.`, goal: [{ k: 'kill', at: v.p, m: 1, boss: v.b, label: `Beat ${b.n}` }], end: [S(v.b, E.pick(v, 2, ['All right! All right. You hit like someone with a point to make.', 'Stop. I can count, and I’ve run out of people.', 'Ha. So the hearth lord does come out in person. I lost a bet.'])), S(v.b, `I had ${E.words(E.int2(v, 3, 9))} winters of nothing. Then I found out people will pay you to stand in a road. What would you have done?`),
        { choice: [{ text: 'Go. If I see you on that road again, you’ll stay on it', key: 'spare', then: [S(v.b, 'You’ll regret it or you won’t. I honestly couldn’t tell you which.')] }, { text: 'You can count, and you can fight. Work for me', key: 'hire', then: [S(v.b, 'For wages? …Actual wages? Nobody has ever tried that.')] }, { text: 'This ends here', key: 'kill', then: [S(v.b, 'Fair. Somebody will come asking about me. Tell them I was winning.')] }] }] },
    ]; },
    pick(k, v, E) { const b = E.f(v.b); if (k === 'spare') { E.tag(v.b, 'spared', 30); b.k = 'away'; } if (k === 'hire') { E.tag(v.b, 'hired', 25); b.k = 'here'; b.r = 'captain'; E.join('spear', 2); } if (k === 'kill') { E.tag(v.b, 'killed', 0); b.k = 'dead'; } },
    close(v, E) { E.tag(v.a, 'saved', 25); E.gift({ gold: 60, wood: 40 }); const b = E.f(v.b); return { spare: `You beat ${b.n} and let ${he(b, 'him', 'her')} go`, hire: `You beat ${b.n}, then hired ${he(b, 'him', 'her')}`, kill: `You killed ${b.n} on the toll road` }[v.c]; },
    lose(v, E) { E.f(v.b).k = 'foe'; E.tag(v.b, 'won', -20); return [`${E.f(v.b).n} still holds the road`, [O(`So ${E.f(v.b).n} keeps the road. For now. I’ve written the name down.`)]]; },
  },
  lost: {
    w: () => 3, title: 'A small coat',
    make: E => ({ a: E.someone(f => f.k === 'here' && f.g > -10) || E.fresh(), b: E.fresh('child'), p: E.place(60, 120), h: E.int(0, 1) }),
    card: (v, E) => `There is a small coat on the hook by the hall door. It has been there since yesterday, and nobody has come for it.`,
    beats: (v, E) => { const a = E.f(v.a), b = E.f(v.b), x = he(b, 'he', 'she'); return [
      { title: 'A small coat', hint: `Speak with ${a.n}.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, `It’s ${b.n}. ${x === 'he' ? 'He' : 'She'}’s nine. ${x === 'he' ? 'He' : 'She'} went after a goat, and the goat came back.`), S(v.a, `Somebody saw ${he(b, 'him', 'her')} near ${v.p.n}. Please. I’ve called until I can’t.`)] },
      { title: `Looking for ${b.n}`, hint: `Search around ${v.p.n}.`, goal: [{ k: 'search', at: v.p, label: `Find ${b.n}` }], time: 420, end: [S(v.b, E.pick(v, 1, ['I wasn’t lost. I knew where I was. I didn’t know where you were.', 'Is the goat all right? Everyone always forgets about the goat.', 'There were men with a fire. I stayed very flat, like you’re supposed to.']))] },
      { title: 'The way home', hint: `${b.n} follows you. Keep ${he(b, 'him', 'her')} away from trouble, and walk back to the hall.`, goal: [{ k: 'escort', who: v.b, at: 'here', amb: v.h ? 0.45 : 0, label: `Bring ${b.n} home` }], end: [S(v.a, `Give me that child. Give me… ${b.n}. You’re freezing. Where is your coat?`), S(v.b, 'On the hook. Where you said to leave it.'), S(v.a, 'I have nothing to give you for this. I want you to know I looked.')] },
    ]; },
    close(v, E) { E.tag(v.a, 'saved', 45); E.tag(v.b, 'saved', 60); E.f(v.a).k = E.f(v.b).k = 'here'; E.kin(v.b, v.a); return `You found ${E.f(v.b).n} at ${v.p.n} and walked ${he(E.f(v.b), 'him', 'her')} home`; },
    lose(v, E) { E.f(v.b).k = 'dead'; E.tag(v.a, 'lost', -30); return [`${E.f(v.b).n} never came home from ${v.p.n}`, [S(v.a, 'I’m not angry with you. I’m going to be. But not today.')]]; },
  },
  oldmap: {
    w: () => 2, title: 'The ninth gate',
    make: E => ({ a: E.fresh(), p: E.place(65, 125), q: E.place(65, 140), g: E.int(8, 16) * 10 }),
    card: (v, E) => `Vael had nine gates. The songs only name eight.`,
    beats: (v, E) => { const a = E.f(v.a); return [
      { title: 'The ninth gate', hint: `Speak with ${a.n}.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, E.pick(v, 1, ['My grandmother swept floors in Vael. She stole one thing in forty years, and it was this map.', 'I bought this from a man who was laughing. I think he thought it was a joke.', 'I found this sewn into a coat. The coat was very good. The map may be better.'])), S(v.a, `See this mark, by ${v.p.n}? It’s in your family’s hand. I checked it against the seal on your hall.`)] },
      { title: 'A mark on a map', hint: `Something is buried near ${v.p.n}. Search for it.`, goal: [{ k: 'search', at: v.p, label: 'Find the first mark' }], end: [R(E.pick(v, 2, ['A box of nails and a note. “Not here. He would look here.” That’s my grandfather’s hand.', 'An empty chest, with a second map scratched inside the lid. We were never a trusting family.', 'A child’s wooden sword, wrapped in oilcloth. And under it, a direction.']))] },
      { title: 'The second mark', hint: `The trail leads to ${v.q.n}. Others may be following it.`, goal: [{ k: 'search', at: v.q, amb: 0.6, label: 'Find what was hidden' }], end: [R(`Gold. ${v.g * 2} pieces, and a list of names. The people who built the ninth gate. The note says they were never paid.`), S(v.a, 'Some of those names are still about, you know. Their children, at least.'),
        { choice: [{ text: 'Pay them. Every name on the list', key: 'pay', then: [S(v.a, 'All of it? …I came here for a share, you know. I don’t think I want one now.')] }, { text: 'Half for the names, half for the walls', key: 'half', then: [S(v.a, 'That’s fair. It’s only fair, but it’s fair.')] }, { text: 'It was buried for my family, and I’m what’s left of it', key: 'keep', then: [S(v.a, 'It’s your gold. It was always somebody’s gold.')] }] }] },
    ]; },
    pick(k, v, E) { E.gift({ gold: k === 'keep' ? v.g * 2 : k === 'half' ? v.g : 0 }); E.tag(v.a, k === 'keep' ? 'cheated' : 'honoured', k === 'pay' ? 45 : k === 'half' ? 15 : -25); E.f(v.a).k = k === 'keep' ? 'away' : 'here'; if (k === 'pay') { E.all(8); E.join('villager', 1); } if (k === 'keep') E.all(-4); },
    close: (v, E) => ({ pay: 'You paid the builders of the ninth gate, two generations late', half: 'You split the gold of the ninth gate with its builders', keep: 'You found the gold of the ninth gate and kept it' })[v.c],
    lose: (v, E) => ['The ninth gate kept its secret', [S(v.a, 'Maybe it’s better in the song.')]],
  },
  hunger: {
    w: E => E.res('food') > 80 ? 2.5 : 0.6, title: 'Black wheat',
    make: E => ({ a: E.someone(f => f.k === 'away' && f.g > -60) || E.fresh(), p: E.place(80, 140), n: E.round(80 + E.S.n * 6 + Math.min(500, E.res('food') * 0.25), 10) }),
    card: (v, E) => `The wheat came up black in the next valley. You can smell it when the wind turns.`,
    beats: (v, E) => { const a = E.f(v.a); return [
      { title: 'Black wheat', hint: `Hear ${a.n} out.`, goal: [{ k: 'meet', who: v.a }], end: [...(E.had(v.a, 'out') ? [S(v.a, 'I know. You sent me away once. I’d still rather ask you than watch them go hungry.')] : []), S(v.a, `There are forty of us camped by ${v.p.n}. The wheat is black to the root. We have about four days.`), M(`${v.n} food would see them through. It would also be ${v.n} food.`),
        { choice: [{ text: `I’ll bring it myself. All ${v.n}`, key: 'all', then: [S(v.a, 'Yourself? …I’ll tell them to put a clean shirt on.')] }, { text: 'I can spare half', key: 'half', then: [S(v.a, 'Half is twenty people. I’ll have to think about which twenty.')] }, { text: 'We have our own winter coming', key: 'no', then: [S(v.a, 'Everyone does. That’s what makes it a question.')] }] }] },
      ...(v.c && v.c !== 'no' ? [{ title: 'Bread for strangers', hint: `Carry the food to the camp at ${v.p.n} before they starve.`, time: 300, goal: [{ k: 'bring', at: v.p, res: { food: v.c === 'all' ? v.n : Math.round(v.n / 2) }, label: 'Bring the food' }], end: [S(v.a, v.c === 'all' ? E.pick(v, 1, ['You carried it. You. They’re going to be unbearable about this for years.', 'There’s a woman back there naming a baby after you. I told her to wait and see how you turn out.']) : 'It’s a start. They’re not looking at you because they’re angry. They’re counting.')] }] : []),
    ]; },
    close(v, E) { const a = E.f(v.a); if (v.c === 'no') { E.tag(v.a, 'refused', -40); a.k = 'away'; return `You kept your grain when ${a.n}’s people starved`; } E.tag(v.a, 'fed', v.c === 'all' ? 55 : 15); if (v.c === 'all') E.all(5); return v.c === 'all' ? `You carried bread to ${a.n}’s people yourself` : `You sent ${a.n}’s people half of what they needed`; },
    lose(v, E) { E.tag(v.a, 'refused', -35); return [`The bread came too late for ${E.f(v.a).n}’s people`, [S(v.a, 'You said you’d come. That was the part that kept them sitting there.')]]; },
  },
  fever: {
    w: E => E.here().length >= 1 ? 2 : 0, title: 'The coughing house',
    make: E => { const a = E.someone(f => f.k === 'here'); if (!a) return null; return { a, b: E.someone(f => f.k === 'here' && f.id !== a) || E.fresh(), d: E.fresh('healer'), p: E.place(55, 115), q: E.place(65, 130) }; },
    card: (v, E) => 'It started in one house. By evening they had marked four doors with chalk, and run out of chalk.',
    beats: (v, E) => { const a = E.f(v.a), b = E.f(v.b); return [
      { title: 'The coughing house', hint: `Find ${E.f(v.d).n}, the healer.`, goal: [{ k: 'meet', who: v.d }], end: [S(v.d, `River fever. I’ve seen it empty a town. ${a.n} has it, and so does ${b.n}.`), S(v.d, `Greyroot breaks it. It grows near ${v.p.n}, and near ${v.q.n}, if the deer have left any. I need it before the night after this one.`)] },
      { title: 'Greyroot', hint: `Search near ${v.p.n}.`, time: 360, goal: [{ k: 'search', at: v.p, label: 'Find greyroot' }], end: [R('One handful. It smells like a wet dog and a church.')] },
      { title: 'More greyroot', hint: `Search near ${v.q.n}.`, time: 360, goal: [{ k: 'search', at: v.q, label: 'Find the second patch' }], end: [R('Eaten to the ground. Three stems. That’s all that’s left.')] },
      { title: 'The last dose', hint: `Take the root back to ${E.f(v.d).n}.`, goal: [{ k: 'meet', who: v.d }], end: [S(v.d, 'It’s enough for the street. It’s enough for the street, and one of the two who are worst.'), S(v.d, `${a.n} or ${b.n}. I’ve done this before. I’d rather not do it again, so I’m asking you.`),
        { choice: [{ text: `${a.n}`, key: 'a', then: [S(v.d, 'All right. Don’t go to the other house tonight. I’ll do that part.')] }, { text: `${b.n}`, key: 'b', then: [S(v.d, 'All right. Don’t go to the other house tonight. I’ll do that part.')] }, { text: 'Half each, and we pray', key: 'half', then: [S(v.d, 'That isn’t medicine. It might be something else, though.')] }] }] },
    ]; },
    pick(k, v, E) { const kill = f => { E.tag(f, 'lost', 0); E.f(f).k = 'dead'; }; if (k === 'half') { v.x = E.int(0, 2); if (v.x < 2) { kill(v.x ? v.a : v.b); E.tag(v.x ? v.b : v.a, 'saved', 30); } else { E.tag(v.a, 'saved', 50); E.tag(v.b, 'saved', 50); } } else { kill(k === 'a' ? v.b : v.a); E.tag(k === 'a' ? v.a : v.b, 'saved', 50); } },
    close(v, E) { E.f(v.d).k = 'here'; E.tag(v.d, 'honoured', 20); const a = E.f(v.a).n, b = E.f(v.b).n; if (v.c === 'half' && v.x === 2) return `${a} and ${b} shared the last dose, and both of them lived`; const live = v.c === 'a' || (v.c === 'half' && v.x === 0) ? a : b, dead = live === a ? b : a; return `The fever took ${dead}. You ${v.c === 'half' ? 'split the dose, and' : 'chose, and'} ${live} lived`; },
    lose(v, E) { E.f(v.a).k = 'dead'; E.f(v.d).k = 'here'; return [`The fever took ${E.f(v.a).n} before the greyroot came`, [S(v.d, 'You were quick. It was quicker. That’s all it ever is.')]]; },
  },
  mason: {
    w: E => E.wish() ? 2 : 0, title: 'The mason’s bet',
    make: E => { const q = E.wish(); return q && { a: E.someone(f => f.r === 'mason' && f.k !== 'dead' && f.k !== 'foe') || E.fresh('mason'), q }; },
    card: (v, E) => 'A stranger has been walking round your town all morning, knocking on the walls and shaking their head.',
    beats: (v, E) => { const a = E.f(v.a); return [
      { title: 'The mason’s bet', hint: `Speak with ${a.n}.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, E.pick(v, 1, ['Who built this? No, don’t tell me. I want to be able to eat with them.', 'It’s standing up. I’ll give you that. A lot of things stand up until they don’t.'])), S(v.a, `I’ll bet you ${v.q.gold} gold you can’t raise me a ${v.q.name.toLowerCase()} before I run out of beer.`)] },
      { title: 'The mason’s bet', hint: `${v.q.how}`, time: 600, goal: [{ k: 'have', kind: v.q.kind, lvl: v.q.lvl, n: v.q.n, label: `Raise a ${v.q.name.toLowerCase()}` }], end: [S(v.a, 'Hm. Hm! …The corner’s off by a thumb. Nobody will ever know but me, and I’ll never forgive it.'), S(v.a, 'Here’s your gold. And here’s me, if you’ve a bed. I want to see what you do next.')] },
    ]; },
    close(v, E) { E.gift({ gold: v.q.gold, stone: 60 }); E.tag(v.a, 'honoured', 30); E.f(v.a).k = 'here'; return `You won ${E.f(v.a).n}’s bet, and the mason moved in`; },
    lose(v, E) { E.tag(v.a, 'won', 5); E.cost({ gold: 40 }); return [`${E.f(v.a).n} won the bet, and drank to it`, [S(v.a, 'That’s forty gold. Don’t look like that. You were close, and I’m thirsty.')]]; },
  },
  feud: {
    w: E => E.here().length >= 2 ? 2.4 : 0, title: 'Two sides of a fence',
    make: E => { const a = E.someone(f => f.k === 'here'), b = E.someone(f => f.k === 'here' && f.id !== a); return a && b ? { a, b, s: E.seed() } : null; },
    card: (v, E) => `${E.f(v.a).n} and ${E.f(v.b).n} have not spoken in a month. This morning, one of them spoke. It was a mistake.`,
    beats: (v, E) => { const a = E.f(v.a), b = E.f(v.b), [q, x, y] = E.pick(v, 1, [['the well', `${b.n} dug it. I dug the first one, and ${he(b, 'he', 'she')} filled it in to make a point.`, `It was a hole. I’ve seen graves with more water in them.`], ['a fence', `It moves. Every night it moves. A hand’s width, always my way.`, `Fences don’t walk. ${a.n} drinks.`], ['a knife', `It was my brother’s. It’s got his mark on it. ${he(b, 'He', 'She')} cuts cheese with it.`, `I bought it. If ${a.n}’s brother sold it, that’s between the two of them.`], ['a debt', `Twenty gold, over the winter. We shook on it.`, `We shook on ten. ${a.n} always hears double.`]]); return [
      { title: 'Two sides of a fence', hint: `Hear ${a.n} first.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, `It’s about ${q}. ${x}`)] },
      { title: 'The other side', hint: `Now hear ${b.n}.`, goal: [{ k: 'meet', who: v.b }], end: [S(v.b, `So you’ve been told. Good. ${y}`), O('I once saw a war start over less. I was in it. It was a very stupid war.'),
        { choice: [{ text: `${a.n} is right`, key: 'a', then: [S(v.b, 'Then I know where I stand. About a hand’s width further off than I was.')] }, { text: `${b.n} is right`, key: 'b', then: [S(v.a, 'I see. No, I do. I see exactly.')] }, { text: 'You’re both wrong, and you’ll mend it together. Start today', key: 'both', then: [S(v.a, 'Together? With that?'), S(v.b, 'First thing we’ve agreed on in a month.')] }] }] },
      ...(v.c === 'both' ? [{ title: 'Something to build', hint: 'Give them a job worth arguing about. Press G and send at least 2 villagers to build and repair.', goal: [{ k: 'work', n: 2, label: 'Put people to building' }], end: [S(v.b, `${a.n} holds a hammer like a fish.`), S(v.a, `${b.n} talks like one. …Pass me that beam.`)] }] : []),
    ]; },
    pick(k, v, E) { if (k === 'both') { E.tag(v.a, 'judged', 6); E.tag(v.b, 'judged', 6); } else { E.tag(k === 'a' ? v.a : v.b, 'judged', 18); E.tag(k === 'a' ? v.b : v.a, 'wronged', -42); } },
    close(v, E) { const a = E.f(v.a), b = E.f(v.b); if (v.c === 'both') { E.tag(v.a, 'honoured', 14); E.tag(v.b, 'honoured', 14); return `You made ${a.n} and ${b.n} mend it together`; } const l = v.c === 'a' ? b : a; if (l.g < -20) { l.k = 'away'; } return `You took ${v.c === 'a' ? a.n : b.n}’s side, and ${l.n} ${l.k === 'away' ? 'left in the night' : 'has not forgotten it'}`; },
    lose: (v, E) => [`${E.f(v.a).n} and ${E.f(v.b).n} are still not speaking`, []],
  },
  wedding: {
    w: E => E.here().filter(f => f.r !== 'child' && f.g > 0).length >= 2 ? 2 : 0, title: 'A table long enough',
    make: E => { const ok = f => f.k === 'here' && f.r !== 'child' && f.g > 0 && !f.t.includes('wed'), a = E.someone(ok), b = E.someone(f => ok(f) && f.id !== a); return a && b ? { a, b, x: E.chance(0.45), n: E.round(100 + E.S.n * 5, 10), h: E.someone(f => ['foe', 'away'].includes(f.k) && f.g < -25) || 0 } : null; },
    card: (v, E) => `${E.f(v.a).n} and ${E.f(v.b).n} are getting married. They told Maren first, and then they told everyone else by asking them not to say anything.`,
    beats: (v, E) => { const a = E.f(v.a), b = E.f(v.b), h = v.h && E.f(v.h); return [
      { title: 'A table long enough', hint: `Give ${a.n} your blessing, and bring ${v.n} food for the feast.`, goal: [{ k: 'bring', who: v.a, res: { food: v.n }, label: 'Food for the feast' }], end: [S(v.a, 'We want it at the hearth. Where the coal was put down. If that isn’t strange.'), S(v.b, `${a.n} thinks it’s strange. I think it’s the least strange thing here.`), M('Your father had a table that sat two hundred. This one’s made of doors. I like it better.')] },
      ...(v.x ? [{ title: 'Uninvited', hint: h ? `${h.n} has come to the wedding. Defend the hall.` : 'Raiders saw the lights. Defend the hall.', night: 1, goal: [{ k: 'raid', waves: [0.8, 0.6], boss: v.h || 0, label: 'Defend the feast' }], end: [...(h ? [S(v.h, 'I heard there was a party. I used to get asked to those.')] : []), S(v.b, 'I would like it written down that I was married with an axe in my hand.')] }] : [{ title: 'One dance', hint: 'Stand at the fire with them for a while.', goal: [{ k: 'hold', at: { x: 0, z: 11, n: 'the fire' }, t: 20, label: 'Stay for the dancing' }], end: [O('I don’t dance. That was my knee. It does that.')] }]),
    ]; },
    close(v, E) { E.tag(v.a, 'wed', 25); E.tag(v.b, 'wed', 25); E.kin(v.a, v.b); E.all(4); E.join('villager', 1); if (v.x && v.h) { E.f(v.h).k = 'away'; E.tag(v.h, 'beaten', -5); } return `${E.f(v.a).n} and ${E.f(v.b).n} were married at the hearth${v.x ? ', between two attacks' : ''}`; },
    lose: (v, E) => [`${E.f(v.a).n} and ${E.f(v.b).n} married quietly, without a feast`, [M('They did it behind the store. Two witnesses and a dog. They looked happy enough.')]],
  },
  wall: {
    w: E => 1.4, title: 'Lights on the ridge', make: E => ({ s: E.seed(), l: E.hater() || 0, n: E.need() }),
    card: (v, E) => v.l ? `The fires on the ridge are set out in straight lines. Bandits don’t do that. Soldiers do.` : 'There are fires on the ridge again. More than last time.',
    beats: (v, E) => { const l = v.l && landOf(v.l); return [
      { title: 'Lights on the ridge', hint: 'Speak with Osric.', goal: [{ k: 'meet', who: 'osric' }], end: [O(l ? `${l.adj} colours. ${E.ruler(v.l)} has a long memory, and longer boats.` : E.pick(v, 1, ['Not Ash. Not anybody. Just people who’ve noticed we have a roof.', 'They’ve been counting us for two days. It’s what I’d do.'])), O('We’ve got until dark. I’d want eight good soldiers and somebody on the gate.')] },
      { title: 'Before dark', hint: 'Train soldiers and mend the walls. They come when you are ready, or when the time runs out.', soft: 150, goal: [{ k: 'army', n: v.n, label: 'Have soldiers ready' }], end: [O('That’ll do. That’ll have to.')] },
      { title: 'The ridge comes down', hint: 'Hold the hall.', night: 1, goal: [{ k: 'raid', f: v.l, waves: [1, 0.8, 0.7], label: 'Hold the hall' }], end: [O(E.pick(v, 2, ['Count them. No, ours. Count ours first, always.', 'I’m too old for that. I’ve been too old for that for eleven years.', 'They’ll tell it differently at home. We’ll have been twelve feet tall.']))] },
    ]; },
    close(v, E) { E.gift({ gold: 80, iron: 25 }); E.all(3); if (v.l) E.shift(v.l, 12); return v.l ? `You threw ${landOf(v.l).adj} soldiers back from your walls` : 'You held the hall against the fires on the ridge'; },
    lose: (v, E) => ['The ridge burned, and so did half the yard', []],
  },

  // ---------- People who remember ----------
  debt: {
    w: E => E.any(f => f.k === 'away' && f.g >= 20 && E.owes(f)) ? 5 : 0, title: 'A debt comes home',
    make: E => { const a = E.someone(f => f.k === 'away' && f.g >= 20 && E.owes(f)); return a && { a, b: E.someone(f => f.k === 'foe') || E.fresh('foe'), p: E.place(80, 140) }; },
    card: (v, E) => `${E.f(v.a).n} is back. ${E.recall(v.a)} That was ${E.ago(v.a)}.`,
    beats: (v, E) => { const a = E.f(v.a), b = E.f(v.b); return [
      { title: 'A debt comes home', hint: `Speak with ${a.n}.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, E.had(v.a, 'spared') ? 'You could have finished me. I’ve thought about it every day since, mostly in the mornings.' : E.had(v.a, 'fed') ? 'My people still talk about that bread. It gets bigger every year.' : 'I told you I’d remember. This is me remembering.'), S(v.a, `${b.n} is gathering people by ${v.p.n}. They mean to come here. I know, because they asked me to come with them.`), S(v.a, 'I said I’d think about it. I came here instead. I brought friends.')] },
      { title: 'First blow', hint: `Strike ${b.n}’s camp at ${v.p.n} before they march.`, start: v2 => { if (!v2.g) { v2.g = 1; E.join('spear', 2); E.join('archer', 1); } }, goal: [{ k: 'kill', at: v.p, m: 1.1, boss: v.b, label: `Break ${b.n}’s camp` }], end: [S(v.b, `${a.n}. Of course. You always did have a soft spot for a warm fire.`), S(v.a, 'It isn’t the fire.'),
        { choice: [{ text: `${a.n}, it’s your call`, key: 'theirs', then: [S(v.a, 'Mine? …Then go, before I think of a reason. Somebody did that for me once.')] }, { text: 'No more second chances', key: 'kill', then: [S(v.b, 'And that’s the difference between us and you, is it? Good to know.')] }] }] },
    ]; },
    pick(k, v, E) { if (k === 'theirs') { E.tag(v.b, 'spared', 25); E.f(v.b).k = 'away'; E.tag(v.a, 'honoured', 30); } else { E.tag(v.b, 'killed', 0); E.f(v.b).k = 'dead'; } },
    close(v, E) { const a = E.f(v.a); E.tag(v.a, 'paid', 10); a.k = 'here'; return `${a.n} paid you back, and ${v.c === 'theirs' ? `let ${E.f(v.b).n} go` : `${E.f(v.b).n} died for it`}`; },
    lose(v, E) { E.f(v.b).k = 'foe'; return [`${E.f(v.a).n}’s warning came to nothing`, [S(v.a, 'I tried. Write that down somewhere.')]]; },
  },
  knife: {
    w: E => E.any(f => f.k === 'away' && f.g <= -20) ? 5 : 0, title: 'The one you sent away',
    make: E => { const a = E.someone(f => f.k === 'away' && f.g <= -20); return a && { a, s: E.seed() }; },
    card: (v, E) => `${E.recall(v.a)} That was ${E.ago(v.a)}. ${E.f(v.a).n} has been counting.`,
    beats: (v, E) => { const a = E.f(v.a), x = he(a, 'He', 'She'); return [
      { title: 'The one you sent away', hint: 'Speak with Maren.', goal: [{ k: 'meet', who: 'maren' }], end: [M(`It’s ${a.n}. ${x}’s got people now. A lot of people get turned away from things, it turns out. They found each other.`), R('Did we do this?'), M('We did some of it.')] },
      { title: `${a.n}’s people`, hint: `${a.n} is coming for the hall. Beat ${he(a, 'him', 'her')}, and the rest will stop.`, goal: [{ k: 'raid', waves: [1, 0.8], boss: v.a, label: 'Hold the hall' }], end: [S(v.a, E.had(v.a, 'refused') ? 'Forty of us. I can still say the names in order. Do you want to hear them?' : E.had(v.a, 'wronged') ? 'You didn’t even wait for me to finish talking. That’s what I kept coming back to.' : E.had(v.a, 'cheated') ? 'It was only gold. I know that. It was the way you didn’t look up.' : 'You didn’t ask my name. That day. You could have asked my name.'),
        { choice: [{ text: 'You’re right. I was wrong, and I’ll say so in front of everyone', key: 'sorry', then: [S(v.a, '…I had a whole speech. It doesn’t go anywhere now.')] }, { text: 'Take gold, and go build your own fire (100 gold)', key: 'gold', then: [S(v.a, 'Is that what it costs? I always wondered.')] }, { text: 'You brought swords to my door', key: 'kill', then: [S(v.a, 'It was the only way I could get it to open.')] }] }] },
    ]; },
    pick(k, v, E) { const a = E.f(v.a); if (k === 'sorry') { a.g = 30; E.tag(v.a, 'forgiven', 0); a.k = 'here'; E.join('villager', 2); E.all(3); } if (k === 'gold') { E.cost({ gold: 100 }); a.g = 0; E.tag(v.a, 'paidoff', 0); a.k = 'away'; } if (k === 'kill') { E.tag(v.a, 'killed', 0); a.k = 'dead'; E.all(-3); } },
    close: (v, E) => ({ sorry: `You told ${E.f(v.a).n} you were wrong, and the gate opened`, gold: `You paid ${E.f(v.a).n} to go and build another fire`, kill: `${E.f(v.a).n} came back for an answer, and you gave one` })[v.c],
    lose(v, E) { E.f(v.a).k = 'foe'; return [`${E.f(v.a).n} got as far as the hall door`, []]; },
  },
  kin: {
    w: E => E.any(f => f.k === 'dead' && f.t.includes('killed') && !f.t.includes('avenged')) ? 5 : 0, title: 'A name on a grave',
    make: E => { const d = E.someone(f => f.k === 'dead' && f.t.includes('killed') && !f.t.includes('avenged')); if (!d) return null; E.tag(d, 'avenged', 0); return { d, a: E.fresh('kin'), p: E.place(55, 100), w: E.int(0, 2) }; },
    card: (v, E) => `Somebody has put flowers on ${E.f(v.d).n}’s grave. Nobody here would have.`,
    beats: (v, E) => { const d = E.f(v.d), a = E.f(v.a), w = [he(a, 'son', 'daughter'), he(a, 'brother', 'sister'), he(a, 'husband', 'wife')][v.w]; return [
      { title: 'A name on a grave', hint: `Someone is waiting at ${v.p.n}. Go alone, or don’t.`, goal: [{ k: 'meet', who: v.a, at: v.p }], end: [S(v.a, `I’m ${a.n}. ${d.n} was my ${[he(d, 'father', 'mother'), he(d, 'brother', 'sister'), he(d, 'husband', 'wife')][v.w]}.`), S(v.a, `${E.recall(v.d)} I’d like to hear it from you. Then I’ll decide what I came here for.`),
        { choice: [{ text: 'It’s true, all of it. I’m sorry for what it cost you', key: 'truth', then: [S(v.a, 'Everyone else told me you were a monster, or a saint. You’re just tired.')] }, { text: 'I’d do it again', key: 'again', then: [S(v.a, 'Then that’s what I came here for. Thank you for making it simple.')] }, { text: `Come and live where ${he(d, 'he', 'she')} should have had the chance to`, key: 'home', then: [S(v.a, 'In your town? With my name? …Say it again. Slower.')] }] }] },
      ...(v.c === 'again' ? [{ title: `${d.n}’s ${w}`, hint: `Beat ${a.n}. ${he(a, 'He', 'She')} did not come alone after all.`, goal: [{ k: 'kill', at: v.p, m: 0.7, boss: v.a, label: `Beat ${a.n}` }], end: [S(v.a, 'Go on, then. There’s a cousin after me. There’s always a cousin.')] }] : []),
    ]; },
    pick(k, v, E) { if (k === 'truth') { E.tag(v.a, 'honest', 20); E.f(v.a).k = 'away'; } if (k === 'home') { E.tag(v.a, 'in', 30); E.f(v.a).k = 'here'; E.join('villager', 1); } },
    close(v, E) { const a = E.f(v.a), d = E.f(v.d); if (v.c === 'again') { a.k = 'away'; E.tag(v.a, 'beaten', -45); return `${a.n} came for ${d.n}, and lost`; } return v.c === 'truth' ? `You told ${a.n} the truth about ${d.n}` : `You took in ${d.n}’s family`; },
    lose(v, E) { E.f(v.a).k = 'foe'; E.tag(v.a, 'won', -30); return [`${E.f(v.a).n} is still out there with ${E.f(v.d).n}’s sword`, []]; },
  },
  spy: {
    w: E => E.S.n > 5 && E.any(f => f.k === 'here' && f.g < 40 && f.t.includes('in') && !f.t.includes('true')) ? 2.4 : 0, title: 'The open gate',
    make: E => { const a = E.someone(f => f.k === 'here' && f.g < 40 && f.t.includes('in') && !f.t.includes('true')); return a && { a, l: E.hater() || 0, p: E.place(60, 110) }; },
    card: (v, E) => 'Somebody has been counting your soldiers. You found the tally behind the store, in charcoal, neat as a prayer.',
    beats: (v, E) => { const a = E.f(v.a), x = he(a, 'He', 'She'); return [
      { title: 'The open gate', hint: 'The gates are open and someone is coming. Hold the hall.', night: 1, open: 1, goal: [{ k: 'raid', f: v.l, waves: [1.1, 0.5], label: 'Hold the hall' }], begin: [O('Rowan! The gates. Somebody’s had every bar off. From the inside.')], end: [O(`${a.n} is gone. Bed’s cold, and the ladder’s down.`), O(`${x} ran for ${v.p.n}. I can have ${he(a, 'him', 'her')} brought back, or you can go yourself.`)] },
      { title: `After ${a.n}`, hint: `Find ${a.n} near ${v.p.n}.`, goal: [{ k: 'search', at: v.p, label: `Find ${a.n}` }], end: [S(v.a, v.l ? `They have my ${E.pick(v, 1, ['sister', 'boy', 'father'])}. In ${landOf(v.l).n}. They said a tally and a gate, and then I’d get ${E.pick(v, 1, ['her', 'him', 'him'])} back.` : 'They had a rope and a list, and I was next on it. I put you on it instead.'), S(v.a, `You let me in. Everyone was kind. Do you know how much worse that made it?`),
        { choice: [{ text: 'Come home. We’ll sort out who’s holding the rope', key: 'home', then: [S(v.a, 'You can’t mean the same home. …You do. Oh, you do.')] }, { text: 'Go. Don’t come back', key: 'go', then: [S(v.a, 'That’s kinder than I was. I know.')] }, { text: 'People died at that gate', key: 'kill', then: [S(v.a, 'Three. I counted them too.')] }] }] },
    ]; },
    pick(k, v, E) { const a = E.f(v.a); if (k === 'home') { E.tag(v.a, 'true', 60); a.k = 'here'; } if (k === 'go') { E.tag(v.a, 'spared', -5); a.g = 22; a.k = 'away'; } if (k === 'kill') { E.tag(v.a, 'killed', 0); a.k = 'dead'; } },
    close: (v, E) => ({ home: `${E.f(v.a).n} opened your gates to an enemy, and you brought ${he(E.f(v.a), 'him', 'her')} home`, go: `${E.f(v.a).n} opened your gates, and you let ${he(E.f(v.a), 'him', 'her')} run`, kill: `${E.f(v.a).n} opened your gates, and died for it` })[v.c],
    lose(v, E) { E.f(v.a).k = 'foe'; E.f(v.a).g = -40; return [`${E.f(v.a).n} opened your gates and got away`, []]; },
  },
  child: {
    w: E => E.any(f => f.r === 'child' && f.k === 'here' && E.S.n - f.b > 5) ? 6 : 0, title: 'Taller than the door',
    make: E => { const a = E.someone(f => f.r === 'child' && f.k === 'here' && E.S.n - f.b > 5); return a && { a, p: E.place(60, 115) }; },
    card: (v, E) => `${E.f(v.a).n} is taller than the hook by the hall door now. It happened when nobody was looking.`,
    beats: (v, E) => { const a = E.f(v.a); return [
      { title: 'Taller than the door', hint: `Speak with ${a.n}.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, 'I’m not nine any more. Everyone still tells me where my coat is.'), S(v.a, `There’s a raider camp by ${v.p.n}. I want to come. I’m going to come. I thought I’d say it first, so it isn’t sneaking.`),
        { choice: [{ text: 'Then stay by me, and do what I do', key: 'fight', then: [S(v.a, 'I’ve been doing what you do for years. You just never turned round.')] }, { text: 'I need someone here who can count, and read, and say no to Maren', key: 'learn', then: [S(v.a, 'Say no to Maren? …Is there training for that?')] }] }] },
      ...(v.c === 'fight' ? [{ title: 'First sword', hint: `Clear the camp at ${v.p.n}.`, goal: [{ k: 'kill', at: v.p, m: 0.9, label: 'Clear the camp' }], end: [S(v.a, 'I thought I’d feel older. I just feel loud.')] }] : []),
    ]; },
    close(v, E) { const a = E.f(v.a); a.r = v.c === 'fight' ? 'captain' : 'steward’s clerk'; E.tag(v.a, 'grown', 25); if (v.c === 'fight') E.join('knight', 1); else E.gift({ food: 150, wood: 150, gold: 60 }); return v.c === 'fight' ? `${a.n}, who was once lost in the woods, fought at your side` : `${a.n}, who was once lost in the woods, keeps the town’s books`; },
    lose: (v, E) => { E.f(v.a).r = 'captain'; return [`${E.f(v.a).n} learned what losing is like`, []]; },
  },
  grave: {
    w: E => E.any(f => f.k === 'here' && f.r !== 'child' && f.g > 30 && E.S.n - f.b > 9 && !f.t.includes('grown')) ? 3 : 0, title: 'The empty chair',
    make: E => { const a = E.someone(f => f.k === 'here' && f.r !== 'child' && f.g > 30 && E.S.n - f.b > 9 && !f.t.includes('grown')); return a && { a, p: E.place(60, 130) }; },
    card: (v, E) => `${E.f(v.a).n} is old. ${E.recall(v.a)} That was ${E.ago(v.a)}, and ${he(E.f(v.a), 'he', 'she')} still brings it up.`,
    beats: (v, E) => { const a = E.f(v.a); return [
      { title: 'The empty chair', hint: `Sit with ${a.n}.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, 'Don’t make that face. I’ve had more days than I was owed, and I had them here.'), S(v.a, `There’s a place, ${v.p.n}. You can see the smoke from there. That’s where I first saw it. I’d like that to be where.`)] },
      { title: 'Where the smoke is', hint: `Walk ${a.n} to ${v.p.n}. There’s no hurry.`, goal: [{ k: 'escort', who: v.a, at: 'home', to: v.p, label: `Walk with ${a.n}` }], end: [S(v.a, 'There it is. Look at that. You can pick out the kitchen.'), S(v.a, 'Go on back. Somebody has to keep it lit.')] },
    ]; },
    close(v, E) { const a = E.f(v.a); a.k = 'dead'; E.tag(v.a, 'rest', 0); E.all(3); const k = a.kin && E.f(a.kin); if (k && k.k !== 'dead') E.tag(k.id, 'honoured', 20); return `${a.n} died at ${v.p.n}, in sight of the smoke`; },
    lose(v, E) { E.f(v.a).k = 'dead'; return [`${E.f(v.a).n} did not live to see the smoke again`, []]; },
  },

  // ---------- What the first story left behind ----------
  ysolde: {
    w: E => E.flag('refugees') && !E.once('ysolde') ? 7 : 0, title: 'The miller of Lowmere', make: E => ({ i: E.flag('refugees') === 'in' ? 1 : 0, p: E.place(65, 115) }),
    card: (v, E) => v.i ? 'Ysolde’s mill has stopped. In a valley this size, you notice the quiet first.' : 'A cart of flour stands outside the gate. There is no driver. There is a note, and it is addressed to the house that closes doors.',
    beats: (v, E) => v.i ? [
      { title: 'The quiet mill', hint: 'Find Ysolde at the fire.', goal: [{ k: 'meet', who: 'refugee' }], end: [['refugee', 'Somebody has taken the millstone. Not the flour. The stone. Who steals a millstone?'], ['refugee', `The drag marks go off toward ${v.p.n}. It weighs more than my husband did.`]] },
      { title: 'Who steals a millstone', hint: `Follow the drag marks to ${v.p.n}.`, goal: [{ k: 'kill', at: v.p, m: 0.9, label: 'Take back the stone' }], end: [R('They were using it as a table.'), ['refugee', 'A table. …I ground Lowmere’s flour on that for twenty years. All right. Help me lift it. My hands still work.']] },
    ] : [
      { title: 'A note with the flour', hint: 'Speak with Maren.', goal: [{ k: 'meet', who: 'maren' }], end: [M('It’s from Ysolde. The miller you sent south. “I have a mill again. I have more than I need. I thought I’d find out how it feels to be the one with the bread.”'), M(`“If you want to say something to me, I’ll be by ${v.p.n} until dark. If you don’t, eat the bread.”`)] },
      { title: 'Until dark', hint: `Ysolde is waiting at ${v.p.n}.`, time: 300, goal: [{ k: 'meet', who: 'refugee', at: v.p }], end: [['refugee', 'You came. I had money on it either way.'], { choice: [{ text: 'You asked for help, and I gave you a reason instead', key: 'sorry', then: [['refugee', 'Yes. That’s it exactly. …The bread’s good this year. I’ll send more.']] }, { text: 'I had my own people to think of', key: 'firm', then: [['refugee', 'So did I. I still sent the cart.']] }] }] },
    ],
    close(v, E) { E.gift({ food: v.i ? 120 : v.c === 'sorry' ? 260 : 100 }); return v.i ? 'You stole back Ysolde’s millstone from people who were eating off it' : v.c === 'sorry' ? 'You told the miller of Lowmere the truth, and she sent bread' : 'The miller of Lowmere sent bread. You sent reasons'; },
    lose: (v, E) => [v.i ? 'Ysolde’s millstone is still a table' : 'You did not go to meet the miller of Lowmere', []],
  },
  tamsin: {
    w: E => E.flag('tamsin') && !E.once('tamsin') ? 7 : 0, title: 'What the scout saw', make: E => ({ i: E.flag('tamsin') === 'free' ? 1 : 0, b: E.fresh('foe'), p: E.place(80, 140) }),
    card: (v, E) => 'Tamsin came in over the wall instead of through the gate. She says it’s a habit. Osric says it’s a report on the wall.',
    beats: (v, E) => { const b = E.f(v.b); return [
      { title: 'What the scout saw', hint: 'Speak with Tamsin.', goal: [{ k: 'meet', who: 'tamsin' }], end: [T(v.i ? 'You cut me loose once and never asked for anything. It’s been bothering me.' : 'You kept me in a room once. You also fed me the same as everyone else. I’ve decided that’s the part that counts.'), T(`${b.n} rode with the Ash Host. Never forgave the ending. ${he(b, 'He', 'She')}’s telling people that ${E.flag('ending') === 'mercy' ? 'Aldric sold them for a warm bed' : 'you murdered a man who was kneeling'}.`), T(`I know where ${he(b, 'he', 'she')} sleeps. I’d like company.`)] },
      { title: `${b.n}’s version`, hint: `Go to ${v.p.n} with Tamsin’s directions.`, goal: [{ k: 'kill', at: v.p, m: 1, boss: v.b, label: `Beat ${b.n}` }], end: [S(v.b, 'I was there. I was right there, and nobody ever asks me how it went.'), { choice: [{ text: 'Then tell me. I’ll have it written down, your way too', key: 'tell', then: [S(v.b, 'My way… All right. It was cold. Start with that. Nobody ever says it was cold.')] }, { text: 'It’s over. Let it be over', key: 'over', then: [S(v.b, 'For you.')] }, { text: 'You’ve said enough', key: 'kill', then: [T('I’d have let that one talk. But it’s your valley.')] }] }] },
    ]; },
    pick(k, v, E) { const b = E.f(v.b); if (k === 'tell') { E.tag(v.b, 'honoured', 40); b.k = 'here'; b.r = 'singer'; } if (k === 'over') { E.tag(v.b, 'spared', -30); b.g = -30; b.k = 'away'; } if (k === 'kill') { E.tag(v.b, 'killed', 0); b.k = 'dead'; } },
    close: (v, E) => ({ tell: `You had ${E.f(v.b).n}’s side of the war written down beside your own`, over: `You told ${E.f(v.b).n} the war was over`, kill: `You silenced ${E.f(v.b).n}, who remembered the war differently` })[v.c],
    lose(v, E) { E.f(v.b).k = 'foe'; E.f(v.b).g = -40; return [`${E.f(v.b).n} is still telling it the other way`, []]; },
  },
  ash: {
    w: E => E.flag('ending') && !E.once('ash') ? 7 : 0, title: 'Eleven hundred',
    make: E => ({ i: E.flag('ending') === 'mercy' ? 1 : 0, a: E.fresh(), n: 160, p: E.place(75, 135) }),
    card: (v, E) => v.i ? 'Eleven hundred people came down the north road. Now they want what everyone wants: a field, a door, and for the children to stop being asked where they’re from.' : 'Aldric’s grave has company. Eleven stones, in a row, that you did not put there.',
    beats: (v, E) => { const a = E.f(v.a); return v.i ? [
      { title: 'Eleven hundred', hint: `Speak with ${a.n}, who came down the road with Aldric.`, goal: [{ k: 'meet', who: v.a }], end: [S(v.a, 'Somebody painted a word on our door. It isn’t even spelled right.'), S(v.a, 'I burned things. I’m not going to tell you I didn’t. But my girl was four.'), { choice: [{ text: 'Eat with me at the hearth tonight, where everyone can see. (160 food)', key: 'eat', then: [S(v.a, 'All of us? You haven’t seen us eat.')] }, { text: 'I’ll give you land of your own, away from here', key: 'land', then: [S(v.a, 'Away. Yes. That’s what I thought you’d say. It’s a good offer.')] }] }] },
      ...(v.c === 'eat' ? [{ title: 'The long table', hint: 'Bring the food to the hearth and stay with them.', goal: [{ k: 'bring', who: v.a, res: { food: v.n }, label: 'Food for the table' }], end: [M('I sat next to a man who burned my street. He passed me the salt. I don’t know what to do with that, Rowan.'), R('What did you do?'), M('I salted my food.')] }] : []),
    ] : [
      { title: 'Eleven stones', hint: `Someone comes to the graves at ${v.p.n}. Wait for them.`, goal: [{ k: 'meet', who: v.a, at: v.p }], end: [S(v.a, 'One for each hundred. We don’t know where they all are, so we count like this.'), S(v.a, 'He knelt. You know he knelt. We’d have knelt too, if you’d let it mean something.'), { choice: [{ text: 'The gate’s open now. It should have been then', key: 'open', then: [S(v.a, 'I’ll tell them. I don’t know if they’ll believe me. I don’t know if I do.')] }, { text: 'Lowmere had graves too', key: 'even', then: [S(v.a, 'I know. I dug some of them. That’s how I got good at it.')] }] }] },
    ]; },
    pick(k, v, E) { const a = E.f(v.a); if (k === 'eat') a.k = 'here'; if (k === 'land') { E.tag(v.a, 'out', -5); a.k = 'away'; a.g = 5; } if (k === 'open') { E.tag(v.a, 'in', 35); a.k = 'here'; E.join('spear', 2); } if (k === 'even') { E.tag(v.a, 'out', -35); a.k = 'away'; } },
    close(v, E) { if (v.c === 'eat') { E.tag(v.a, 'fed', 50); E.all(6); E.join('villager', 2); } return { eat: 'The Ash Host ate at your hearth, and Maren passed the salt', land: 'You gave the Ash Host land, a good way off', open: 'You opened the gate to what was left of the Ash Host', even: 'You and the Ash Host counted graves, and it came out even' }[v.c]; },
    lose: (v, E) => ['The Ash Host is still waiting for an answer', []],
  },

  // ---------- The countries ----------
  insult: {
    w: E => E.hater() ? 3 : 0, title: 'A letter with a knife in it',
    make: E => { const l = E.hater(); return l && { l, g: E.round(80 + E.pow(l) * 25, 10) }; },
    card: (v, E) => `${E.ruler(v.l)} has written to you. The letter came wrapped round a knife, so that you would know which part to read first.`,
    beats: (v, E) => { const l = landOf(v.l); return [
      { title: 'A letter with a knife in it', hint: `Hear the ${l.adj} envoy.`, goal: [{ k: 'meet', who: 'envoy', land: v.l }], end: [['envoy', `My ruler says you owe ${l.n} for ${E.grudge(v.l)}. The price is ${v.g} gold and an apology.`, v.l], ['envoy', 'I’m to say the word “apology” slowly.', v.l],
        { choice: [{ text: `Pay it. (${v.g} gold)`, key: 'pay', then: [['envoy', 'Gold and manners. I’ll have to rewrite my report.', v.l]] }, { text: 'Tell your ruler the walls are over there', key: 'no', then: [['envoy', 'Yes. We drew them on the way in.', v.l]] }, ...(E.dock() ? [{ text: 'I’ll bring my answer in person', key: 'sail', then: [['envoy', 'By sea? …I’ll warn the harbour. I’m fairly sure I’m supposed to.', v.l]] }] : [])] }] },
      ...(v.c === 'no' ? [{ title: `${l.n} answers`, hint: `${l.adj} soldiers have landed. Hold the hall.`, goal: [{ k: 'raid', f: v.l, waves: [1, 0.9, 0.6], label: 'Hold the hall' }], end: [O(`Those were ${l.adj} regulars. I took one of the hats.`)] }] : []),
      ...(v.c === 'sail' ? [{ title: 'An answer in person', hint: `Sail to ${l.n} (M) and beat its ruler, or win its friendship with gifts.`, goal: [{ k: 'land', id: v.l, label: `Settle it with ${l.n}` }], end: [O('Well. They won’t post us any more knives.')] }] : []),
    ]; },
    pick(k, v, E) { if (k === 'pay') { E.cost({ gold: v.g }); E.shift(v.l, 40); } if (k === 'no') E.shift(v.l, -10); },
    close(v, E) { const l = landOf(v.l); if (v.c === 'no') { E.shift(v.l, 25); E.gift({ iron: 40, gold: 60 }); } if (v.c === 'sail') E.gift({ gold: 80 }); return { pay: `You paid ${l.n} for an insult, and slept well`, no: `You sent ${l.n} home without its apology`, sail: `You carried your answer to ${l.n} across the sea` }[v.c]; },
    lose: (v, E) => { E.shift(v.l, -15); return [`${landOf(v.l).n} is still waiting for its apology`, []]; },
  },
  between: {
    w: E => E.pair() ? 2.4 : 0, title: 'Two flags at one table',
    make: E => { const p = E.pair(); return p && { a: p[0], b: p[1], p: E.place(55, 100) }; },
    card: (v, E) => `${landOf(v.a).n} and ${landOf(v.b).n} have been fighting over ${why(v.a, v.b)}. Now both of them want to talk, and neither will do it at home. They chose your hall.`,
    beats: (v, E) => { const a = landOf(v.a), b = landOf(v.b); return [
      { title: 'Two flags at one table', hint: `Greet the ${a.adj} envoy.`, goal: [{ k: 'meet', who: 'envoy', land: v.a }], end: [['envoy', `We’ll sit. We won’t stand when they come in. If ${b.n} asks, we were already tired.`, v.a], M('I’ve put them at opposite ends. The table isn’t long enough. No table is.')] },
      { title: 'Somebody wants a war', hint: `Hired blades are waiting by ${v.p.n} to kill the ${b.adj} envoy. Stop them.`, goal: [{ k: 'kill', at: v.p, m: 1, label: 'Stop the ambush' }], end: [O(`Paid in ${a.adj} silver, all of them. That doesn’t mean ${a.n} paid them. It means somebody wants us to think about it.`), ['envoy', `They tell me I was nearly dead. I am trying to be polite about it.`, v.b],
        { choice: [{ text: 'Show them both the silver, and let them shout', key: 'open', then: [['envoy', 'We shouted. Then someone laughed. I don’t think either of us meant to.', v.b]] }, { text: `Tell ${b.n}, quietly`, key: 'b', then: [['envoy', `Quietly is how wars start. But thank you. ${b.n} will know who told us.`, v.b]] }, { text: 'Keep the silver, and say nothing', key: 'hush', then: [O('That’s one way to stay out of it. It’s heavy, silver.')] }] }] },
    ]; },
    pick(k, v, E) { if (k === 'open') { E.shift(v.a, 22); E.shift(v.b, 22); } if (k === 'b') { E.shift(v.b, 35); E.shift(v.a, -25); } if (k === 'hush') { E.gift({ gold: 140 }); E.shift(v.a, -4); E.shift(v.b, -4); } },
    close: (v, E) => ({ open: `${landOf(v.a).n} and ${landOf(v.b).n} made peace at your table, more or less`, b: `You told ${landOf(v.b).n} who paid for the knives`, hush: `You kept the silver, and ${landOf(v.a).n} and ${landOf(v.b).n} kept their war` })[v.c],
    lose: (v, E) => { E.shift(v.b, -20); return [`The ${landOf(v.b).adj} envoy was killed on your road`, []]; },
  },

  // ---------- The end of a year: whoever is left with a grudge ----------
  reckoning: {
    w: () => 0, title: 'The reckoning',
    make: E => { const old = E.someone(f => ['foe', 'away'].includes(f.k) && f.g < -15), l = !old && E.chance(0.6) ? E.hater() : 0; return { b: old || E.fresh('foe'), o: old ? 1 : 0, l: l || 0, h: E.friends().slice(0, 4).map(f => f.id), n: E.need() + 3 }; },
    card: (v, E) => { const b = E.f(v.b); return v.o ? `Every grudge in the valley has been walking in the same direction. ${b.n} is in front. ${E.recall(v.b)}` : v.l ? `${landOf(v.l).n} has bought itself a captain. ${b.n} has never lost, and never been asked to do this for free.` : `They say ${b.n} asked one question in every village on the road: “Is it true what they say about the fire?”`; },
    beats: (v, E) => { const b = E.f(v.b), H = v.h.map(id => E.f(id)).filter(f => f && f.k !== 'dead'); return [
      { title: 'The reckoning', hint: 'Speak with Osric.', goal: [{ k: 'meet', who: 'osric' }], end: [O(`${b.n}. Rams, engines, the lot. I’ve been putting off telling you, because you were eating.`), M(E.S.year > 1 ? 'We’ve done this before. I’d like to stop being good at it.' : 'I sat through one siege with your father. He counted sacks. What are you going to count?'), R(H.length ? 'People who’d come if we asked.' : 'Us. We’ll do.')] },
      { title: 'Make ready', hint: 'Train, build and mend. They come when you are ready, or when the time runs out.', soft: 240, goal: [{ k: 'army', n: v.n, label: 'Have soldiers ready' }], end: H.length ? [...H.slice(0, 3).map((f, i) => S(f.id, E.returns(f.id, i))), O('Well, look at that. They came.')] : [O('Nobody’s coming. That’s all right. Nobody came last time either, and here I am.')] },
      { title: `${b.n}`, hint: `Hold the hall. If ${b.n} falls, it ends.`, night: 1, start: v2 => { if (!v2.g) { v2.g = 1; for (const [i] of H.entries()) E.join(i % 2 ? 'archer' : 'spear', 2); } }, goal: [{ k: 'raid', f: v.l, waves: [1, 1, 0.9], boss: v.b, big: 1, label: 'Hold the hall' }], end: [S(v.b, v.o ? `I had it all worked out. You’d be on the ground, and I’d say it. ${E.pick(v, 1, ['Now I can’t remember what it was.', 'It was going to be very good.'])}` : 'So it’s true. It’s just a fire. It’s just a fire, and you all stood in front of it.'),
        { choice: [{ text: 'Sit down. You’re bleeding on my floor. Have something to eat', key: 'spare', then: [S(v.b, 'I… What? …Is that soup?')] }, { text: 'Go home, and tell them what you saw', key: 'go', then: [S(v.b, 'They won’t believe me. I’ll have to make it smaller.')] }, { text: 'End it', key: 'kill', then: [O('Done. Get some sleep. I’ll see to the rest.')] }] }] },
    ]; },
    pick(k, v, E) { const b = E.f(v.b); if (k === 'spare') { b.g = 35; E.tag(v.b, 'forgiven', 0); b.k = 'here'; b.r = 'captain'; E.all(4); } if (k === 'go') { b.g = 22; E.tag(v.b, 'spared', 0); b.k = 'away'; E.world(6); } if (k === 'kill') { E.tag(v.b, 'killed', 0); b.k = 'dead'; E.world(-3); } },
    close(v, E) { for (const id of v.h) E.tag(id, 'stood', 8); E.gift({ gold: 200, iron: 80, stone: 120 }); const b = E.f(v.b); return { spare: `${b.n} came to burn the hall, and stayed for soup`, go: `${b.n} broke on your walls, and went home to tell it`, kill: `${b.n} came to the reckoning, and did not leave it` }[v.c]; },
    lose(v, E) { E.f(v.b).k = 'foe'; E.f(v.b).g = -60; return [`${E.f(v.b).n} left the hall standing, but only just`, []]; },
  },
};
