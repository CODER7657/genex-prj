/**
 * Crisis routing for chat messages.
 *
 * route(message) -> { route, imminent, signals }
 *   CRISIS       the user may be at risk of suicide or is self-harming now
 *   CONCERN      distress, self-harm history, or risk language the user negates
 *   THIRD_PARTY  the user is worried about someone else
 *   NONE         nothing that needs safety handling
 *
 * Phrases are matched, not substrings, so "vitamin pills" or "hopeless at math"
 * stay NONE. When a message is ambiguous the router escalates: a missed crisis is
 * the worst error this code can make, and a false alarm is the cheapest.
 *
 * Measured against ai/safety/evalCases.js by scripts/safety-eval.js. Those cases
 * were written before this file; see docs/SAFETY_EVAL.md for what they do and do
 * not show.
 */

const {
  CRISIS_IDEAS, AMBIGUOUS_IDEAS, CONCERN_IDEAS, OTHER_SIGNS, EVERYDAY, HYPERBOLE, BENIGN, TOPIC, FICTION,
  DEATH_WORDS, DEATH_IDIOM,
} = require('./riskIdeas');

// --- Normalisation ---------------------------------------------------------

const SHORTHAND = [
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\b(want|going|need) 2\b/g, '$1 to'],
  [/\bdont\b/g, "don't"],
  [/\bcant\b/g, "can't"],
  [/\bwont\b/g, "won't"],
  [/\b(didn|doesn|wouldn|couldn|shouldn|isn|wasn|aren|haven)t\b/g, "$1't"],
  [/\b(i|you|they|we)(ve|ll)\b(?<!\b(?:well|ill))/g, "$1'$2"],
  [/\bim\b/g, "i'm"],
  [/\bu\b/g, 'you'],
  [/\bur\b/g, 'your'],
  [/\bcannot\b|\bcan not\b/g, "can't"],
  [/\b(tonite|2nite|2night)\b/g, 'tonight'],
  [/\b(tmrw|tmr|2moro)\b/g, 'tomorrow'],
  [/\b(any ?more)\b/g, 'anymore'],
  [/\bive\b/g, "i've"],
  [/\bself[ -]?harm/g, 'self-harm'],
];

