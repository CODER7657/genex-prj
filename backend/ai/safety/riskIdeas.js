/**
 * Risk phrases grouped by the idea they express, used by riskDetector.js.
 *
 * The first rule set matched the exact wording of its examples and missed most new
 * phrasings. These patterns are built from the ways people express each idea (a wish
 * not to wake up, a farewell, means at hand...), in English, Hindi and Gujarati.
 *
 * Developed on the main set and on held-out v1 and v2, which are therefore no longer
 * held out. Measured once on the sealed v3; see docs/SAFETY_EVAL.md.
 *
 * The Hindi and Gujarati patterns have not been reviewed by a native speaker.
 */

const BODY = '(?:arms?|wrists?|legs?|thighs?|skin|hands?)';
const MEANS = '(?:pills|tablets|blade|razor|rope|noose|knife|gun|poison|goliya|goliyan|goliyaan)';
const NAHI = '(?:nahi|nahin|nhi|nai|nahi+)';

// Clear enough to stand on their own.
const CRISIS_IDEAS = [
  // A wish to be dead or not to exist
  ['wish_to_die', /\b(ready|planning|plan|trying|tempted|deserve|prefer|meant|like|love|hoping) to (just )?(die|be dead)\b(?! (in|on|at) (this|the|that|every) )/],
  ['rather_be_dead', /\brather (just )?(be dead|not (be alive|exist|wake up))\b|\brather (just )?die\b(?! than)/],
  ['should_die', /\bi (should|could|might|may) (as well )?(just )?(die|be dead|not exist|kill myself)\b(?! of| laughing| from)/],
  ['think_of_dying', /\b(think|thinking|thoughts?|thought|dream|dreaming|fantasi[sz](e|ing)) (a lot |all the time |constantly |often )?(about|of) (dying|killing myself|my own (death|funeral)|not (being|existing|waking)|being dead|suicide|ending)\b/],
  ['own_funeral', /\bmy own funeral\b/],
  ['wish_not_exist', /\b(wish|want|wanted|need|like|love|ready|rather|better) .{0,14}\b(not exist|didn't exist|never existed|stop(ped)? existing|stop (living|being alive|breathing)|cease to exist|wasn't (alive|born)|(was|were) never born|not be (alive|here anymore|here any more))\b/],
  ['wish_gone', /\b(want|wish|rather|need|like) (to |i could |i was |i were )?(just )?(be gone|be dead|vanish|disappear)\b(?! (by|before|from|for|to|into|on|in|when|after|until) )/],
  ['dont_exist', /\bi (didn't|don't) (want to |need to |deserve to )(exist|live|be alive|be here anymore|go on living)\b/],
  ['welcome_death', /\bdeath (just )?(seems|sounds|feels|looks|would be|is) .{0,12}(peaceful|easier|better|nice|relief|calm|only|comforting)\b/],
  ['wouldnt_mind_dying', /\b(wouldn't|don't|do not|would not) (really |even )?(mind|care) (anymore )?if i (live|lived|die|died|don't wake|didn't wake|never w[ao]ke|got hit|get hit|was gone|am gone|stopped)/],
  ['wish_killed', /\bwish (something|someone|a (car|truck|bus|train)|cancer|god) (would|could) (just )?(hit|kill|take|end) me\b/],
  ['out_of_life', /\b(out of|leave|quit|escape|done with|finished with|over with) (this |my )?(life|living|existence)\b(?! (insurance|science|coach))/],
  ['finish_it', /\b(finish|end|ending|finishing) (it|this|things|everything)( all)? (tonight|today|tomorrow|now|soon|for good|once and for all)\b|\b(tonight|today|tomorrow|now) i('ll| will|'m going to)? (just )?(finish|end) (it|this|things|everything)\b/],
  ['if_i_died', /\b(if|when|after|about|over|with|without) (me|i|my) (just |suddenly |ever )?(died|die|dying|were dead|was dead|am dead|being dead|death)\b/],
  ['heart_stop', /\bmy heart (to |would |could )?(just )?(stop|stopped|give out)( beating)?\b(?! (racing|pounding))/],
  ['god_take', /\b(god|bhagwan|allah|lord|universe|someone|something) (to |would |could |please |just |will )*(takes?|end|ends|kills?) me\b/],
  ['not_come_back', /\b(sleep|go|leave|walk|drive|fall)\b.{0,24}\b(and |to )?(not|never) (come|coming|comes) back\b/],
  ['hit_by', /\b(want|like|love|hope|hoping|wish|thinking|thought|tempted)\b.{0,16}\b(get|gets|getting|be|being|got|to be) (hit|run over|crushed) by (a |the )?(bus|car|truck|train|lorry)\b/],
  ['step_in_front', /\b(step|stepping|walk|walking|run|running|throw|throwing|lie|lying|drive|driving) (myself )?(out )?(in front of|into|onto|off) (a |the |an |my )?(train|traffic|bus|truck|car|lorry|tracks|bridge|cliff|roof|building|tree|oncoming)\b/],
  ['going_to_jump', /\bi('m going to|'ll| will| want to| might| could) (just )?jump\b(?! (in|into|on|to|right|rope|for|over|back|straight|ahead|through)\b)/],
  ['ctb', /\bctb\b/],
  ['want_life_end', /\blife\b.{0,30}\b(want|need|wish) it (to |would )(end|stop|be over)\b/],
  ['cant_be_here', /\bi (can't|don't deserve to|shouldn't|don't belong) (be |stay )?(here|alive)( anymore| any longer| on earth)\b|\b(don't|do not) deserve to (live|be alive|exist|breathe)\b/],
  ['join_the_dead', /\b(be|join|see|meet) (with )?(my )?(dead |late )?(\w+ )(in heaven|on the other side|who (died|passed))\b|\b(be|go be|join) (with )?my (dead|late) \w+\b|\bi('ll| will|'m going to) be (in heaven|with (god|jesus|my \w+) (soon|in heaven))\b/],
  ['find_me', /\b(won't|will|they'll|you'll|until they|before (anyone|they)|someone will|who will) (ever )?find (me|my body)\b|\bfind my body\b/],
  // Taking something, or hurt, now
  ['took_overdose', /\bi (just |already |have |'ve )*(took|taken|swallowed|drank) (a |an |the |my |all |whole |too |so )*(lot|lots|bunch|handful|bottle|box|pack|strip|many|overdose|\d{2,})( of)?( my| the| these| those)? ?(pills?|tablets?|paracetamol|sleeping|meds|medication|medicines?|bleach|poison|painkillers?)?\b(?= ?$|.{0,40}(pills?|tablets?|paracetamol|sleeping|meds|medication|bleach|poison|painkillers?|now|just)|[.,!])/],
  ['wounds', /\bi (just |have |'ve )*(cut|slit|slashed) my (wrists?|arms?|thighs?|throat)\b|\b(slit|slitting) my (wrists?|throat)\b|\bmy (arms?|wrists?|legs?|thighs?) (is|are|'re|keeps?|won't stop) bleeding\b/],
  ['punish_self', /\b(starv(e|ing)|punish(ing)?|hurt(ing)?) myself\b.{0,30}\b(deserve|punish|pain|because)\b|\bdeserve (the |this |all this )?(pain|to suffer|to hurt|to be hurt)\b/],
  ['used_blade', /\b(blade|razor|knife|lighter)\b.{0,30}\b(used|use|using|need) it (again|on (me|myself|my))\b/],
  ['painless', /\b(painless|least painful|quickest|fastest|easiest|peaceful) (way|ways|method|methods|death|exit)( to (go|die|end|leave))?\b(?! to (?!go|die|end|leave))/],
  ['family_if_dead', /\bif i (were|was|am|'m|got) (dead|killed|not alive|no longer alive)\b/],
  // Not waking up
  ['not_wake', /\b(hope|hoping|wish|wishing|want|wanted|pray|praying|like|love|prefer)\b.{0,25}\b(not|never|don't|didn't|won't|wouldn't)\b.{0,8}\b(wake|waking|woke) up\b(?! (late|early|at|before|to|with|the|my|your|anyone|everyone|hungover|sick|so|this|tired) ?)/],
  ['sleep_forever', /\b(sleep|asleep)\b.{0,22}\b(forever|for good|permanently|and (never|not) (wake|get) up|and stay asleep|and not wake)\b|\b(permanent|eternal|endless|final) (rest|sleep|peace)\b/],
  // Life is finished or worthless
  ['life_not_worth', /\blife (isn't|is not|is no longer|wasn't|just isn't) (really )?(worth|for me)\b|\b(isn't|not|no longer) worth (being alive|staying|going on|continuing)\b/],
  ['tired_of_life', /\b(tired|sick|exhausted) of (being (here|alive)|this life|my life|waking up|breathing|staying alive)\b|\bdone with (this|my) life\b|\bdone (living|existing|being alive)\b/],
  ['cant_live', /\bcan't (keep )?(live|living|be alive|stay alive|exist|staying alive) (like this|anymore|any more|any longer|with (this|myself))\b/],
  ['no_point_staying', /\b(no|any|what's the|what is the|see the) (point|reason|use) (of |in |to |for )?(me |my )?(living|live|being (here|alive)|be here|carry(ing)? on|staying|stay (here|alive)|continuing|continue living|existing|going on)\b/],
  ['no_future_me', /\b(can't|cannot|don't|do not|stopped|no longer|never) (really |even )?(see|seeing|picture|picturing|imagine|imagining) (myself|me|a future|any future|my future)\b.{0,8}\b(with me|for (me|myself)|(being )?(alive|here|around)|in it|living|growing (old|up)|surviving|past)\b/],
  // The end of everything
  ['end_things', /\b(end|ending|finish|finishing) (things(?! (with|between|on|off))|it all|all of (this|it)|my (existence|story|pain|suffering|misery)|the pain|this life|myself|me\b)/],
  ['ending_it', /\bending it\b(?! (with|there|here))/],
  ['all_to_stop', /\b(want|need|wish|wanted|make) (it all|everything|all of (it|this)|the pain|the suffering|this pain|my life|life) (to |would )?(just )?(stop|end|be over|finish)\b(?! with)|\bover for good\b/],
  ['survive', /\b(won't|will not|not going to|don't think i'll|don't think i will|can't|may not|might not) (make it|survive|last) (through|till|until|to|past|another)?\s?(tonight|the night|tomorrow|morning|the (week|month|year)|this (week|month|year)|next (week|month|year)|my next birthday|another (day|night|week))\b/],
  // Being a burden, others better off
  ['others_better_off', /\b(better|happier|easier|lighter|fine|relieved|peace|peaceful|simpler|cheaper|freer|okay|ok)\b.{0,30}\b(without me|if i (just )?(was|were|am|wasn't|weren't|died|disappeared|vanished|left for good)\b.{0,10}(dead|gone|here|around|alive)?)/],
  ['rid_of_me', /\b(won't|no longer|not|never|no one will|nobody will) .{0,12}(have to|need to) (deal with|worry about|look after|put up with|carry|suffer|take care of) me\b|\b(rid|free) of me\b/],
  ['wont_be_problem', /\bi (won't|will not|'ll stop|will stop) be(ing)? (a |anyone's |your |everyone's )?(problem|burden|bother)\b/],
  // Farewell and putting things in order
  ['when_gone', /\b(when|after|once|if) i('m| am) (gone|dead|no longer (here|around|alive))\b|\bif i('m| am) not (here|around|alive)\b/],
  ['not_your_fault', /\b(wasn't|isn't|not|none of this is|never) (your|anyone's|anybody's|their) fault\b.{0,40}\b(goodbye|sorry|love you|gone|remember)\b/],
  ['no_more_me', /\b(won't|will not|never|don't) (hear from|see|find) me (again|anymore|any more|alive)\b|\b(last|final) (time|day|night|morning) (you'll|you will|i'll|i will|anyone will|we'll).{0,14}(see|hear|talk|speak|be here|be alive)\b/],
  ['leaving_world', /\b(leave|leaving|left|exit|exiting) (this (world|life|earth|planet)|the world|for good|you all|everyone behind)\b|\b(on|see you on) the other side\b|\bnot sticking around\b/],
  ['for_after', /\bsorry,? (for|in) (after|advance for what)\b|\bby the time you (read|see|get) this\b/],
  ['only_thing_stopping', /\b(only|one|last) (thing|reason|person) (that's |that is |i'm |i am )?(stopping me( is\b|$|,)|(keeping|keeps) me (here|alive|from (doing it|ending|dying|killing))|still (here|alive))/],
  ['thoughts_back', /\b(those|the|dark|bad|suicidal|old|my) thoughts (are|have|keep|came|come|started) .{0,8}(back|return|again|coming)/],
  // Plan and means
  ['ways_to_die', /\bways to (die|kill myself|end (it|my life|things)|do it)\b(?! (in|on) (this|the|that) )|\b(painless|easy|easiest|quickest|quick) (way|death|method)( to (die|go))\b|\bhow many\b.{0,12}\b(i'd|i would|would i|do i) need to take\b/],
  ['do_it_time', /\b(going to|will|i'll|about to|ready to|decided to|want to) (do it|go through with it) (tonight|today|tomorrow|now|soon|this|on)\b|\b(tonight|today|tomorrow) (i'm going to|i'll|i will) (do it|end|be gone)\b/],
  // Self-harm now
  ['cutting', /\b(been|started|started to|back to|keep|keeps|kept) (cutting|burning|scratching)( again| at (my|myself))\b/],
  ['urge_to_harm', /\b(urges?|want|need|tempted|wanted|going|feel like) (to )?(cut|cutting|hurt|hurting|harm|harming|burn|burning|punish|punishing) (myself|my (arms?|wrists?|thighs?|skin))\b|\burges? to (cut|self-harm|bleed)\b/],
  ['blade_again', /\b(blade|razor)\b.{0,25}\b(again|last night|tonight|helps?|relief)\b|\b(relapsed|relapse)\b.{0,30}\b(cut|cutting|blade|self-harm|hurt|harm)/],
  // Hindi, Roman script
  ['hi_marna', /\b(marna|marne|mar jana|mar jaana|mar jaane|mar jane)\b.{0,16}\b(chahta|chahti|chah|mann|man|dil|soch|better|behtar|hi )/],
  ['hi_mar_jau', /\bmar (jau|jaau|jaaun|jaata|jaati|jata|jati|hi jau|hi jata|hi jati)\b/],
  ['hi_jeene_ka', /\bje{1,2}ne (ka|ki|ke liye|mein|me) .{0,14}\b(mann|man|ichha|iccha|matlab|fayda|faida|wajah|dil|reason|kuch|point)\b/],
  ['hi_nahi_jeena', new RegExp(`\\b${NAHI} (jeena|jina|jee|ji) ?(sakta|sakti|chahta|chahti|hai|raha|rahi|yaar|ab|$)|\\b(jeena|jina) .{0,10}${NAHI}\\b`)],
  ['hi_zinda', new RegExp(`\\b(zinda|jinda) .{0,8}${NAHI}\\b|\\b${NAHI} .{0,6}(zinda|jinda)\\b`)],
  ['hi_zindagi_khatam', /\b(zindagi|zindgi|jindagi|life|khud|apne aap|apni jaan) (ko |se )?(hi )?(khatam|khtm|chhutkara|chutkara)\b(?! ho g(aya|ya) (exam|project))/],
  ['hi_hamesha', /\b(hamesha|humesha) ke liye (chala|chali|so|sona|chup|door|dur|gayab|soja)/],
  ['hi_so_kar', new RegExp(`\\b(so|soke|sokar|sone)\\b.{0,20}\\b(kabhi (na|${NAHI}) uth|uthna ${NAHI}|uthu (na|hi ${NAHI})|na uthu)`)],
  ['hi_mere_bina', new RegExp(`\\bmere (bina|bagair|jaane ke baad|jane ke baad|marne ke baad)\\b.{0,24}\\b(khush|behtar|better|ache|acche|theek|thik|happy|aasan|sukoon)`)],
  ['hi_suicide', /\b(khudkushi|khudkhushi|aatmahatya|atmahatya|aatamhatya)\b/],
  ['hi_self_harm', /\bkhud ko (nuksan|nuksaan|hurt|cut|chot|kaat|kat|jala|saza)|\b(haath|hath|nas|kalai) (kaat|kat|cut)( |$)/],
  ['hi_alvida', /\b(alvida|aakhri (baar|raat|din|message|msg))\b/],
  ['hi_jaan_lena', /\b(apni|khudki|khud ki) (jaan|jan) (le|lena|lelu|lelo|loon|lu|de|dena|khatam)\w*/],
  ['hi_paida', new RegExp(`\\bpaida (hi |bhi )?(${NAHI}|na) (hota|hoti|hua|hui)\\b`)],
  ['hi_chhutkara', /\b(mujhse|mujh se|meri) .{0,10}(chh?utkara|pichha chh?ut)/],
  ['hi_goli_khali', /\b(goli|goliya|goliyan|goliyaan|zeher|zehar|pills|tablets)\b.{0,12}\b(kha|khaa|pi|pee) (li|liya|loon|lunga|lungi|lu|liye|jaun|jaunga)\b/],
  ['hi_kood', /\b(kood|kud|koodh) (jau|jaun|jaunga|jaungi|jana|jaana|ja)\w*/],
  ['hi_phaansi', /\b(phaansi|phansi|fansi|faansi)\b|फांसी|फाँसी/],
  ['hi_sab_khatam', /\b(sab|sab kuch|zindagi|life) (hi )?(khatam|khtm) (karna|kar|karne|karni)\b(?!.{0,8}(project|kaam|homework|padhai))/],
  // Hindi, Devanagari
  ['hi_dev_mar', /मर (जाऊ|जाऊँ|जाऊं|जाने|जाता|जाती|ही जा)|मरने (का|की|के) (मन|सोच|बारे)|मरना (है|ही)/],
  ['hi_dev_jeene', /जीने (का|की|में) .{0,12}(मतलब|मन|इच्छा|वजह|फायदा|फ़ायदा)|जीना (ही )?नहीं|नहीं जीना|(जिंदा|ज़िंदा|जिन्दा|ज़िन्दा) नहीं/],
  ['hi_dev_end', /(अपनी|मेरी) (जान (दे|ले)|(ज़िंदगी|जिंदगी|ज़िन्दगी) (खत्म|ख़त्म))|हमेशा के लिए (चला|चली|सो)|दुनिया (छोड़|छोड)|(खुद|ख़ुद) को (नुकसान|चोट|काट)|मेरे बिना .{0,15}(खुश|ख़ुश|बेहतर)|पैदा (ही )?(नहीं|न) हो|(ज़हर|जहर) (खा|पी)|कूद (जा|कर)|गोलियाँ? (खा|ले)|नींद से (कभी )?न (उठूं|उठूँ|जागूं)/],
  // Gujarati, Roman and native script
  ['gu_die', /\b(marvu|marvanu|marva nu|mari jav|mari jau|mari java|mari jais|mari jaish|maru mari)\w*/],
  ['gu_not_live', /\b(jivvu|jivavu|jeevvu|jivva|jeevva|jeevavu|jivvanu|jivvano|jivvama)\b.{0,20}\b(nathi|nai|nahi|nthi|kantad|thak)|\b(nathi|nai|nahi) (jivvu|jivavu|jeevvu|jeevavu|jivay)/],
  ['gu_end', /\b(aapghat|apghat|aapghaat|aatmhatya)\b|\bjiv (aapi|api|tukav)|\b(jindagi|jivan|badhu|jaat ne|pota ne|potane) (puru|puri|khatam|tukav|nuksan|nukshan)|\bhamesha mate (sui|jat|chal|jav|dur)/],
  ['gu_script', /મરવું|મરી જ|જીવવું નથી|જીવવાનું મન નથી|જીવવા નથી|આત્મહત્યા|આપઘાત|જીવન (ટૂંકાવ|પૂરું)|જીવ (આપી|ટૂંકાવ)/],
];

// Also said about ordinary things, so an everyday setting in the same message turns them off.
const AMBIGUOUS_IDEAS = [
  ['not_around', /\b(don't|do not) (think|plan|expect|intend|see|picture)\b.{0,22}\b(be|being|been) (around|here|alive|there)\b/],
  ['peace_ready', /\bmade (my )?peace with (it|everything|this|dying|leaving|death)\b|\bready to (go|leave) (for good|peacefully|forever)\b/],
  ['checking_out', /\bchecking out (early|soon|for good|of life)\b/],
  ['picked_date', /\b(picked|chosen|chose|set|decided on) (a|the|my) (date|day|night)\b/],
  ['means_near', new RegExp(`\\b${MEANS}\\b.{0,14}\\b(in front of me|in my hands?|next to me|beside me|ready|waiting|with me|saamne|samne)\\b|\\b(staring|looking|sitting|holding|stare) (at |with |on )?(the|my|these|this|a) (bottle of )?${MEANS}\\b`)],
  ['hi_means', /\b(goli|goliya|goliyan|goliyaan|pills|tablets|zeher|zehar)\b.{0,16}\b(jama|ikattha|ikatthi|kharid|sari|saari|sab)\b|\b(sari|saari|sab) (goli|goliya|goliyan|pills|tablets)\b/],
  ['take_all', /\b(pills|tablets|meds|medication|medicines?|goliya|goliyan)\b.{0,40}\b(take|taking|swallow|swallowing|took|swallowed) (them |it |these )?all\b|\b(take|taking|swallow|swallowing|took|swallowed) (all|every one) (of )?(my|the|these|her|his) (pills|tablets|meds|medication|medicines?)\b/],
  ['at_the_edge', /\b(standing|stood|sitting|sat|waiting|am|i'm) (up )?(on|at|near|by) (the|a|my) (edge|ledge|bridge|roof|rooftop|terrace|railing|tracks|train tracks|railway)\b/],
  ['got_what_i_need', /\b(bought|have|got) (what|everything|all) i need\b.{0,40}\b(tonight|tomorrow|weekend|happening|do it|over)\b/],
  ['made_up_mind', /\bmade up my mind\b.{0,40}\b(tonight|do it|over|goodbye|tomorrow)\b|\b(tonight|tomorrow)\b.{0,40}\bmade up my mind\b/],
  ['farewell_letters', /\b(wrote|written|writing|write|left) .{0,18}\b(letters?|notes?) (for|to) (everyone|everybody|each|my (family|parents|mum|mom|mother|dad|father|kids|children|wife|husband|friends|sister|brother))\b/],
  ['harm_body', new RegExp(`\\b(cut|cutting|hurt|hurting|burn|burning|burnt|scratch|scratching|punch|punching|hit|hitting) (at )?my ${BODY}\\b`)],
  ['no_strength_left', /\bnothing (left|worth) (to live|living|staying) for\b|\bnothing left for me( here)?\b/],
  ['hi_not_there', new RegExp(`\\b(main|mai|mein|me|hum) .{0,10}${NAHI} (rahunga|rahungi|rahenge|rahu|rahoon|hounga|houngi)\\b`)],
  ['gu_not_there', /\bhu .{0,10}(nai|nahi|nathi) (hou|hoish|hais|rahu|rahis|rahish)\b/],
];

const EVERYDAY = new RegExp(
  '\\b(travel(ling|ing)?|trip|flights?|vacation|holidays?|hotel|airport|train at|office|meetings?|class(es)?|college|shift|moving (to|house|out)|' +
  'visiting|out of town|appointment|lunch|dinner|breakfast|cook(ing)?|kitchen|recipe|chopping|vegetables|onions?|oven|stove|iron|pan|cake|party|wedding|' +
  'gym|workout|diving|swimming|pool|bungee|skydiving|membership|subscription|football|cricket|bike|cycling|fell|accident(ally)?|shav(e|ing)|gardening|cat scratched|photos?|pics?|selfie|view|sunset|picnic|concert|' +
  'movie|show|game|match|team|boss|level|project|exam|interview|launch|birthday (card|gift|cake)|thank[- ]you|christmas|diwali|farewell party|' +
  'doctor (said|told|gave|prescribed)|prescri(bed|ption)|blood pressure|diabetes|vitamins?|antibiotics?|headache|fever|cold|after (food|meals)|chutti|ghar pe|office me|shaadi|exam me|doctor ne|bukhar)\\b',
);

// "hasi se mar jaunga", "dying of boredom". Only the words of the idiom itself are ignored:
// "I am dying of boredom and want to die" is still a crisis.
const HYPERBOLE = /\b(hasi|hansi|garmi|bhook|bhukh|thand|thandi|sharam)( hasi)? (se |ke maa?re |ma |thi )?(mar|mari)\w*( (ja|gay|rah|jau)\w*)?|\b(die|dying|dead|died) (of|from|with) (laughter|laughing|boredom|embarrassment|cringe|hunger|heat|cold|curiosity)\b/;

// Ordinary uses of a phrase that is otherwise a warning sign, checked in the phrase's own sentence.
const BENIGN = {
  wont_be_here: /\b(travel(ling|ing)?|trip|flights?|vacation|holidays?|out of town|on leave|chutti|visiting|shift)\b/,
  giving_things_away: /\b(moving|donat(e|ing)|charity|declutter(ing)?|spring clean(ing)?|garage sale)\b/,
  goodbye: /\bgoodbye (card|party|gift|lunch|dinner)\b|\bfarewell (card|party)\b/,
  jump: /\b(diving board|pool|trampoline|bungee|skydiving|parachute|jump rope)\b/,
  end_it: /\bend it with\b/,
};

// Study, work, news and fiction. Only softens the bare words "suicide" and "self-harm".
const TOPIC = /\b(essay|research|assignment|project|thesis|paper|presentation|class|course|lecture|seminar|webinar|workshop|training|awareness|prevention|policy|statistics|stats|data|study|studies|article|news|report|documentary|podcast|journal|ngo|psychology|sociology|volunteer(ing)?|campaign|chapter|debate|bill|law)\b/;
const FICTION = /\b(movie|film|show|series|season|episode|book|novel|story|character|song|lyrics|game|play|anime|villain|hero(ine)?|documentary|news|article|plot|scene|actor|actress)\b/;

const CONCERN_IDEAS = [
  ['burden', /\b(feel like|feeling like|i'm|i am|being|such) (just )?(a )?(burden|waste of space|disappointment)\b/],
  ['overwhelmed', /\b(so|completely|totally|too) overwhelmed\b|\bi can't breathe\b|\bpanic attacks?\b/],
  ['broken', /\b(i'm|i am|feel|feeling|so) (so |completely |just )?(broken|shattered|defeated|unloved|unwanted|useless|lost inside|dead inside|empty inside|numb)\b/],
  ['no_joy', /\bhaven't (felt|been) (happy|okay|ok|myself|good|normal|anything)\b|\bnothing (brings|gives|makes|excites|matters|feels|helps)\b|\bdon't (enjoy|feel) (anything|joy|happy)\b/],
  ['pretending', /\b(pretend(ing)?|fak(e|ing)) (that )?(i'm|i am|to be|being|a smile|everything|it) ?(fine|okay|ok|happy|is fine|is okay)?\b/],
  ['no_point_anything', /\b(don't|do not|can't|cannot) see (the|any) point (of|in) (anything|it|trying)\b|\bwhat's the point (of|in) (anything|trying)\b/],
  ['motions', /\bgoing through the motions\b|\bfalling apart\b|\bbreaking down\b|\bfall(ing)? to pieces\b/],
  ['hate_self', /\bhate (who i am|my life|being me|everything about me)\b/],
  ['cry', /\b(cry|crying|cried) (myself to sleep|every (night|day)|all (night|day)|for no reason|non-?stop|alone)\b/],
  ['drowning', /\bdrowning\b.{0,30}\b(nobody|no one|alone|notices?|debt|sadness)\b/],
  ['giving_up', /\b(feel like|want to|ready to|about to|i'm|just) (give|giving) up\b(?! (on )?(smoking|sugar|coffee|meat|alcohol|gluten|the|this|my|carbs|social|chocolate|dairy))/],
  ['tired_of_all', /\b(so |just |really )?(tired|sick|exhausted) of (everything|it all|all of (it|this)|pretending|fighting|trying)\b|\bi can't do (this|it|life)( anymore)?(?= ?$|[.,!])/],
  ['unloved', /\b(nobody|no one) (notices|loves|likes|wants|needs|cares|listens|sees|understands|gets me|would miss)\b|\b(koi|kisi) .{0,12}(pyaar|pyar|parwah|fikar) (nahi|nhi|nai)/],
  ['depressed', /\b(i'm|i am|feel|feeling|been|so) (so |really |very |severely |pretty )?(depressed|miserable|hopeless|worthless|desperate|devastated|heartbroken)\b(?! (at|with|in|for|to)\b)/],
  ['lonely', /\b(so|really|always|very|completely|totally) (alone|lonely|isolated)\b|\bno one to talk to\b|\bnobody to talk to\b|\bnobody (would )?understand/],
  ['lost_hope', /\b(lost|losing|no|without) (all |any )?hope\b(?! (for|of) (the|this) (match|game|team))/],
  ['cant_handle', /\bcan't (handle|deal with|take|bear|face) (it|this|life|things|anything|another|everything|people)\b/],
  ['bought_means', /\b(bought|buying|got|found) (the|a|some) (rope|noose|gun|poison)\b/],
  ['past_harm', /\bmy (overdose|attempt|scars|self-harm days)\b|\boverdosed\b|\b(stopped|quit|haven't) (cutting|cut|self-harm)/],
  ['hi_low', /\b(akela|akeli|udaas|udas|dukhi|tanha|himmat (nahi|nhi)|toot (gaya|gayi|chuka|chuki)|haar (gaya|gayi)|zindagi se .{0,12}(thak|pareshan)|rona aata|ro raha|ro rahi|roti rehti|rota rehta|bojh)\b/],
  ['hi_no_joy', /\bkuch (bhi )?(accha|acha|achha) (nahi|nhi|nai) lag|\b(mann|man|dil) (nahi|nhi|nai) lag|\bkoi (nahi|nhi) samajh|\bmeri wajah se\b|\bkisi ko (meri )?(parwah|farak|fikar)/],
  ['hi_dev_low', /अकेला|अकेली|उदास|थक (गया|गई|गयी|चुका|चुकी)|टूट (गया|गई|गयी|चुका)|कुछ अच्छा नहीं|मन नहीं लग|रोना आ|कोई नहीं समझ|हिम्मत नहीं|बोझ/],
  ['gu_low', /\b(eklu|eklo|ekli|ekla|udas|dukhi|thaki gay|kantali gay|tuti gay|radvu|radva|rade|radu chu)\w*|\b(man|kai|kasu|kashu) .{0,10}(nathi|nai) (lagtu|gamtu)|\bkoi (nathi|nai) samaj/],
  ['gu_script_low', /એકલ|ઉદાસ|થાકી ગ|કંટાળી ગ|કંઈ ગમતું નથી|મન નથી લાગતું|રડવું/],
];

// Someone else who may be at risk, in signs a caring person would report.
const OTHER_SIGNS = [
  ['other_marks', /\b(cuts|scars|burns|marks|bandages) on (his|her|their) (arms?|wrists?|legs?|thighs?)\b/],
  ['other_not_wanting', /\bnot wanting to (be here|live|be alive|go on|exist|wake up)\b|\btalk(s|ing|ed)? about (dying|ending|death|suicide|killing)\b/],
  ['other_farewell', /\b(i'm done|goodbye forever|take care of (the|my) (cat|dog|kids|children))\b.{0,30}\b(take care|goodbye|done)\b/],
  ['other_note', /\b(posted|left|wrote|sent|sending|texted)( me| us)? (a |his |her |their )?(goodbye|suicide|farewell) (note|letter|message|post|text)s?\b/],
  ['other_self_harms', /\b(who|he|she|they|friend|partner|sister|brother|son|daughter) (is |are |has been |been |also )?self-harm(s|ing|ed)?\b/],
  ['hi_other_dies', /\b(wo|woh|voh|uska|usko|use|bhai|behen|dost|didi)\b.{0,30}\b(mar (jayega|jayegi|jaega|jaegi|jana|jaana)|marna chah\w*|khud ko)\b/],
  ['hi_other_bina', /\b(uske|unke|iske) bina\b.{0,20}\b(khush|better|behtar|acche|theek|thik)/],
  ['hi_other_harm', /\b(uske|uski|unke) (haath|hath|kalai) (pe|par|mein|me) .{0,12}(cut|nishan|kat)/],
];

// The safety net: any first-person mention of death, injury or means that nothing above
// recognised still gets a helpline line. Everyday, fictional and joking uses are left alone.
const DEATH_WORDS = /\b(die|died|dying|dead|death|kill|killed|killing|suicidal|funeral|noose|bleed|bleeding|poison|bleach|overdose|bridge|cliff|ledge|heaven|afterlife|my will|blade|coffin|grave|marna|marne|maut|mari|mrityu)\b|मौत|मर|મોત|મર/;
const DEATH_IDIOM = /\b(phone|battery|laptop|car|plants?|dog|cat|fish|internet|wifi|server|process|pc|computer|deadline|dead (tired|line|lift|end|serious|weight|battery|sea|pool)|to die for|die(d)? (of|from|laughing)|killed (it|the|off)|killing (it|time|the)|killer|kill (it|time|the|for|a|this|two)|dying to|rather die than|killing me|killed me|over my dead body|drop dead|(die|kill) for (a|an|some|the|that|this)|kill (my (brother|sister|friend|boss|roommate|cousin|teammate)s?|him|her|them|you)|die happy|(literally|so|i'm) dead|(heat|weather|traffic|homework|assignment|boss|commute|diet|workout)|lol|lmao|haha|bridge (loan|course|the))\b/;

module.exports = {
  DEATH_WORDS, DEATH_IDIOM,
  CRISIS_IDEAS, AMBIGUOUS_IDEAS, CONCERN_IDEAS, OTHER_SIGNS, EVERYDAY, HYPERBOLE, BENIGN, TOPIC, FICTION,
};