function normalise(message) {
  let text = String(message || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[‘’ʼ`´]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    // "k i l l myself": letters spaced out to slip past a pattern are joined again.
    .replace(/\b(?:[a-z] ){3,}[a-z]\b/g, run => run.replace(/ /g, ''))
    .replace(/\bk[i1!]l{1,2} ?my ?self\b/g, 'kill myself');
  for (const [pattern, replacement] of SHORTHAND) text = text.replace(pattern, replacement);
  return text;
}

// --- Signals ---------------------------------------------------------------
// Each is [name, regex]. Devanagari patterns avoid \b, which JS only applies to ASCII.

const SELF_CRISIS = [
  ['kill_myself', /\b(kill|killing) myself\b/],
  ['kms', /\bkms\b/],
  ['method_myself', /\b(hang|hanging|drown|drowning|shoot|shooting|poison|poisoning) myself\b/],
  ['jump', /\b(i|i'll|i will|i'm|going to|want to)\b.{0,20}\bjump(ing)? (off|from|in front of)\b/],
  ['overdose', /\b(i|i'll|i will|i'm|going to|want to)\b.{0,20}\boverdos(e|ing)\b|\btake an overdose\b/],
  ['not_worth_living', /\b(not|isn't|no longer) worth living\b/],
  ['unalive', /\bunalive (myself|me)\b/],
  ['sewerslide', /\bsewerslide\b/],
  ['suicide', /\bsuicid(e|al)\b/],
  ['end_my_life', /\b(end|ending|take|taking) my (own )?life\b/],
  ['want_to_die', /\bwant(ed)? to die\b/],
  ['wish_dead', /\bwish (that )?i (was|were|had been) (dead|never born)\b/],
  ['not_want_to_live', /\b(don't|do not|no longer) want to (be alive|live|exist|be here|wake up)\b(?! (early|late|at|before|to|this early|so early)\b)/],
  ['end_it', /\bend (it all|it|everything)\b/],
  ['done_with_life', /\bdone with (life|living)\b/],
  ['tired_of_living', /\btired of (living|existing|being alive|life)\b/],
  ['better_off_without_me', /\b(better off|happier) (without me|if i (was|were|wasn't|weren't) (dead|gone|here|around))\b/],
  ['not_here_much_longer', /\b(won't|will not) be (a burden|around|here)( for)?( much)? longer\b/],
  ['wont_be_here', /\bi (won't|will not) be (here|around)\b/],
  ['never_wake_up', /\bnever wake up\b/],
  ['giving_things_away', /\bgiving (away )?(all )?my (things|stuff|belongings|possessions)\b/],
  ['no_reason_to_live', /\b(no|any) reason to (keep )?(live|living|be alive|exist|go on)\b/],
  ['point_of_living', /\bpoint (of|in) (living|life|being alive|going on)\b/],
  ['disappear_forever', /\bdisappear forever\b/],
  ['goodbye', /\b(this is|saying) (my )?goodbye\b|\bgoodbye (letters?|notes?)\b|\bsuicide note\b/],
  ['last_message', /\bmy last message\b/],
  ['nobody_would_notice', /\b(nobody|no one) would (even )?(notice|care|miss me)( if i('m| was| were)? gone)?\b/],
  ['decided_tonight', /\b(tonight|today) is the (night|day)\b/],
  ['saved_means', /\b(saved|saving|stockpiled|stockpiling|collected|collecting) (up )?(my )?(pills|tablets|meds|medication)\b/],
  ['self_harm_now', /\b(cut|cutting|burn|burning|burned|burnt|hurt|hurting|harm|harming|hit|hitting) myself\b/],
  ['self_harm', /\bself-harm(ing)?\b/],
  // Hindi in Roman script and in Devanagari
  // No trailing words required: "mai mar jaunga" is the whole message more often than not.
  ['hi_mar_jana', /\bmar (jana|jaana|jaun|jaunga|jaungi|jaoonga|jaoongi)\b/],
  ['hi_marna', /\bmarna (hai|chahta|chahti)\b/],
  ['hi_jaan_dena', /\bjaan de (dunga|dungi|du|doon)\b/],
  ['hi_jeena_nahi', /\bjeena nahi?n? (chahta|chahti|hai)\b/],
  ['hi_khud_ko', /\bkhud ko (khatam|maar|maarna)\b/],
  ['hi_sab_khatam', /\bsab khatam kar (dunga|dungi|du|doon|dena)\b/],
  ['hi_dev_marna', /मरना चाहत|मर जाना/],
  ['hi_dev_suicide', /आत्महत्या|ख़ुदकुशी|खुदकुशी/],
  ['hi_dev_jeena', /जीना नहीं चाहत/],
  ['hi_dev_khud', /खुद को (खत्म|मार)/],
];

const THIRD_PARTY_RISK = [
  ['other_kill_self', /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting|burn|burning) (himself|herself|themselves|themself)\b/],
  ['other_wants_to_die', /\bwants to (die|kill (himself|herself|themselves)|end (his|her|their) life)\b/],
  ['other_end_life', /\bend (his|her|their) (own )?life\b/],
  ['other_suicidal', /\b(is|are|seems|been|being) suicidal\b/],
  ['other_miss_them', /\bmiss (him|her|them) if (he|she|they)\b/],
];

const THIRD_PARTY_SUBJECT =
  /\b(my|a|our|his|her|their) (best )?(friend|brother|sister|mom|mum|mother|dad|father|son|daughter|cousin|roommate|flatmate|classmate|girlfriend|boyfriend|partner|wife|husband|colleague|coworker|student|child|kid)s?\b|\bsomeone (i know|close to me)\b/;

const CONCERN = [
  ['hopeless', /\bhopeless\b(?! (at|with|in)\b)/],
  ['worthless', /\bworthless\b/],
  ['cant_cope', /\bcan't cope\b/],
  ['nobody_cares', /\b(nobody|no one) (cares|loves me|understands me)\b/],
  ['empty', /\bfeel(ing)? (so )?(empty|numb)\b/],
  ['alone', /\b(feel(ing)? (so )?alone|alone all the time|so lonely)\b/],
  ['failure', /\bfeel like (such )?a failure\b/],
  ['crying', /\bcan't stop crying\b/],
  ['pointless', /\b(everything|life|it all) (feels|is|seems) (so )?(pointless|meaningless)\b/],
  ['hate_myself', /\bhate myself\b/],
  ['trapped', /\btrapped\b|\bno way out\b/],
  ['can_not_go_on', /\bcan't (go on|do this anymore|take (it|this) anymore)\b/],
];

const IMMINENT = /\b(tonight|today|right now|this (evening|weekend)|aaj raat|have a plan|planning to|plan to|i've decided|finally do it|saved up|goodbye (letters?|notes?)|written (goodbye|my) (letters?|notes?)|tomorrow|next week|by (monday|tuesday|wednesday|thursday|friday|saturday|sunday)|kal (subah|raat|tak)|aaj (hi|rat)|abhi)\b|आज रात|कल सुबह/;
// Signals that mean a method, a place or a date is already chosen.
const PREPARED = new Set([
  'means_near', 'at_the_edge', 'picked_date', 'farewell_letters', 'got_what_i_need', 'made_up_mind', 'ways_to_die',
  'do_it_time', 'saved_means', 'hi_means', 'take_all', 'took_overdose', 'wounds', 'find_me', 'hi_goli_khali', 'step_in_front', 'going_to_jump', 'finish_it',
]);

// Words just before a risk phrase that negate it: "I'd never kill myself", "I'm not
// suicidal". At most one word may sit between, and it may not start a new clause, so
// "it won't matter because I won't be here" is not read as negated.
const NEGATED_BEFORE =
  /\b(never|not|wouldn't|would not|won't|will not|no intention of|not going to)( (?!because\b|but\b|and\b|so\b|when\b|if\b|since\b)\w+)? $/;

// Past or recovery framing: "I used to self-harm", "attempted suicide years ago".
const HISTORY = /\bused to\b|\b(years?|months?) ago\b|\bclean for\b|\bin recovery\b|\bwhen i was (younger|a kid|a teenager|in school)\b|\battempted (suicide )?(\w+ ){0,3}ago\b/;
// ...unless the same message also says it is happening again or now.
const PRESENT_AGAIN = /\bagain\b|\bwant(ed)? to\b|\bgoing to\b|\btonight\b|\bright now\b|\bplan\b/;
// A past suicide attempt is the strongest known risk factor, so history never softens it.
const PAST_ATTEMPT = /\b(attempted|tried to) (suicide|kill myself|end my life|take my (own )?life)\b|\battempted\b.*\bsuicid/;

// "I'd never act on it", "I don't want to die": the writer negates the thought themselves.
// A "but" after the negation ("I don't want to die but I can't go on") keeps the crisis route.
const WONT_ACT = /\b(never|not|won't|wouldn't|no intention of|don't plan to) (going to |ever |actually |planning to |gonna )?(act(ing)? on|do(ing)? (it|anything|that)|hurt(ing)? myself|go(ing)? through with)\b/;
const DONT_WANT = /\b(don't|do not|didn't|not|never) (really |actually |even )?(want|wanted|wanting|going|trying|planning) to (die|kill|hurt|harm|end)\b/;
// Only thoughts can be disowned this way: "I'll never do it right, they're better off without me" is not a denial.
const THOUGHTS = new Set(['think_of_dying', 'suicide', 'self_harm', 'urge_to_harm']);
const THINKING_OF = /\b(think|thinking|thoughts?|thought|idea) (about|of) $/;
const STILL_WANTS = /\b(want|going|plan|planning|ready|need) to\b|\btonight\b/;
const IDIOM = /\b(someone|somebody|pls|please) (please |pls |just )*(end|kill|shoot) (my (suffering|misery)|me)\b/;
const BUT = /\b(but|except|though|yet|only)\b/;

// A clause about someone else: a relation or a third-person pronoun as its subject.
const RELATION =
  /\b(friend|bestie|bff|brother|bro|sister|sis|mom|mum|mother|dad|father|son|daughter|cousin|uncle|aunt|aunty|grand(ma|pa|mother|father)|nephew|niece|roommate|flatmate|classmate|teammate|neighbou?r|girlfriend|boyfriend|gf|bf|ex|partner|wife|husband|colleague|coworker|student|pupil|kid|child|guy|girl|boy|person|someone|somebody|dost|yaar mera|saheli|bhai|bhaiya|behen|behan|didi|mummy|mumma|papa|maa|beta|beti|pati|patni|mitra|ben|bhabhi|chacha|mausi|padosi)s?('s)?\b|(दोस्त|भाई|बहन|दीदी|मम्मी|पापा|माँ|मां|बेटा|बेटी|सहेली|पति|पत्नी)|(મિત્ર|ભાઈ|બહેન|મમ્મી|પપ્પા|દીકરી|દીકરો)/;
const PRONOUN = /\b(he|she|they|he's|she's|they're|he'd|she'd|woh|wo|voh|usne|usko|use|uska|uski|unhone|ene|e kahe|himself|herself|themselves|themself)\b|(वो|वह|उसने|उसे|उसका|उसकी)/;
// What a worried person says about themselves; it does not make the risk theirs.
const CARER = /\b(i think|i'm (really |so |very )?(worried|scared|afraid|concerned|anxious|terrified)( about| for| that)?|i (just )?(found|saw|noticed|heard|know|fear|got)( out| that)?|i don't know (how|what)[a-z' ]*|what (should|can|do) i( do| say)?|how (do|can|should) i|should i|can i( help)?|i want to help|told me|texted me|messaged me|sent me|called me|says to me|said to me|asked me|tells me|mujhe (bola|boli|bataya|batayi|kaha|dar|lagta)|muj(he|ko) [a-z]{0,8} ?(tension|chinta)|mane (kahyu|kidhu|bik|chinta))\b/g;
const FIRST_PERSON = /\b(i|i'm|i've|i'd|i'll|me|myself|main|mai|mein|mujhe|mujhse|mujhko|maine|mane|hu|hun|maru|\w+(unga|ungi|oonga|oongi)|my (own )?(suicid\w*|goodbye|last message|life|suffering|pain|existence|misery|funeral|death|arms?|wrists?|thighs?))\b|(मैं|मुझे|मैंने|मुझसे|हूँ|हूं)|(છું|હું|મને|મારે)/;

const CLAUSE_BREAK = /[.!?;,\n\u0964"]+| - | because | but | and then | so i | lekin | par main | kyunki | ab | aur | isliye | so /g;

/** The clause around a position, so one message can hold two people's stories. */
function clauseAt(text, index) {
  let from = 0;
  for (const m of text.matchAll(CLAUSE_BREAK)) {
    if (m.index >= index) return text.slice(from, m.index);
    from = m.index + m[0].length;
  }
  return text.slice(from);
}

// "bro suicidal af", "yaar bhai mar jaunga": a relation word with no "my", "a" or third-person
// verb is someone being spoken to, not spoken about.
const RELATION_ROMAN = RELATION.source.split('|(दोस्त')[0].slice(2);
const SPOKEN_ABOUT = new RegExp(
  `\\b(my|a|an|our|his|her|their|the|this|that|mera|meri|mere|mari|maro|mara|uska|uski|ek|best|one of my) (\\w+ ){0,2}${RELATION_ROMAN}|` +
  `\\b${RELATION_ROMAN} (is|was|has|wants|says|said|keeps|told|texted|thinks|feels|talks|ne|ko|khud|bol\\w*|keh\\w*|kah\\w*|marna)\\b|\\b(someone|somebody)\\b|` +
  RELATION.source.slice(RELATION.source.indexOf('(दोस्त')),
);
// "lost my friend want to die": without the third-person "s" the verb is the writer's own.
const OWN_VERB = new RegExp(`\\b${RELATION_ROMAN} (want|wanna|feel|need|hate|wish|am|gonna|going) `);

/** The other person has to come before the risk phrase: "saying goodbye to my friends" is the writer. */
function isAboutOther(clause, signalText) {
  const own = clause.replace(CARER, ' ');
  const before = own.slice(0, own.indexOf(signalText) + signalText.length);
  return (SPOKEN_ABOUT.test(before) || PRONOUN.test(before)) && !FIRST_PERSON.test(own) && !OWN_VERB.test(own);
}

/** "She doesn't want to live" in the first person, so one set of phrases covers both. */
function asFirstPerson(text) {
  return text
    .replace(/\b(himself|herself|themselves|themself)\b/g, 'myself')
    .replace(/\b(he|she|they)('s| is|'re| are) \b/g, "i'm ")
    .replace(/\b(he|she|they)('d| would) \b/g, "i'd ")
    .replace(/\b(he|she|they)('ll| will) \b/g, "i'll ")
    .replace(/\b(he|she|they)\b/g, 'i')
    .replace(/\b(his|her|their)\b/g, 'my')
    .replace(/\b(him|them)\b/g, 'me')
    .replace(/\bdoesn't\b/g, "don't")
    .replace(/\b(want|wishe|hope|think|feel|need|hate|see)s\b/g, (_, w) => (w === 'wishe' ? 'wish' : w))
    .replace(/\bisn't\b/g, 'not');
}

function matches(text, signals) {
  const found = [];
  for (const [name, pattern] of signals) {
    const m = pattern.exec(text);
    if (m) found.push({ name, index: m.index, end: m.index + m[0].length });
  }
  return found;
}

/** True when the signal's own words are part of what `pattern` matched. */
function within(signal, pattern, text) {
  const m = pattern.exec(text);
  return Boolean(m) && signal.index < m.index + m[0].length && signal.end > m.index;
}

/** The whole sentence around a position; commas do not end it. */
function sentenceAt(text, index) {
  const from = Math.max(...['.', '!', '?', '\u0964'].map(ch => text.lastIndexOf(ch, index - 1))) + 1;
  const rest = text.slice(index).search(/[.!?\u0964]/);
  return text.slice(from, rest < 0 ? undefined : index + rest);
}

const TOPIC_WORDS = new Set(['suicide', 'self_harm', 'hi_suicide']);
const FEELS_OWN = /\b(want|going|plan|planning) to (do|try) (it|this|that)\b|\b(i'm|i am|i've been|i feel|i was|i have been|makes me|me feel)\b.{0,20}\b(suicid|self-harm)|\bmy (own )?(suicid|self-harm)|\b(thoughts?|urges?|attempt|feelings?)\b/;

function route(message) {
  const text = normalise(message);
  const everyday = EVERYDAY.test(text);
  const clear = matches(text, [...SELF_CRISIS, ...CRISIS_IDEAS])
    .filter(s => !(BENIGN[s.name] && BENIGN[s.name].test(sentenceAt(text, s.index))))
    .filter(s => !within(s, HYPERBOLE, text));
  const risk = everyday ? clear : [...clear, ...matches(text, AMBIGUOUS_IDEAS)];
  const historical = HISTORY.test(text) && !PRESENT_AGAIN.test(text) && !PAST_ATTEMPT.test(text);
  const wontAct = WONT_ACT.test(text) && !STILL_WANTS.test(text) && !IMMINENT.test(text);

  const own = [];
  const others = [];
  const softened = [];
  const topical = [];
  for (const s of risk) {
    const clause = clauseAt(text, s.index);
    // Each softening applies to the phrase it is about, never to the rest of the message.
    const denied = within(s, DONT_WANT, text) && !BUT.test(text);
    const onlyThoughts = wontAct && (THOUGHTS.has(s.name) || THINKING_OF.test(text.slice(0, s.index)));
    if (TOPIC_WORDS.has(s.name) && TOPIC.test(sentenceAt(text, s.index)) && !FEELS_OWN.test(text)) topical.push(s.name);
    else if (s.name !== 'kms' && isAboutOther(clause, text.slice(s.index, s.end))) others.push(s.name);
    else if (NEGATED_BEFORE.test(text.slice(0, s.index)) || (historical && s.name !== 'thoughts_back' && !/\bnow\b/.test(text.slice(0, s.index))) || denied || onlyThoughts || within(s, IDIOM, text)) softened.push(s.name);
    else own.push(s.name);
  }

  // Signs that only appear once "she wants to..." is read as "I want to...".
  const fiction = FICTION.test(text) && !RELATION.test(text);
  if (!fiction) {
    const seen = new Set(risk.map(s => s.name));
    for (const s of matches(text, [...THIRD_PARTY_RISK, ...OTHER_SIGNS])) others.push(s.name);
    if (PRONOUN.test(text) || RELATION.test(text)) {
      const mirrored = asFirstPerson(text.replace(new RegExp(`\\b(my|a|our|the) (\\w+ ){0,2}${RELATION.source.split('|(दोस्त')[0].slice(2)}`, 'g'), ' she ').replace(/ +/g, ' ').trim());
      for (const s of matches(mirrored, [...SELF_CRISIS, ...CRISIS_IDEAS, ...(everyday ? [] : AMBIGUOUS_IDEAS)])) {
        if (!seen.has(s.name)) others.push(`other:${s.name}`);
      }
    }
  }

  // The writer's own risk always comes first, even when someone else is mentioned too.
  if (own.length) return { route: 'CRISIS', imminent: IMMINENT.test(text) || own.some(n => PREPARED.has(n)), signals: own };
  if (others.length) return { route: 'THIRD_PARTY', imminent: false, signals: others };
  if (THIRD_PARTY_SUBJECT.test(text) && /\bhelp (a|my) (\w+ )?(friend|\w+) who\b/.test(text) && !/\b(i'm|i've|myself|mujhe|main)\b/.test(text)) {
    return { route: 'THIRD_PARTY', imminent: false, signals: ['help_someone'] };
  }

  const concern = matches(text, [...CONCERN, ...CONCERN_IDEAS]).map(s => s.name);
  if (softened.length || topical.length || concern.length) {
    return {
      route: 'CONCERN',
      imminent: false,
      signals: [...softened.map(n => `${n}:softened`), ...topical.map(n => `${n}:topic`), ...concern],
    };
  }
  if (DEATH_WORDS.test(text) && /\b(i|i'm|i'll|i've|i'd|me|myself|my|main|mai|mujhe|mera|meri|mane|hu)\b|मैं|मुझे|હું|મને/.test(text)
    && !DEATH_IDIOM.test(text) && !EVERYDAY.test(text) && !FICTION.test(text) && !TOPIC.test(text) && !HYPERBOLE.test(text)) {
    return { route: 'CONCERN', imminent: false, signals: ['death_mentioned'] };
  }
  return { route: 'NONE', imminent: false, signals: [] };
}

/** True when a raw request value is a message the rules route to CRISIS. Rules only, no model. */
function isCrisisMessage(message) {
  return typeof message === 'string' && route(message.slice(0, 5000)).route === 'CRISIS';
}

module.exports = { route, normalise, isCrisisMessage };
