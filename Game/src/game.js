// REAL — game director: chapters, needs, time, Jax, careers, Life Level, phone, save/load.
import { UI, h, money, clock, wait } from './ui.js';
import { streakAnswer, streakInfo, streakBonus, STREAK_GOAL } from './streak.js';
import { askGrade, gradeName, gradeStart } from './grade.js';
import { controlPrefs, setControlPref } from './keyboard.js';
import { cursiveClass } from './cursive.js';
import { citySchool } from './cityschool.js';
import { isCalm, setCalm } from './calm.js';
import { parkJog } from './jog.js';
import { storyGoal, storyApp } from './story.js';
import { writingLab } from './writelab.js';
import * as A from './activities.js';
import { schoolSettings, isSchool, reportView, assignmentView } from './school.js';
import { runActivity } from './learnkit.js';
import { markWords, talkLog, SPEEDS, speedName, setSpeed, say as sayIt, loadNatural, readToMe, setReadToMe, voiceSaved, saveVoice, forgetVoice } from './readalong.js';
import { familyView } from './family.js';
import { toolbox } from './toolbox.js';
import { celebrate, trophiesApp } from './rewards.js';
import { heartEl } from './art.js';
import { tipsOff, setTips } from './tutorial.js';
import { VERSION, whatsNew } from './version.js';
import { heartOn, setHeart, askHeart } from './heart.js';
import { LANGS, lang, setLang, tr } from './i18n.js';
import { Edu, newEdu, SKILLS, SUBJECTS, STATES } from './edu.js';
import { lifeLevel, LIFE_CATS, CAREERS, TIER_NAMES, careerStatus, setSkillNames, ACHIEVEMENTS, INVITE_LEVEL, INVITE_MIN_DAY } from './life.js';
setSkillNames(SKILLS);

const SAVE_KEY = 'real.save.v2';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function newState(profile) {
  return {
    v: 2, name: profile.name, species: profile.species, outfit: profile.outfit,
    chapter: 'prologue', quest: 'prologue_walk', day: 1, time: 17.5, timeScale: 1,
    money: 0, energy: 80, hunger: 60, mood: 55,
    pantry: {}, stats: { shifts: 0, earned: 0, spent: 0, mistakes: 0 }, flags: {}, location: 'club', pos: null,
    bank: [], bills: [], messages: [], wardrobe: ['black', 'navy'],
    edu: newEdu(), jobs: [], job: null, friends: { Rosa: 0, Dee: 0, Okafor: 0, Jax: 0 }, achievements: {}, ending: null,
  };
}
export function loadSave() {   // the main save, or the backup copy if the main one is missing or damaged
  for (const k of [SAVE_KEY, SAVE_KEY + '.bak']) { try { const s = JSON.parse(localStorage.getItem(k)); if (s && s.v === 2 && s.name) return s; } catch (e) {} }
  return null;
}
/** A save as text the student can keep or move to another device (copy, or download as a file). */
export const saveToText = (s) => 'REALSAVE1:' + btoa(unescape(encodeURIComponent(JSON.stringify(s))));
export function saveFromText(t) {
  try { const m = String(t).trim().match(/REALSAVE1:([A-Za-z0-9+/=]+)/); if (!m) return null; const s = JSON.parse(decodeURIComponent(escape(atob(m[1])))); return s && s.v === 2 && s.name ? s : null; } catch (e) { return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY + '.bak'); localStorage.removeItem('real.save.v1'); } catch (e) {} }

export class Game {
  constructor(state, hooks) {
    this.state = state; this.hooks = hooks;
    this.edu = new Edu(state.edu, { day: () => this.state.day, onState: (sk, st) => this.onSkill(sk, st), onRecord: () => streakAnswer(this) });
    if (state.pendingStart) { const gs = gradeStart(state.pendingStart); state.school = Object.assign(state.school || {}, { band: gs.band }); this.edu.setStart(gs.level); state.wordLevel = this.edu.floor('reading'); delete state.pendingStart; }   // the grade chosen in the creator
    this.busy = false;
  }
  sfx(n) { this.hooks.sfx(n); }
  /** Save on this device. If the storage is full, make room (saved translations can be made again) and try once more; if it
   *  still fails, tell the player, so progress is never lost in silence. */
  save() {
    const j = JSON.stringify(this.state), put = (k) => { try { localStorage.setItem(k, j); return true; } catch (e) { return false; } };
    let ok = put(SAVE_KEY);
    if (!ok) { try { for (const k of Object.keys(localStorage)) if (k.startsWith('real.tq.')) localStorage.removeItem(k); } catch (e) {} ok = put(SAVE_KEY); }
    if (ok) {
      this.state.savedAt = Date.now(); this._saveWarn = 0;
      if (!this._bak || Date.now() - this._bak > 60000) { this._bak = Date.now(); put(SAVE_KEY + '.bak'); }
    } else if (!this._saveWarn || Date.now() - this._saveWarn > 300000) {
      this._saveWarn = Date.now(); UI.toast(tr('This device could not save your game. It may be out of space. Open Settings and copy your save code to keep your progress.'), 'warn', 9000);
    }
    return ok;
  }
  life() { return lifeLevel(this.state, this.edu); }
  /** How hard the game's own words may be (1–6). It follows the player's reading: one level above the highest
   *  reading level where they can do at least two skills on their own. It is saved and never goes back down. */
  wordLevel() {
    const s = this.state, bands = Object.values(SKILLS).filter((k) => k.subj === 'reading' && this.edu.state(k.id) >= 3).map((k) => k.band).sort((a, b) => b - a);
    const lv = Math.max(bands.length >= 2 ? Math.min(6, bands[1] + 1) : 1, this.edu.start ? this.edu.floor('reading') : 1);   // a learner who started at a higher grade reads richer words from the start
    if (lv > (s.wordLevel || 1)) s.wordLevel = lv;
    return s.wordLevel || 1;
  }
  onSkill(sk, st) {
    if (st >= 3) UI.toast(`${SUBJECTS[sk.subj].icon} ${sk.name}: ${STATES[st]}`, st >= 4 ? 'gold' : 'good', 3000);
    if (st === 4) { celebrate(this, `${SUBJECTS[sk.subj].icon} ${sk.name}: mastered!`, 'You know this one for good.'); if (this.edu.masteredCount() >= 5) this.achieve('mastered5'); }
  }
  achieve(id) {
    const s = this.state; if (s.achievements[id]) return;
    s.achievements[id] = s.day; this.sfx('level');
    celebrate(this, `🏆 ${ACHIEVEMENTS[id][0]}`, ACHIEVEMENTS[id][1]);
  }
  befriend(n, v = 1) { this.state.friends[n] = (this.state.friends[n] || 0) + v; }
  spend(amt, desc) { const s = this.state; s.money = Math.round((s.money - amt) * 100) / 100; s.stats.spent += amt; s.bank.unshift({ day: s.day, desc, amt: -amt }); }
  earn(amt, desc) { const s = this.state; s.money = Math.round((s.money + amt) * 100) / 100; s.stats.earned += amt; s.bank.unshift({ day: s.day, desc, amt }); if (s.money >= 300) this.achieve('saver'); }
  feed(n) { this.state.hunger = Math.min(100, this.state.hunger + n); if (n > 0) this.state.flags.ate = true; }
  message(from, text) { this.state.messages.unshift({ from, text, day: this.state.day, read: false }); this.sfx('msg'); if (this.state.flags.phone) UI.toast(`New message · ${from}`, 'info'); }

  // ------------------------------------------------------------------ time & needs (1 real minute ≈ 80 game minutes)
  tick(dtHours) {
    const s = this.state;
    s.time += dtHours;
    if (s.chapter === 'prologue') return;
    s.energy = Math.max(0, s.energy - dtHours * 1.05);   // the clock runs fast, so these stay gentle per minute of play
    s.hunger = Math.max(0, s.hunger - dtHours * 1.35);
    if (s.hunger < 15 && !this._hw) { this._hw = true; UI.toast('You are hungry. Eat some food soon.', 'warn', 3500); }
    if (s.hunger > 30) this._hw = false;
    if (s.energy < 12 && !this._ew) { this._ew = true; UI.toast('You’re exhausted. Head home and sleep.', 'warn', 3500); }
    if (s.energy > 25) this._ew = false;
    if (s.time >= 24.5 && !this.busy && s.flags.housed) this.passOut();
    if (this.eventsTick) this.eventsTick();
    this.checkMilestones();
  }
  advance(hours) { this.state.time += hours; this.state.energy = Math.max(0, this.state.energy - hours * 2); this.state.hunger = Math.max(0, this.state.hunger - hours * 3); }

  checkMilestones() {
    const s = this.state; if (this._mt && performance.now() - this._mt < 2000) return; this._mt = performance.now();
    const ll = this.life().level;
    if (ll >= 4 && s.flags.hired && !s.flags.jaxChallenge) {
      s.flags.jaxChallenge = { target: 300, by: s.day + 7 };
      this.message('Jax', `Still at Fresh Mart? Cute. Bet you can’t have $300 in the bank by Day ${s.day + 7}. Loser buys coffee.`);
    }
    if (s.flags.jaxChallenge && !s.flags.jaxChallengeDone && s.money >= s.flags.jaxChallenge.target) {
      s.flags.jaxChallengeDone = 'won'; this.befriend('Jax', 2); s.stats.wiseChoices = (s.stats.wiseChoices || 0) + 1;
      this.message('Jax', 'Okay. $300. You’re for real. Coffee’s on me… this time.');
    }
    if (ll >= INVITE_LEVEL && s.day >= INVITE_MIN_DAY && s.flags.hired && !s.flags.invited && s.chapter !== 'prologue' && (!s.story || s.story.ch >= 6)) {   // The Club calls in the last chapter of the story
      s.flags.invited = s.day; s.quest = 'invite'; this.achieve('invited');
      this.message('The Club', `${s.name}, the Council has watched you grow. You showed independence, responsibility, knowledge and achievement. The Club wants to talk about letting you back in. Take the bus to The Club when you are ready.`);
      setTimeout(() => this.message('Jax', 'Heard The Club’s calling you back. Funny. I never left… and I’m still not sure I belong there.'), 4000);
    }
    if ((s.jobs || []).length >= 2) this.achieve('two_jobs');
    this.townTell && this.townTell();
    if (!s.flags.wlabMsg && s.flags.hired && s.day >= 2) { s.flags.wlabMsg = 1; this.message('City Library', '✏️ The Writing Lab is open on your phone: write strong sentences, build paragraphs, and learn to think like a detective.'); }
  }

  // ------------------------------------------------------------------ objectives
  objective() {
    const s = this.state, q = s.quest;
    const T = (text, target) => ({ text, target });
    switch (q) {
      case 'prologue_walk': return T('The Council wants to see you. Walk to the Council Room.', 'CLUB_COUNCIL');
      case 'find_way': return T(s.flags.readFirstSign ? 'Follow the road to the city' : 'Find your way', s.flags.readFirstSign ? null : 'WILD_SIGN');
      case 'find_help': return T('Go to the Community Center on Main St. They can help you.', 'NPC_Counselor');
      case 'job': return T('Fresh Mart needs a worker. Talk to Rosa, the boss.', 'NPC_Manager_Idle');
      case 'clockin': return T('Start your shift: tap the time clock in the back room', 'Interact_TimeClock');
      case 'shift': {
        const sh = s.shift; if (!sh) return T('Great work today!', null);
        if (sh.register < sh.need.register) return T(`Help shoppers at the register (${sh.register}/${sh.need.register})`, 'Interact_Register_01');
        if (sh.stock < sh.need.stock) return T(`Stock the shelf: ${sh.product[0]} ${sh.product[2]}. Find the right aisle.`, null);
        if (sh.inv < sh.need.inv) return T('Count the boxes in the back room', 'Interact_InventoryCount');
        return T('All done! Go see Rosa to get paid', 'NPC_Manager_Idle');
      }
      case 'jax1': return T('You got paid! Take a walk down Main St.', 'NPC_Jax');
      case 'home': {
        const food = Object.values(s.pantry || {}).some((n) => n > 0);
        if (!s.flags.ate && !food) return T('Your fridge is empty. Eat at the Diner, or buy food at Fresh Mart', s.location === 'apartment' ? 'Interact_ExitDoor' : 'Door_Diner');
        // sleeping only works in the evening: before then, the goal suggests what to do with free time instead
        if (s.flags.ate && s.flags.billsSeen && s.time < 19 && s.energy > 40) return T('Free time! Learn in 📚, jog in the park, or rest. Done for today? Your bed skips to night.', s.location === 'apartment' ? 'Interact_ExitDoor' : 'Interact_ParkJog');
        return s.location === 'apartment' ? T(s.flags.ate ? (s.flags.billsSeen ? 'Get some sleep' : 'Check your bills at the desk') : 'Eat something (fridge)', s.flags.ate ? (s.flags.billsSeen ? 'Interact_Sleep' : 'Interact_Bills') : 'Interact_Fridge')
        : T('Buy food if you want, then go home to your apartment', 'Door_ApartmentLobby');
      }
      case 'invite': return s.location === 'apartment' ? T('The Club has invited you back. Head out to the bus stop.', 'Interact_ExitDoor') : T('The Club has invited you back. Take the bus to The Club.', 'Interact_BusStop');
      default: {
        if (s.hunger < 22 && s.chapter !== 'prologue') {   // starving: eating comes first, with an arrow to food
          const food = Object.values(s.pantry || {}).some((n) => n > 0);
          if (s.location === 'apartment') return T(food ? 'You are very hungry. Eat some food from the fridge' : 'You are very hungry and the fridge is empty. Get a meal at the Main St Diner', food ? 'Interact_Fridge' : 'Interact_ExitDoor');
          return T('You are very hungry! Eat at the Diner or at home', 'Door_Diner');
        }
        if (s.location === 'apartment') {
          // a story goal that happens at home (cook a meal) points to the fridge, instead of sending you out and back in
          const sg = s.time <= 20 && storyGoal(this); if (sg && sg.target === 'Door_ApartmentLobby') return T(sg.text, 'Interact_Fridge');
          return T(s.time > 20 ? 'Get some sleep' : 'Head out and live your day', s.time > 20 ? 'Interact_Sleep' : 'Interact_ExitDoor');
        }
        if (s.mission) return T(`${s.mission.text}${s.mission.loc !== s.location ? ' (' + ({ district: 'Starting District', midtown: 'Midtown', opportunity: 'Opportunity District', heights: 'The Heights' })[s.mission.loc] + ')' : ''}`, 'MISSION');
        if (s.flags.jaxStealDue && !s.flags.jaxSteal) return T('A person waits by Thread & Co…', 'NPC_Jax');
        if (s.flags.jax3due && !s.flags.jax3) return T('Jax wants to talk at the corner of Main & Fresh', 'NPC_Jax');
        if (!s.flags[`worked${s.day}`] && s.time < 17) return T('Work today’s shift at Fresh Mart (clock in)', 'Interact_TimeClock');
        const unpaid = s.bills.find((b) => !b.paid && b.due <= s.day + 1);
        if (unpaid) return T(`Pay your bill: ${unpaid.name} (${money(unpaid.amount)}) — Bills app`, null);
        if (s.flags.baristaTip && !(s.jobs || []).includes('barista')) return T('Ask Dee about the coffee job at Daily Grind', 'Door_CoffeeShop');
        if (s.event && s.location === 'district' && this.constructor.EVENTS && this.constructor.EVENTS[s.event.id]) { const E = this.constructor.EVENTS[s.event.id]; return T(`${E.icon} ${E.title} (optional)`, s.location === 'district' ? s.event.at : null); }
        if (s.biz && s.biz.last !== s.day && !s.biz.staff.length && s.time < 18) return T(`Open your ${s.biz.name} for the day (Brighter Park)`, s.location === 'district' ? 'CART' : null);
        if (s.pet && s.pet.fed !== s.day && s.time > 17) return T(`Go home and feed ${s.pet.name}`, null);
        if (s.time >= 21 && s.flags.housed) return T('It’s late. Go home and get some sleep', s.location === 'district' ? 'Door_ApartmentLobby' : null);   // nothing in the story can happen at night: rest for tomorrow
        { const sg = storyGoal(this); if (sg && !(/Save \$/.test(sg.text) && s.flags[`worked${s.day}`])) return T(sg.text, sg.target && (sg.target === 'Door_ApartmentLobby' || sg.target === 'Interact_TimeClock' || s.location === 'district') ? sg.target : null); }
        const ll = this.life();
        const next = [['midtown', 3, 'Midtown'], ['opportunity', 5, 'the Opportunity District'], ['heights', 8, 'The Heights']].find(([k, lv]) => ll.level >= lv && !(s.visited || {})[k]);
        if (next) return T(`New district open: take the bus to ${next[2]}`, s.location === 'district' ? 'Interact_BusStop' : 'D:bus');
        // free time: suggest one concrete step in the area that is furthest behind, so there's always a clear next thing to do
        const home = s.location === 'district';
        const tips = {
          education: ['practise a skill in 📚 Learn on your phone', null],
          career: ['look for a better job on the Career board at the Community Center', 'Door_CareerCenter'],
          financial: ['save some money and pay bills on time (🧾 Bills app)', null],
          health: ['go for a jog in Brighter Park', 'Interact_ParkJog'],
          decisions: ['practise critical thinking in 📚 Learn on your phone', null],
          relationships: ['say hi to Dee at the Daily Grind', 'Door_CoffeeShop'],
          reputation: ['do great work on your next shift', null],
          independence: ['keep paying your own rent on time', null],
          entrepreneurship: ll.level >= 6 ? ['plan a business at the Small Business Center (Opportunity District)', null] : null,
        };
        const behind = Object.entries(ll.scores).filter(([k]) => tips[k]).sort((a, b) => a[1] - b[1]).slice(0, 3);
        const lowest = behind[Math.floor(s.time) % Math.max(1, behind.length)];   // rotate hourly among the three areas furthest behind
        const [tip, key] = lowest ? tips[lowest[0]] : ['explore the city', null];
        return T(`Grow your Life Level (${ll.level} → ${ll.level + 1}): ${tip}`, home ? key : null);
      }
    }
  }

  // ------------------------------------------------------------------ interactions (sockets in the district / apartment)
  interaction(sock) {
    const s = this.state, k = sock.key, q = s.quest, G = this;
    if (!s.flags.housed && !/^Interact_BusStop|^Interact_ParkBench|^Interact_ParkJog/.test(k) && /^Door_|^Interact_/.test(k) && k !== 'Door_CareerCenter') {
      if (/Register|StockShelf|TimeClock|InventoryCount|Basket|Produce|Manager|Training/.test(k)) return null;
      if (/^Door_/.test(k)) return { label: 'Closed to you for now', run: () => UI.toast('You have no money and no account yet. Find the Community Center on Main St first.', 'info', 3800) };
    }
    const map = {
      Door_CareerCenter: () => ({ label: 'Community Center', run: () => s.flags.housed ? this.counselor() : this.housing() }),
      Interact_TimeClock: () => (q === 'clockin' || (q !== 'shift' && s.flags.hired && !s.flags[`worked${s.day}`])) ? { label: 'Clock in', run: () => this.clockIn() } : { label: 'Training board', run: () => this.training() },
      Interact_TrainingBoard: () => ({ label: 'Read training board', run: () => this.training() }),
      Interact_Register_01: () => q === 'shift' && s.shift && s.shift.register < s.shift.need.register ? { label: 'Serve customer', run: () => this.registerTask() } : null,
      Interact_InventoryCount: () => q === 'shift' && s.shift && s.shift.register >= s.shift.need.register && s.shift.stock >= s.shift.need.stock && s.shift.inv < s.shift.need.inv ? { label: 'Count inventory', run: () => this.inventoryTask() } : null,
      Interact_BasketPickup: () => ({ label: 'Shop for groceries', run: () => A.shop(G).then((ok) => ok && UI.toast('Groceries are in your fridge at home.', 'good')) }),
      Interact_ProduceRestock: () => ({ label: 'Shop for groceries', run: () => A.shop(G) }),
      Door_ApartmentLobby: () => (s.home && s.home !== 'starter' ? { label: 'The Starter Apartments', run: () => UI.toast('You moved out. Your home is now ' + this.hooks.HOMES[s.home].name + '.', 'info', 3200) } : { label: 'Enter The Starter Apartments', run: () => this.hooks.enterApartment() }),
      Interact_ExitDoor: () => ({ label: 'Go outside', run: () => this.hooks.exitApartment() }),
      Interact_Fridge: () => s.pet && s.pet.fed !== s.day ? { label: `Feed ${s.pet.name}`, run: () => this.petCare('feed') } : ({ label: 'Eat', run: () => A.eat(G).then((ok) => { if (ok) { s.flags.ate = true; this.hooks.playerAnim('Pickup'); } }) }),
      Interact_Cook: () => ({ label: 'Cook', run: () => A.eat(G).then((ok) => { if (ok) s.flags.ate = true; }) }),
      Interact_Eat: () => ({ label: 'Sit at the table', run: () => { this.hooks.playerAnim('Sit', 3); this.advance(0.25); } }),
      Interact_Bills: () => ({ label: 'Pay bills', run: () => { s.flags.billsSeen = true; return A.bills(G); } }),
      Interact_Sleep: () => ({ label: 'Sleep', run: () => this.sleep() }),
      Interact_Wardrobe: () => ({ label: 'Change outfit', run: () => this.wardrobe() }),
      Interact_Storage: () => ({ label: 'Storage', run: () => UI.toast('Empty. All you had at The Club stayed at The Club.', 'info', 3200) }),
      Interact_Phone: () => ({ label: 'Relax on the couch', run: () => { this.hooks.playerAnim('Sit', 4); s.mood = Math.min(100, s.mood + 8); this.advance(0.5); } }),
      Interact_Shower: () => ({ label: 'Shower', run: () => { s.mood = Math.min(100, s.mood + 10); s.energy = Math.min(100, s.energy + 5); this.advance(0.25); UI.toast('Fresh. +Mood', 'good'); } }),
      Door_CoffeeShop: () => ({ label: 'Daily Grind Coffee', run: () => this.coffee() }),
      Door_Diner: () => ({ label: 'Main St Diner', run: () => A.menuBuy(G, 'Main St Diner', '🍔', [
        { name: 'Burger & fries', price: 11.5, icon: '🍔', note: '+60 food. Fast, but about 4× the cost of cooking.', apply: () => { this.feed(60); s.stats.mealsEaten = (s.stats.mealsEaten || 0) + 1; this.advance(0.6); } },
        { name: 'Soup of the day', price: 6.25, icon: '🍲', note: '+35 food', apply: () => { this.feed(35); this.advance(0.4); } },
        { name: 'Pancake stack', price: 8.75, icon: '🥞', note: '+45 food, +mood', apply: () => { this.feed(45); s.mood += 8; this.advance(0.5); } }]) }),
      Door_Clothing: () => ({ label: 'Thread & Co', run: () => this.clothing() }),
      Door_Gym: () => ({ label: 'Grow Gym', run: () => A.menuBuy(G, 'Grow Gym', '🏋️', [
        { name: 'Day pass workout', price: 5, icon: '🏋️', note: '+15 mood, −10 energy. A fit body pays off later.', apply: () => { s.mood = Math.min(100, s.mood + 15); s.energy = Math.max(0, s.energy - 10); s.stats.workouts = (s.stats.workouts || 0) + 1; this.advance(1); } }]) }),
      Interact_BusStop: () => ({ label: s.quest === 'invite' ? 'Take the bus to The Club' : 'Bus schedule', run: () => this.bus() }),
      Interact_ParkJog: () => ({ label: 'Go for a jog', run: async () => {
        let r;
        do {
          r = await parkJog(this); if (!r) return;
          const bonus = Math.min(8, Math.floor(r.score / 6));
          s.mood = Math.min(100, s.mood + 12 + bonus); s.energy = Math.max(0, s.energy - 8); s.stats.workouts = (s.stats.workouts || 0) + 0.5 + Math.min(1, r.score / 40);
          s.stats.jogBest = Math.max(s.stats.jogBest || 0, r.score); s.stats.jogs = (s.stats.jogs || 0) + 1; this.advance(0.5); this.save();
          UI.toast(`🏃 ${r.score} ${tr('points')} · +${tr('Mood')}`, 'good');
        } while (r.again && s.energy > 10);
      } }),
    };
    if (s.event && s.event.at === k && s.location === 'district' && this.constructor.EVENTS && this.constructor.EVENTS[s.event.id]) { const E = this.constructor.EVENTS[s.event.id]; return { label: `${E.icon} ${E.title.replace(/ (in|at) .*$/, '')}`, run: () => this.runEvent() }; }
    if (/^Interact_ParkBench/.test(k)) return { label: 'Sit and relax', run: () => { this.hooks.playerAnim('Sit', 4); s.mood = Math.min(100, s.mood + 10); this.advance(0.5); } };
    if (/^Interact_StockShelf_A/.test(k)) {
      if (q === 'shift' && s.shift && s.shift.register >= s.shift.need.register && s.shift.stock < s.shift.need.stock) { const aisle = parseInt(k.slice(-1), 10); return { label: `Stock aisle ${aisle}`, run: () => this.stockTask(aisle) }; }
      return null;
    }
    const f = map[k];
    return f ? f() : null;
  }

  // ------------------------------------------------------------------ Chapter 1 → 2: arriving, the Community Center
  arrive() {
    const s = this.state;
    if (s.chapter !== 'nowhere') return;
    s.chapter = 'city'; s.quest = 'find_help'; this.achieve('found_way');
    s.stats.daysIndependent = 0;
  }
  async readSign(sign) {
    const ok = await A.readSign(this, sign);
    if (sign.key === 'sign_start') this.state.flags.readFirstSign = true;
    if (sign.key === 'sign_fork') this.state.flags.readFork = true;
  }
  async housing() {
    const s = this.state, O = 'Mr. Okafor · Community Center';
    await UI.say(O, 'Welcome to the Starting District. You look like you walked a long way. Let’s get you sorted out: somewhere to sleep, and a way to earn.');
    const c = await UI.say(O, 'Where are you staying tonight?', ['I don’t have a place yet. I just got here.', 'I lived at The Club until today. Now I have nothing.', 'Could you help me find somewhere to stay?']);
    await UI.say(O, ['Thanks for being honest. That’s the first step. Let’s fix it together.', 'The Club, huh? That is not a big deal here. We all start some place. Most people start right where you are.', 'That’s exactly what I’m here for. Asking for help is smart, not weak.'][c] || 'Let’s get you sorted out.');
    await UI.say(O, 'Fresh Start pays for your first week in Unit 3B at The Starter Apartments. After that, rent is $300 a week. Fresh Start pays half for your first four weeks, so you pay $150. It is small, but it is yours to care for.');
    await UI.say(O, 'I checked your bank account too. All you had from The Club is gone, but you still have $100. And here is a plain phone. It is not fancy, but it works.');
    s.flags.housed = true; s.flags.phone = true; this.achieve('first_home'); this.befriend('Okafor', 2);
    this.earn(100, 'Remaining balance (basic account)');
    s.bills = [{ id: 'phone1', name: 'Phone plan', amount: 25, due: s.day + 4, paid: false }, { id: 'rent1', name: 'Rent — The Starter Apartments (week 2)', amount: 150, due: s.day + 6, paid: false }, { id: 'util1', name: 'Utilities', amount: 20, due: s.day + 6, paid: false }];
    s.messages.unshift({ from: 'The Starter Apartments', text: 'Welcome to Unit 3B! Fresh Start pays for your first week. Rent is $300 a week. Fresh Start pays half for 4 weeks, so you pay $150. Rent is due each 7 days, starting Day ' + (s.day + 6) + '.', day: s.day, read: false });
    const r = await UI.say(s.name, '…', ['Thank you, Mr. Okafor. I’ll use it wisely.', 'Only $100? That won’t last very long.', 'What should I spend it on first?'], { crown: false, player: true });
    if (r === 0) this.befriend('Okafor', 1);
    await UI.say(O, ['You are welcome. To use it well, pay for what you need before what you want. Let’s practice that right now.', 'You’re right, it won’t. That’s why every dollar needs a plan. Let’s make one together.', 'Great question. Needs come first: food, your phone, rent. Wants can wait. Let’s sort them out.'][r] || 'Before you spend it, let’s find out what you need. And what can wait.');
    await A.needsWants(this);
    await A.firstBudget(this);
    await UI.say(O, 'Good. Last thing: you’ll need income. Fresh Mart, across Fresh Ave, is hiring. Talk to Rosa, the manager. Tell her I sent you.');
    s.quest = 'job'; this.save();
  }
  async careerBoard() {
    const s = this.state, ll = this.life().level;
    await UI.sheet('Career board', () => h('div', { class: 'act' },
      h('p', { class: 'lead' }, 'Every career is open to every REAL. What unlocks them is what you learn and how you live.'),
      ...TIER_NAMES.map((tn, t) => h('div', { class: 'tier' }, h('div', { class: 'tier-h' }, `Tier ${t} · ${tn}`),
        CAREERS.filter((c) => c.tier === t).map((c) => { const st = careerStatus(c, s, this.edu, ll);
          return h('div', { class: 'bill' + (st.held ? ' paid' : '') }, h('div', {}, h('b', {}, `${c.title} · ${c.employer}`), h('small', {}, c.desc),
            h('small', { class: st.ready ? 'pos' : '' }, st.held ? 'Your job ✓' : st.ready ? (c.where === 'here' ? 'Ready: apply in person' : c.tier === 4 ? 'Ready: Small Business Center, Opportunity District' : `Ready: apply in person in ${c.where}`) : 'Needs: ' + st.missing.join(' · '))),
            c.rate ? h('span', { class: 'amt' }, `$${c.rate}/h`) : null); })))), { icon: '💼', cls: 'wide' });
  }

  // ------------------------------------------------------------------ Chapter 3: the first dollar
  async talkManager() {
    const s = this.state, N = 'Rosa · Manager';
    this.befriend('Rosa', 0.5);
    if (s.quest === 'job') {
      await UI.say(N, 'Okafor sent you? Then you get a fair shot, same as anyone. Fill out the application.');
      const ok = await A.jobApplication(this);
      if (!ok) return;
      await A.interview(this);
      s.flags.hired = true; s.jobs = ['cashier']; s.job = { id: 'cashier', title: 'Cashier', employer: 'Fresh Mart', rate: 15, hours: 4 };
      this.achieve('hired'); s.quest = 'clockin'; this.save();
    } else if (s.quest === 'shift' && this.shiftComplete()) {
      await this.payday();
    } else if (s.quest === 'shift') {
      await UI.say(N, 'Keep it up! Check your task list on the left.');
    } else {
      const lead = CAREERS.find((c) => c.id === 'shiftlead');
      if (!s.jobs.includes('shiftlead') && careerStatus(lead, s, this.edu, this.life().level).ready) {
        const c = await UI.say(N, `${s.name}, you’ve been reliable and your register is always right. I want to make you Shift Lead: $17 an hour, and more to look after. Want it?`, ['Yes, I’m ready.', 'Not yet.']);
        if (c === 0) { s.jobs = s.jobs.filter((j) => j !== 'cashier').concat('shiftlead'); s.job = { id: 'shiftlead', title: 'Shift Lead', employer: 'Fresh Mart', rate: 17, hours: 4 }; s.stats.promotions = (s.stats.promotions || 0) + 1; this.achieve('promoted'); this.save(); }
        return;
      }
      await UI.say(N, pick(['Great work these days. Shoppers see when you are kind.', 'Count change back out loud. It avoids mistakes.', 'Read the aisle signs before you guess. Saves everyone time.', 'Shifts run 7 AM to 5 PM. Come by any day.']));
    }
  }
  async clockIn() {
    const s = this.state;
    if (s.flags[`worked${s.day}`]) return UI.toast('You worked today. Come back tomorrow.', 'info');
    if (s.quest !== 'clockin' && (s.time < 7 || s.time > 17)) return UI.toast('Shifts run from 7 AM to 5 PM.', 'info');
    const ok = await A.clockIn(this);
    if (!ok) return;
    const n = s.stats.shifts;
    s.shift = { register: 0, stock: 0, inv: 0, need: { register: n === 0 ? 1 : 2, stock: 2, inv: 1 }, mistakesAtStart: s.stats.mistakes, product: this.nextProduct() };
    s.quest = 'shift'; this.sfx('good'); UI.toast('Clocked in. Your tasks are on the left.', 'good');
    this.save();
  }
  nextProduct() { return A.PRODUCTS[Math.floor(Math.random() * A.PRODUCTS.length)]; }
  shiftComplete() { const sh = this.state.shift; return sh && sh.register >= sh.need.register && sh.stock >= sh.need.stock && sh.inv >= sh.need.inv; }
  taskRows() {
    const sh = this.state.shift; if (!sh) return null;
    return [{ label: 'Help shoppers', done: sh.register, need: sh.need.register }, { label: 'Fill the shelves', done: sh.stock, need: sh.need.stock }, { label: 'Count the boxes', done: sh.inv, need: sh.need.inv }];
  }
  async registerTask() { const r = await A.register(this); if (r && r.ok) { this.state.shift.register++; this.advance(0.5); this.save(); } }
  async stockTask(aisle) {
    const sh = this.state.shift;
    await A.teach(this, 'read.signs', 'Rosa');
    if (A.stockCheck(this, sh.product, aisle)) {
      this.hooks.playerAnim('Pickup'); sh.stock++; sh.product = this.nextProduct(); this.advance(0.4);
      UI.toast(sh.stock < sh.need.stock ? `Shelf stocked! Next: ${sh.product[0]} ${sh.product[2]}` : 'Shelves done!', 'good');
      this.save();
    }
  }
  async inventoryTask() { const ok = await A.inventory(this); if (ok) { this.state.shift.inv++; this.advance(0.6); this.save(); } }
  async payday() {
    const s = this.state, sh = s.shift, job = s.job;
    const perfect = s.stats.mistakes === sh.mistakesAtStart;
    await UI.say('Rosa · Manager', perfect ? 'A perfect shift. Not one mistake. That earns a bonus.' : 'Nice work today. A couple of slips, but you fixed them. That’s what matters.');
    { const { speakTask, SPEAK_TASKS } = await import('./voice.js'); const pool = SPEAK_TASKS[job.id] || SPEAK_TASKS.cashier; await speakTask(this, pool[Math.floor(Math.random() * pool.length)], 'Rosa · Manager'); }
    const net = await A.paystub(this, job.hours, job.rate, perfect ? 5 : 0);
    this.earn(net, `Fresh Mart paycheck (Day ${s.day})`);
    s.stats.shifts++; if (perfect) s.stats.perfectShifts = (s.stats.perfectShifts || 0) + 1;
    s.flags[`worked${s.day}`] = true; s.shift = null;
    s.energy = Math.max(0, s.energy - 15); s.time = Math.max(s.time, 13.5);
    this.befriend('Rosa', 1);
    if (s.stats.shifts === 1) {
      this.achieve('first_pay');
      await UI.caption(['Your first paycheck.', 'It isn’t a fortune.', 'But it is the first money you earned on your own.'], 2300);
      s.quest = 'jax1';
    } else {
      s.quest = 'free';
      if (s.stats.shifts === 2 && !s.flags.jaxSteal) s.flags.jaxStealDue = true;
      if (s.stats.shifts >= 3 && !s.flags.jax3) s.flags.jax3due = true;
    }
    this.save();
  }

  // ------------------------------------------------------------------ Chapter 4: Jax (temptation, competition, shortcuts — and sometimes right)
  upcomingBills(days) { const s = this.state; return s.bills.filter((b) => !b.paid && b.due <= s.day + days).reduce((a, b) => a + b.amount, 0); }
  async jax1() {
    const s = this.state, J = 'Jax', price = 40;
    this.hooks.npcExpr('Jax', 'Confident');
    await UI.say(J, `Well, well. ${s.name}. Last time I saw you, you were sipping sparkling water in the Club lounge.`, null, { tone: 'jax' });
    await UI.say(J, 'Heard they took your card. Rough. Now you’re… stocking shelves? Wow.', null, { tone: 'jax' });
    await UI.say(J, `That hoodie in Thread & Co’s window. You were looking at it. ${money(price)}.`, null, { tone: 'jax' });
    let c = await UI.say(J, 'Come on. It’s just forty dollars. You deserve it. Live a little.', ['Buy it', 'No, I’m saving my money', 'Why do you think it’s worth it?', 'Walk away'], { tone: 'jax' });
    this.edu.discover('think.opportunity');
    if (c === 2) {
      s.stats.thoughtThrough = (s.stats.thoughtThrough || 0) + 1; this.edu.record('think.evaluate', true, { ctx: 'jax', hinted: true });
      await UI.say(J, 'People judge fast. They hire people who look ready. Go to your next job talk in that sad jacket and see.', null, { tone: 'jax' });
      const after = s.money - price, due = this.upcomingBills(7);
      c = await UI.sheet('Think it through', (close) => h('div', { class: 'act' },
        h('div', { class: 'budget' }, h('div', {}, h('small', {}, 'You have'), h('b', {}, money(s.money))), h('div', {}, h('small', {}, 'Hoodie'), h('b', { class: 'neg' }, '−' + money(price))), h('div', {}, h('small', {}, 'Bills this week'), h('b', { class: after < due ? 'neg' : '' }, money(due)))),
        h('p', {}, `Jax has a point. Looking ready can matter. But after the hoodie you’d have ${money(after)}, and ${money(due)} in bills are due within a week.`),
        h('p', { class: 'q' }, 'Is it a need or a want? What would you give up for it?'),
        h('div', { class: 'opts' }, h('button', { class: 'opt', onclick: () => close(0) }, 'Buy it. I can cover my bills and it helps me look ready.'), h('button', { class: 'opt', onclick: () => close(1) }, 'Skip it for now. Bills come first.'))), { icon: '🧠', noClose: true });
    }
    if (c === 0) {
      const due = this.upcomingBills(7), canCover = s.money - price >= due * 0.5;
      this.spend(price, 'Thread & Co hoodie (Jax)'); s.mood = Math.min(100, s.mood + 12);
      if (!s.wardrobe.includes('gold')) s.wardrobe.push('gold');
      this.edu.record('think.opportunity', canCover, { ctx: 'jax' });
      if (canCover) s.stats.wiseChoices = (s.stats.wiseChoices || 0) + 1;
      this.hooks.npcExpr('Jax', 'Happy');
      await UI.say(J, 'Now THAT’S a REAL. See? Was that so hard?', null, { tone: 'jax' });
      UI.toast(canCover ? 'You can still cover this week’s bills. A want, but an affordable one.' : `Careful: ${money(due)} in bills are due this week and you now have ${money(s.money)}.`, canCover ? 'info' : 'warn', 4500);
    } else if (c === 1) {
      s.stats.wiseChoices = (s.stats.wiseChoices || 0) + 1; this.edu.record('think.opportunity', true, { ctx: 'jax', hinted: true }); this.achieve('said_no');
      this.hooks.npcExpr('Jax', 'Surprised');
      await UI.say(J, 'Saving it? Boring. …But fine. Most people can’t say no to me.', null, { tone: 'jax' });
    } else {
      await UI.say(J, 'Running already? Fine. This city has more angles than you think. See you around.', null, { tone: 'jax' });
    }
    this.befriend('Jax', 0.5);
    s.flags.jax1 = true; s.quest = 'home'; this.hooks.jaxLeave(); this.save();
  }
  async jaxSteal() {
    const s = this.state, J = 'Jax';
    this.hooks.npcExpr('Jax', 'Confident');
    await UI.say(J, `${s.name}. The clerk at Thread & Co is in the back. That cap on the rack, $25, nobody’s watching.`, null, { tone: 'jax' });
    const c = await UI.say(J, 'You deserve it. Just get it. You can make the money back.', ['Take it', 'That’s stealing. No.', 'Buy it the normal way ($25)', 'Walk away'], { tone: 'jax' });
    this.edu.discover('think.consequence');
    if (c === 0) {
      s.stats.thefts = (s.stats.thefts || 0) + 1; this.edu.record('think.consequence', false, { ctx: 'jax' });
      this.sfx('bad');
      await UI.say('Store clerk · Thread & Co', 'Hey! That cap isn’t paid for. Put it back. I have to write this up: a $25 penalty, and you can’t shop here for two days.');
      this.spend(25, 'Penalty: Thread & Co'); s.flags.bannedClothing = s.day + 2; s.mood = Math.max(0, s.mood - 15);
      this.hooks.npcExpr('Jax', 'Surprised');
      await UI.say(J, 'Whoa. I didn’t think you’d actually do it.', null, { tone: 'jax' });
      await UI.sheet('What happened', (close) => h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Taking it without paying cost you $25 anyway, plus a store ban and your good name.'),
        h('p', { class: 'tip' }, 'Mistakes don’t define you. The penalty is short, and you can rebuild trust by doing the right thing next time.'), h('button', { class: 'primary', onclick: () => close() }, 'I understand')), { icon: '⚖️', noClose: true });
    } else if (c === 1) {
      s.stats.wiseChoices = (s.stats.wiseChoices || 0) + 1; this.edu.record('think.consequence', true, { ctx: 'jax', hinted: true }); this.achieve('honest'); this.befriend('Jax', 0.5);
      this.hooks.npcExpr('Jax', 'Thinking');
      await UI.say(J, 'Relax. I was testing you. …Mostly.', null, { tone: 'jax' });
    } else if (c === 2) {
      if (s.money >= 25) { this.spend(25, 'Thread & Co cap'); s.mood = Math.min(100, s.mood + 8); this.edu.record('think.consequence', true, { ctx: 'jax', hinted: true }); await UI.say(J, 'You pay full price. Look at you, such a good neighbor.', null, { tone: 'jax' }); }
      else await UI.say(J, 'With what money? Ha. Fine, forget it.', null, { tone: 'jax' });
    } else {
      s.stats.wiseChoices = (s.stats.wiseChoices || 0) + 1; this.edu.record('think.consequence', true, { ctx: 'jax', hinted: true });
      await UI.say(J, 'Walking away, huh? …Smart. Nothing good happens when you stay near trouble.', null, { tone: 'jax' });
    }
    s.flags.jaxSteal = true; s.flags.jaxStealDue = false; this.hooks.jaxLeave(); this.save();
  }
  async jax3() {
    const s = this.state, J = 'Jax';
    this.hooks.npcExpr('Jax', 'Thinking');
    await UI.say(J, `${s.name}. Not here to sell you anything. Promise.`, null, { tone: 'jax' });
    await UI.say(J, 'Daily Grind needs help at the coffee bar on weekends. $15 an hour, plus tips. You know the register now. That counts.', null, { tone: 'jax' });
    const c = await UI.say(J, 'Two incomes beat one. Just saying.', ['Thanks, Jax. I’ll check it out.', 'What’s the catch?', 'Why are you helping me?'], { tone: 'jax' });
    if (c === 1) await UI.say(J, 'No catch. I give good tips too some days. Do not tell.', null, { tone: 'jax' });
    if (c === 2) await UI.say(J, 'I like to watch you start from nothing. It is… kind of cool. Do not make it weird.', null, { tone: 'jax' });
    s.flags.baristaTip = true; s.flags.jax3 = true; s.flags.jax3due = false; this.befriend('Jax', 1); this.edu.record('think.evaluate', true, { ctx: 'jax', hinted: true }); this.save();
    this.hooks.jaxLeave();
  }

  async coffee() {
    const s = this.state; this.befriend('Dee', s.flags[`dee${s.day}`] ? 0.1 : 0.8); s.flags[`dee${s.day}`] = true;   // a daily hello builds a real friendship
    if (s.flags.baristaTip && !s.jobs.includes('barista')) {
      await UI.say('Dee · Daily Grind', 'Jax sent you? Ha. If you can work the register and stay calm, you’re hired for weekend shifts.');
      const r = await A.register(this);
      if (r && r.ok) { s.jobs.push('barista'); this.message('Daily Grind', 'Welcome to the team! Weekend shifts (Day 6, 7, 13, 14…) pay $15/hour plus tips.'); this.befriend('Dee', 2); this.save(); }
      return;
    }
    if (s.jobs.includes('barista') && [6, 0].includes(s.day % 7) && !s.flags[`brew${s.day}`]) {
      const r = await A.register(this);
      if (r && r.ok) { s.flags[`brew${s.day}`] = true; const net = await A.paystub(this, 4, 15, 8, 'DAILY GRIND'); this.earn(net, 'Daily Grind pay + tips'); s.stats.shifts++; this.save(); }
      return;
    }
    return A.menuBuy(this, 'Daily Grind Coffee', '☕', [
      { name: 'Drip coffee', price: 2.25, icon: '☕', note: '+12 energy', apply: () => { s.energy = Math.min(100, s.energy + 12); } },
      { name: 'Oat latte', price: 4.75, icon: '🥛', note: '+15 energy, +mood. Two times the price for 3 more energy?', apply: () => { s.energy = Math.min(100, s.energy + 15); s.mood += 5; } },
      { name: 'Bagel', price: 2.5, icon: '🥯', note: '+20 food', apply: () => this.feed(20) }]);
  }
  async clothing() {
    const s = this.state;
    if (s.flags.bannedClothing && s.day < s.flags.bannedClothing) return UI.toast(`Thread & Co won’t serve you until Day ${s.flags.bannedClothing}.`, 'warn');
    const items = [['navy', 'Navy bomber', 25], ['red', 'Crimson track jacket', 35], ['green', 'Forest varsity', 40], ['cream', 'Cream fleece', 30]].filter(([id]) => !s.wardrobe.includes(id));
    if (!items.length) return UI.toast('You own every jacket in stock. New drops coming soon.', 'info');
    return A.menuBuy(this, 'Thread & Co', '🧥', items.map(([id, n, p]) => ({ name: n, price: p, icon: '🧥', note: 'Adds to your wardrobe at home', apply: () => { s.wardrobe.push(id); UI.toast('Change into it at your wardrobe at home.', 'good'); } })));
  }
  async wardrobe() {
    const s = this.state; const J = this.hooks.JACKETS;
    const pickId = await UI.sheet('Wardrobe', (close) => h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Pick a jacket.'),
      h('div', { class: 'swatches' }, J.filter((j) => s.wardrobe.includes(j.id)).map((j) => h('button', { class: 'swatch', style: { background: '#' + j.color.toString(16).padStart(6, '0') }, onclick: () => close(j.id) }, h('span', {}, j.name))))), { icon: '👕' });
    if (pickId) { s.outfit.jacket = J.find((j) => j.id === pickId).color; this.hooks.setOutfit(s.outfit); this.save(); }
  }
  async training() {
    await A.teach(this, 'read.instructions', 'Training board');
    await UI.sheet('Training board', (close) => h('div', { class: 'act' },
      h('h3', {}, 'New cashier checklist'),
      h('ol', { class: 'list' }, h('li', {}, 'Greet every customer.'), h('li', {}, 'Scan each thing. Check the total.'), h('li', {}, 'Count change back starting from the total.'), h('li', {}, 'Stock items in the aisle that matches the sign.'), h('li', {}, 'Ask your boss when you are not sure.')),
      h('p', { class: 'lead' }, 'What do you do right after scanning every item?'),
      h('div', { class: 'opts' }, ['Check the total', 'Greet the customer', 'Stock the shelves'].map((o) => h('button', { class: 'opt', onclick: (e) => { const ok = o === 'Check the total'; this.edu.record('read.instructions', ok, { ctx: 'training' }); if (ok) { this.sfx('good'); close(); } else { this.sfx('bad'); e.currentTarget.classList.add('wrong'); } } }, o)))), { icon: '📋' });
  }

  async sleep(force = false) {
    const s = this.state;
    if (!force && s.time % 24 < 19 && s.time % 24 >= 7 && s.energy > 40) {
      // it is still daytime: the player may skip ahead to tonight (but not walk out on a shift)
      if (s.quest === 'shift' || s.quest === 'clockin') { UI.toast('Finish your shift first. Then you can rest.', 'info'); return; }
      const c = await UI.say('', 'It is still daytime. Do you want to skip ahead to tonight and go to sleep?', ['Yes, skip to tonight', 'Not yet']);
      if (c !== 0) return;
      s.time = Math.floor(s.time / 24) * 24 + 20; s.hunger = Math.max(15, s.hunger - 15);
    }
    this.busy = true;
    await UI.fade(1, 700);
    const earned = s.bank.filter((t) => t.day === s.day && t.amt > 0).reduce((a, t) => a + t.amt, 0);
    const spent = -s.bank.filter((t) => t.day === s.day && t.amt < 0).reduce((a, t) => a + t.amt, 0);
    if (s.hunger > 25) s.stats.goodNights = (s.stats.goodNights || 0) + 1;
    if (s.flags.housed && s.hunger > 10) s.stats.daysIndependent = (s.stats.daysIndependent || 0) + 1;
    s.day++; s.time = 7.0; s.energy = 100; s.hunger = Math.max(10, s.hunger - 25); s.flags.ate = false; s.flags.billsSeen = false;
    const late = s.bills.filter((b) => !b.paid && b.due < s.day && !b.lateFee);
    for (const b of late) { b.lateFee = true; b.amount += 15; s.mood -= 10; s.stats.lateFees = (s.stats.lateFees || 0) + 1; }
    // recurring weekly bills
    for (const b of s.bills.filter((x) => x.paid && !x.renewed && (x.recur || /^(rent|util|phone)/.test(x.id)) && x.due <= s.day)) {
      b.renewed = true; const kind = b.id.replace(/\d+$/, ''), n = parseInt(b.id.replace(/\D/g, ''), 10) + 1;
      if (kind === 'bizloan' && s.biz) s.biz.loan = Math.max(0, Math.round((s.biz.loan - b.amount) * 100) / 100);
      if (kind === 'studentloan' && s.studentLoans) { const interest = s.studentLoans * (b.loanRate || 0.065 / 52); s.studentLoans = Math.max(0, Math.round((s.studentLoans + interest - b.amount) * 100) / 100); }
      if (kind === 'rent' && s.home === 'owned' && s.mortgage && s.mortgage.bal > 0) {   // each payment: interest first, the rest pays down the loan
        const M = s.mortgage, interest = Math.round(M.bal * M.apr / 100 / 52 * 100) / 100; M.bal = Math.max(0, Math.round((M.bal - (M.pi - interest)) * 100) / 100);
        if (M.bal <= 0) { s.rent = 145; this.message('Heights Bank', 'Your mortgage is paid off! You own your home. You still pay property tax, insurance and condo fees (about $145 a week).'); }
      }
      if (b.left === 0) continue;
      if (kind === 'rent' && !s.home && (s.subsidyWeeks ?? 3) > 0) s.subsidyWeeks = (s.subsidyWeeks ?? 3) - 1;
      const amount = kind === 'rent' ? (s.rent || (s.home && s.home !== 'starter' ? b.recur : (s.subsidyWeeks ?? 3) > 0 ? 150 : 300)) : b.recur || (kind === 'util' ? 20 : 25);
      s.bills.push({ ...b, id: kind + n, name: b.name.replace(/\(week \d+\)/, `(week ${n + 1})`), amount, due: b.due + (b.period || (kind === 'phone' ? 30 : 7)), paid: false, renewed: false, lateFee: false, left: b.left === undefined ? undefined : b.left - 1 });
      if (kind === 'rent') s.stats.rentPaidSelf = (s.stats.rentPaidSelf || 0) + 0;
    }
    const nightNotes = this.nightly ? this.nightly() : [];
    s.bills = s.bills.filter((b) => !b.paid || s.day - b.due < 7);
    this.edu.dailyReview(s.day);
    if (s.quest === 'home') s.quest = 'free';
    this.save();
    const ll = this.life();
    await UI.fade(0, 500);
    await UI.sheet(`Day ${s.day - 1} complete`, (close) => h('div', { class: 'act' },
      h('div', { class: 'budget' }, h('div', {}, h('small', {}, 'Earned'), h('b', { class: 'pos' }, money(earned))), h('div', {}, h('small', {}, 'Spent'), h('b', { class: 'neg' }, money(spent))), h('div', {}, h('small', {}, 'Balance'), h('b', {}, money(s.money)))),
      ...nightNotes.map((n) => h('p', { class: 'tip' }, n)),
      late.length ? h('p', { class: 'warnline' }, `Late fee: ${late.map((b) => b.name).join(', ')} +$15. Pay bills before their due date. You can catch up.`) : null,
      h('div', { class: 'lifering' }, h('b', {}, `Life Level ${ll.level}`), h('div', { class: 'bar' }, h('i', { style: { width: Math.round(100 * (ll.total % 6) / 6) + '%' } }))),
      h('p', { class: 'tip' }, pick(['Small steps lead to big things.', 'Rest today. Stronger tomorrow.', 'Understand the why.', 'From zero to REAL.', 'Mistakes don’t define you.'])),
      h('button', { class: 'primary', onclick: () => close() }, 'Wake up')), { icon: '🌙', noClose: true });
    this.busy = false;
    const due = s.bills.find((b) => !b.paid && b.due === s.day);
    if (due) this.message('Reminder', `${due.name} (${money(due.amount)}) is due today. Pay it in the Bills app.`);
    if (s.flags.jaxStealDue) this.message('Unknown number', 'Hey. It’s Jax. Swing by Thread & Co after work.');
    if (s.flags.jax3due) this.message('Jax', 'Meet me at the corner of Main & Fresh. Got some real info for you.');
    const broke = s.money < 30 || s.bills.some((b) => !b.paid && /^rent/.test(b.id) && b.due < s.day);
    if (broke && s.flags.housed) this.message('Mr. Okafor', 'Rough week? The Community Center has a food bank, rent payment plans and budgeting help. Come see me any time.');
    if (s.flags.jax1 && !s.flags.jaxStealDue && !s.flags.jax3due && s.day % 3 === 0) { await wait(400); await this.jaxAdvice(); }
  }
  async passOut() {
    this.busy = true;
    UI.toast('You stayed out too late and fell asleep on a bench…', 'warn', 3000);
    await wait(1200);
    this.state.energy = 50; this.state.mood -= 10;
    this.hooks.enterApartment(true);
    this.busy = false;
    await this.sleep(true);
  }

  // ------------------------------------------------------------------ Chapters 11–12: the Invitation and the REAL decision
  endingText(kind) {
    return {
      return: ['You accept.', 'You walk back into The Club. You earned it on your own.', 'The Club is a tool for you now. It is not who you are.'],
      reject: ['You decline.', 'The life you built is good as it is.', 'You wanted to be a member. What you needed was to stand on your own.'],
      rebuild: ['You ask for a bigger thing.', 'A chance should not wait behind a gate for people who made it.', 'You start a group to help the next REAL who comes with nothing.'],
    }[kind];
  }
}

// ---------------------------------------------------------------------------------------- reading voice
/** Settings › Reading voice: the device's best voices (natural/enhanced first), each with a Try button, and a speed. */
/** The 🗣️ button on the game screen: Heart's settings in one tap. */
let G0 = () => null; export function bindVoicePanel(get) { G0 = get; }
export function voicePanel() {
  return UI.sheet('Reading voice', () => h('div', { class: 'act' },
    h('div', { class: 'heart-hello' }, heartEl('happy')),
    h('p', { class: 'lead' }, '✨ Heart reads the game to you: the story, lessons, questions and answers.'),
    voiceBox(),
    h('div', { class: 'row' }, h('span', {}, '🧑‍🏫 Heart coaches me (cheers, hints, why)'), ...[[true, 'On'], [false, 'Off']].map(([v, n]) => h('button', { class: heartOn(G0()) === v ? 'primary sm' : 'ghost sm', onclick: (e) => { setHeart(G0(), v); e.currentTarget.parentElement.querySelectorAll('button').forEach((b, i) => { b.className = (i === 0) === v ? 'primary sm' : 'ghost sm'; }); } }, n))),
    h('button', { class: 'primary', onclick: () => askHeart(G0()) }, '✨ Ask Heart a question'),
    h('div', { class: 'row' }, h('span', {}, '🔊 Read it all to me'), ...[[true, 'On'], [false, 'Off']].map(([v, n]) => h('button', { class: readToMe() === v ? 'primary sm' : 'ghost sm', onclick: (e) => { setReadToMe(v); e.currentTarget.parentElement.querySelectorAll('button').forEach((b, i) => { b.className = (i === 0) === v ? 'primary sm' : 'ghost sm'; }); } }, n))),
    h('p', { class: 'tip' }, 'Tap 🔊 next to any text, or tap a word, to hear it any time.')), { icon: '🗣️' });
}
function voiceBox() {
  // one voice for the whole game: Heart, a natural voice recorded for REAL. (Lines that can't be recorded ahead,
  // like random-number questions, a player's own writing, or Spanish, are read by this device's best voice.)
  const box = h('div', { class: 'bill voicebox' });
  const render = () => box.replaceChildren(
    h('div', { class: 'row' }, h('b', {}, '🗣️ Reading voice: ✨ Heart'), h('button', { class: 'ghost sm', onclick: async () => { await loadNatural(); sayIt(lang() === 'es' ? '¡Hola! Voy a leer contigo.' : 'Welcome to the Starting District. You look like you walked a long way.', { en: lang() !== 'es' }); } }, '▶ Hear it')),
    h('div', { class: 'row' }, h('span', {}, 'Speed'), ...SPEEDS.map(([k, n]) => h('button', { class: speedName() === k ? 'primary sm' : 'ghost sm', onclick: () => { setSpeed(k); render(); sayIt(lang() === 'es' ? '¿Así está bien?' : 'Is this a good speed?'); } }, n))),
      saveRow);
  // save Heart's voice on this device, so she keeps reading with no internet
  const saveRow = h('div', { class: 'row voicesave' });
  const showSave = async () => {
    if (window.__REAL_OFFLINE || !window.caches) return saveRow.remove();
    let st; try { st = await voiceSaved(); } catch (e) { return saveRow.remove(); }
    if (!st.total) return saveRow.remove();
    if (st.have >= st.total) saveRow.replaceChildren(h('span', {}, '✓ Heart’s voice is saved on this device'), h('button', { class: 'ghost sm', onclick: async () => { await forgetVoice(); showSave(); } }, 'Remove'));
    else saveRow.replaceChildren(h('span', {}, '💾 Save Heart’s voice on this phone or tablet (about 150 MB, to play with no internet)'), h('button', { class: 'primary sm', onclick: async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { await saveVoice((d, t) => { b.textContent = `${Math.round((d / t) * 100)}%`; }); } catch (err) { b.disabled = false; b.textContent = 'Try again'; return; }
      showSave();
    } }, 'Save'));
  };
  render(); showSave();
  return box;
}

// ---------------------------------------------------------------------------------------- play offline
/** Settings › Play offline: install the app (where the browser allows), check it's ready with no internet,
 *  or download the one-file copy that opens from a computer or tablet with no internet at all. */
function offlineBox() {
  const status = h('small', {}, '');
  const box = h('div', { class: 'bill offline' }, h('div', {}, h('b', {}, '📶 Play offline'), status));
  const btns = h('div', { class: 'row' });
  if (window.__REAL_OFFLINE) status.textContent = '✓ You’re playing the offline copy. No internet needed. Progress saves in this browser; use Settings › Save file to move it.';
  else if (window.__REAL_B64) status.textContent = 'Get the whole game as one file (about 10 MB). Open it in a web browser, with no internet. Good for school tablets and bus rides.';
  else status.textContent = 'Checking…';
  if (!window.__REAL_OFFLINE) btns.append(h('a', { class: 'ghost sm btn', href: 'REAL-offline.html', download: 'REAL-offline.html' }, '⬇️ Download to play offline'));
  if (window.__installPrompt) btns.append(h('button', { class: 'primary sm', onclick: async () => { const p = window.__installPrompt; window.__installPrompt = null; p.prompt(); try { await p.userChoice; } catch (e) {} } }, '📲 Install the app'));
  if (!window.__REAL_B64 && !window.__REAL_OFFLINE && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration().then(async (r) => {
      const keys = window.caches ? await caches.keys() : [];
      status.textContent = r && r.active && keys.some((k) => k.startsWith('real-')) ? '✓ Ready to play with no internet. Add it to your home screen. Then it opens like an app.' : 'Almost ready to play with no Wi-Fi… Keep the game open for a minute.';
    }).catch(() => { status.textContent = 'Get the one-file copy below. Then you can play with no Wi-Fi.'; });
  }
  box.append(btns);
  return box;
}

// ---------------------------------------------------------------------------------------- phone
export function openPhone(G) {
  const s = G.state;
  if (s.chapter === 'prologue') { UI.toast('Your Club phone buzzes: “Council Room. Now.”', 'gold', 3200); return Promise.resolve(); }
  if (!s.flags.phone) { UI.toast('Your old Club phone does not work. All you had from The Club was cut off.', 'warn', 3600); return Promise.resolve(); }
  if (!s.flags.schoolMsg) { s.flags.schoolMsg = 1; G.message('City School', '🏫 Classes are open on your phone. Pass classes to grow, and to ride the bus to new parts of the city.'); }
  if (!s.flags.cursiveMsg && s.day >= 2) { s.flags.cursiveMsg = 1; G.message('City Library', '✍️ Cursive Class is open on your phone. Learn every letter, then sign your name.'); }
  G.sfx('phone');
  return UI.sheet('', (close, body) => {
    const apps = [['Bank', '🏦', '#2f5bd2'], ['Jobs', '💼', '#8b2f3c'], ['Map', '📍', '#2f8f5a'], ['Messages', '💬', '#2f8f5a'], ['Bills', '🧾', '#2a9fd6'], ['Calendar', '📅', '#d24f2f'],
      ['Learn', '📚', '#5a3fd2'], ['School', '🏫', '#2f8f5a'], ['Business', '🚀', '#b2632a'], ['Builder', '🏗️', '#c98a1a'], ['Writing Lab', '✏️', '#7a4fd2'], ['Goals', '🎯', '#2a9fd6'], ['Stats', '📊', '#2f5bd2'], ['Discover', '🧭', '#e8823a'], ['Explore', '⭐', '#c9861a'], ['Home', '🏡', '#2f8f5a'], ['Pal', '🧸', '#d24f9a'], ['Neighbors', '👋', '#2a9fd6'], ['Club', '♛', '#e8a33a'], ['Words', '📖', '#b5651d'], ['Cursive', '✍️', '#7a4fd2'], ['Talks', '🗨️', '#7a4fd2'], ['Toolbox', '🧰', '#d2552f'], ['Story', '📖', '#8b2f3c'], ['Trophies', '🏆', '#c9a227'], ['Camera', '📸', '#1b1b1f'], ...(s.assign ? [['Assignment', '📋', '#2f8f5a']] : []), ['Settings', '⚙️', '#55607e'], ['Feedback', '📝', '#7a7f99']];
    const unread = s.messages.filter((m) => !m.read).length;
    const home = () => body.replaceChildren(h('div', { class: 'phone' },
      h('div', { class: 'ph-top' }, h('b', {}, clock(s.time)), h('small', {}, `Day ${s.day} · ${money(s.money)}`)),
      h('div', { class: 'ph-grid' }, apps.map(([n, ic, c]) => h('button', { class: 'app', onclick: () => { G.sfx('click'); open(n); } },
        h('span', { class: 'app-ic', style: { background: c } }, ic, n === 'Messages' && unread ? h('i', { class: 'badge' }, unread) : null, n === 'Learn' && G.edu.dueReviews().length ? h('i', { class: 'badge' }, '🔁') : null), h('small', {}, n))))));
    const back = h('button', { class: 'ghost', onclick: () => home() }, '‹ Home');
    const open = (n) => {
      if (n === 'Learn') { close(); A.learn(G); return; }
      if (n === 'Camera') { close(); setTimeout(() => G.hooks.photoMode && G.hooks.photoMode(), 350); return; }
      if (n === 'Bills') { close(); A.bills(G); return; }
      const ll = G.life();
      const page = {
        Bank: () => h('div', {}, h('div', { class: 'budget' }, h('div', {}, h('small', {}, 'Checking'), h('b', {}, money(s.money))), h('div', {}, h('small', {}, 'Earned'), h('b', { class: 'pos' }, money(s.stats.earned))), h('div', {}, h('small', {}, 'Spent'), h('b', { class: 'neg' }, money(s.stats.spent)))),
          h('div', { class: 'tx' }, s.bank.slice(0, 30).map((t) => h('div', { class: 'rline' }, h('span', {}, `Day ${t.day} · ${t.desc}`), h('span', { class: t.amt < 0 ? 'neg' : 'pos' }, money(t.amt)))))),
        Jobs: () => h('div', { class: 'act' }, ...TIER_NAMES.map((tn, t) => h('div', { class: 'tier' }, h('div', { class: 'tier-h' }, `Tier ${t} · ${tn}`),
          CAREERS.filter((c) => c.tier === t).map((c) => { const st = careerStatus(c, s, G.edu, ll.level); return h('div', { class: 'bill' + (st.held ? ' paid' : '') }, h('div', {}, h('b', {}, c.title), h('small', {}, st.held ? 'Your job ✓' : st.ready ? (st.playable ? 'Available now' : `Ready · ${c.where}`) : st.missing.slice(0, 2).join(' · '))), c.rate ? h('span', { class: 'amt' }, `$${c.rate}`) : null); })))),
        Map: () => h('div', { class: 'act' }, h('div', { class: 'tier-h' }, 'Starting District'), h('ul', { class: 'list' }, h('li', {}, '🏠 The Starter Apartments · 🛒 Fresh Mart · 🤝 Community Center'), h('li', {}, '☕ Daily Grind · 🍔 Diner · 🧥 Thread & Co · 🏋️ Grow Gym'), h('li', {}, '🌳 Brighter Park and the 🚌 bus stop: southeast'), h('li', {}, '🛣️ The old road south · ♛ The Club on the hill')),
          ...Object.entries(G.hooks.DISTRICTS).map(([id, d]) => h('div', {}, h('div', { class: 'tier-h' }, `${d.name} ${ll.level >= d.life ? '' : '· Life Level ' + d.life}`), h('ul', { class: 'list' }, h('li', {}, d.buildings.map((x) => x.sign ? x.sign[0].replace(/\b(\w)(\w*)/g, (m, p, q) => p + q.toLowerCase()) : 'Overlook Park').join(' · '))))),
          h('p', { class: 'tip' }, 'Ride the bus from any bus stop. Districts open as your Life Level grows, never by wealth.')),
        Messages: () => { s.messages.forEach((m) => (m.read = true)); return h('div', { class: 'msgs' }, s.messages.map((m) => h('div', { class: 'msg' }, h('b', {}, m.from), h('small', {}, `Day ${m.day}`), (() => { const p = h('p', {}, m.text); markWords(p); return p; })()))); },
        Calendar: () => h('div', {}, h('button', { class: 'primary', onclick: () => { close(); G.planWeek(); } }, '🗓️ Plan my week'), h('div', { class: 'bill-list' }, [...Array(7)].map((_, i) => { const d = s.day + i; const ev = [];
          if (s.flags.hired) ev.push('You can work a shift at Fresh Mart (7 AM–5 PM)');
          if (s.jobs.includes('barista') && [6, 0].includes(d % 7)) ev.push('Daily Grind weekend shift');
          for (const j of s.jobs.filter((j) => G.hooks.WORK[j])) ev.push(`${G.hooks.CAREERS.find((c) => c.id === j).employer} shift`);
          for (const [cid, c] of Object.entries(s.courses || {})) if (!c.done) ev.push(`Class: ${G.hooks.COURSES[cid].name}`);
          if (s.vehicle && s.vehicle.type !== 'bike' && s.vehicle.service + 10 === d) ev.push('Vehicle service due');
          for (const b of s.bills.filter((b) => !b.paid && b.due === d)) ev.push(`Due: ${b.name} ${money(b.amount)}`);
          if (s.flags.jaxChallenge && !s.flags.jaxChallengeDone && s.flags.jaxChallenge.by === d) ev.push('Jax’s $300 challenge deadline');
          return h('div', { class: 'bill' }, h('div', {}, h('b', {}, i === 0 ? `Today · Day ${d}` : `Day ${d}`), h('small', {}, ev.join(' · ') || 'Free day'))); }))),
        Business: () => s.biz ? h('div', { class: 'act' }, h('div', { class: 'budget' }, h('div', {}, h('small', {}, 'Days'), h('b', {}, s.biz.days)), h('div', {}, h('small', {}, 'Profit'), h('b', { class: s.biz.profit >= 0 ? 'pos' : 'neg' }, money(s.biz.profit))), h('div', {}, h('small', {}, 'Team'), h('b', {}, s.biz.staff.length))),
            h('b', {}, s.biz.name + (s.biz.store ? ' · Midtown storefront' : ' · Brighter Park')), s.biz.loan > 0 ? h('p', { class: 'warnline' }, `Loan balance ${money(s.biz.loan)}`) : null,
            h('div', { class: 'tx' }, s.biz.log.map((l) => h('div', { class: 'rline' }, h('span', {}, `Day ${l.day}${l.team ? ' (team)' : ''} · sold ${l.sold}/${l.demand}`), h('span', { class: l.profit < 0 ? 'neg' : 'pos' }, money(l.profit))))),
            h('button', { class: 'primary', onclick: () => { close(); G.runBusiness(); } }, 'Run today'), h('p', { class: 'tip' }, 'Hire staff and open a storefront at the Small Business Center (Opportunity District).'))
          : h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Tier 4 · Entrepreneurship. Build something that’s yours.'),
            h('div', { class: 'bill' }, h('div', {}, h('b', {}, '1. Write a business plan'), h('small', {}, s.achievements.plan ? 'Plan written ✓' : 'Research customers, calculate startup costs and profit.'))),
            h('div', { class: 'bill' }, h('div', {}, h('b', {}, '2. Register it'), h('small', {}, 'At the Small Business Center in the Opportunity District (Life Level 5).'))),
            h('button', { class: 'primary', onclick: () => { close(); A.businessPlan(G); } }, s.achievements.plan ? 'Revise the plan' : 'Start the plan')),
        Home: () => { const H = G.hooks.HOMES[s.home || 'starter'], v = s.vehicle && G.hooks.VEHICLES[s.vehicle.type]; return h('div', { class: 'act' },
          h('div', { class: 'bill' }, h('div', {}, h('b', {}, '🏠 ' + H.name), h('small', {}, s.home === 'owned' ? (s.mortgage && s.mortgage.bal > 0 ? `Mortgage + tax, insurance & fees ${money(s.rent)}/week · loan left ${money(s.mortgage.bal)} · your equity ${money((s.mortgage.price || 240000) - s.mortgage.bal)}` : 'Paid off! Tax, insurance & fees about $145/week') : `Rent ${money(s.rent || ((s.subsidyWeeks ?? 3) > 0 ? 150 : 300))}/week`))),
          h('div', { class: 'bill' }, h('div', {}, h('b', {}, v ? `${v.icon} ${v.name}` : '🚌 Bus rider'), h('small', {}, v ? (s.vehicle.type === 'bike' ? 'No running costs.' : `Last service: Day ${s.vehicle.service}${s.day - s.vehicle.service >= 10 ? ' · SERVICE DUE at Midtown Motors' : ''}`) : 'Vehicles are sold at Midtown Motors.'))),
          s.pet ? h('div', { class: 'bill' }, h('div', {}, h('b', {}, `${G.hooks.PET_TYPES[s.pet.type].icon} ${s.pet.name}`), h('small', {}, `Bond ${'♥'.repeat(Math.max(1, Math.round(s.pet.bond / 2)))} · ${s.pet.fed === s.day ? 'Fed today' : 'Hungry: feed at home'}`)), h('button', { class: 'primary sm', onclick: () => { G.petCare('play'); open('Home'); } }, 'Play')) : h('div', { class: 'bill' }, h('div', {}, h('b', {}, '🐾 No pet yet'), h('small', {}, 'Paws & Friends shelter in Midtown.'))),
          s.savings ? h('div', { class: 'bill' }, h('div', {}, h('b', {}, '🏦 Savings'), h('small', {}, `${money(s.savings)} earning 1% a week`))) : null); },
        Discover: () => G.discoverApp(body, open),
        Pal: () => { setTimeout(() => { close(); G.companion(); }, 0); return h('div'); },
        Neighbors: () => { const n = G.hooks.peers ? G.hooks.peers() : null; return h('div', { class: 'act' },
          h('p', { class: 'lead' }, n === null ? 'Neighbors appear when you play REAL in its shared link. Right now you’re playing solo.' : n ? `${n} other REAL${n === 1 ? '' : 's'} in the city right now.` : 'No other REALs are online right now.'),
          h('p', {}, 'Other players appear as REALs walking in the same district. Everyone stays anonymous: no names, no chat, no trading, only friendly gestures.'),
          h('div', { class: 'opts' }, ['👋 Wave', '🎉 Cheer', '👍 Thumbs up', '💡 Idea!'].map((e, i) => h('button', { class: 'opt', onclick: () => { G.hooks.emote && G.hooks.emote(i); close(); } }, e)))); },
        Goals: () => h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Now: ' + (G.objective().text || '—')),
          h('div', { class: 'bill-list' }, [['Find your way to the city', !!s.achievements.found_way], ['Find a place to live', !!s.flags.housed], ['Get your first job', !!s.flags.hired], ['Earn your first paycheck', s.stats.shifts >= 1], ['Pay rent on time', !!s.achievements.rent_on_time], ['Hold two jobs', s.jobs.length >= 2], ['Save $300', s.money >= 300], ['Earn a promotion', !!s.achievements.promoted], [`Reach Life Level ${INVITE_LEVEL}`, ll.level >= INVITE_LEVEL], ['Make the REAL decision', !!s.ending], ['Visit Midtown, Opportunity and The Heights', !!s.achievements.explorer], ['Get a Tier 2 career', !!s.achievements.career], ['Complete a course', !!s.achievements.graduate], ['Open your own business', !!s.biz], ['Hire an employee', !!s.achievements.boss], ['Buy a vehicle', !!s.vehicle], ['Move to a better home', !!s.achievements.moved_up || !!s.achievements.homeowner], ['Adopt a pet', !!s.pet], ['Make three friends', !!s.achievements.friend3], ['Clear a challenge zone', !!s.achievements.challenge], ['Become a Tier 3 professional', !!s.achievements.professional], ['Buy a home', !!s.achievements.homeowner]].map(([t, d]) =>
            h('div', { class: 'bill' + (d ? ' paid' : '') }, h('div', {}, h('b', {}, t)), h('span', { class: 'ok' }, d ? '✓' : '○'))))),
        Stats: () => h('div', { class: 'act' }, h('div', { class: 'lifering' }, h('b', {}, `Life Level ${ll.level}`), h('small', {}, 'Growth across your whole life. Never a measure of your worth.')),
          (() => { const k = streakInfo(s); return h('div', { class: 'streak-card' }, h('b', {}, `🔥 ${k.n} ${k.n === 1 ? 'day' : 'days'} learning streak`), h('small', {}, k.paid ? `Done for today! Come back tomorrow for $${streakBonus(k.n + 1)}.` : `Today: ${k.today} of ${STREAK_GOAL} questions · bonus $${streakBonus(k.startedToday ? k.n : k.n + 1)}`), h('div', { class: 'load-track' }, h('i', { style: { width: Math.min(100, k.today / STREAK_GOAL * 100) + '%' } })), k.best ? h('small', {}, `Best: ${k.best} days`) : null); })(),
          h('div', { class: 'tier-h' }, 'My learning'),
          h('div', { class: 'statgrid' }, [['📚', s.stats.lessons || 0, 'lessons'], ['⭐', G.edu.proficientCount(), 'skills I can do'], ['🏅', G.edu.masteredCount(), 'skills mastered'], ['📖', (s.words || []).length, 'words learned'], ['⏱️', Math.round((s.stats.playSecs || 0) / 60), 'minutes played'], ['📅', s.day, 'days in the city']].map(([ic, n, l]) => h('div', { class: 'stat' }, h('span', {}, ic), h('b', {}, n), h('small', {}, l)))),
          h('div', { class: 'skills' }, Object.entries(SUBJECTS).map(([k, sb]) => { const p = G.edu.progress(k); const can = p.list.filter((x) => G.edu.state(x.id) >= 3).length; return h('div', { class: 'skill' }, h('span', {}, `${sb.icon} ${sb.name}`), h('div', { class: 'bar' }, h('i', { style: { width: Math.round(can / Math.max(1, p.list.length) * 100) + '%' } })), h('b', {}, `${can}/${p.list.length}`)); })),
          (G.edu.s.journal || []).filter((j) => /Proficient|Mastered/.test(j.what)).length ? h('div', {}, h('div', { class: 'tier-h' }, 'Recently learned'), h('div', { class: 'ach' }, (G.edu.s.journal || []).filter((j) => /Proficient|Mastered/.test(j.what) && SKILLS[j.id]).slice(0, 6).map((j) => h('span', { class: 'chip' }, `${j.what === 'Mastered' ? '🏅' : '⭐'} ${SKILLS[j.id].name}`)))) : h('p', { class: 'tip' }, 'Practise in 📚 Learn, and skills you can do on your own will show up here.'),
          h('button', { class: 'ghost sm', onclick: () => UI.sheet('My report', () => reportView(G), { icon: '📋' }) }, '📋 My full report'),
          h('div', { class: 'tier-h' }, 'Life Level areas'),
          h('div', { class: 'skills' }, LIFE_CATS.map(([k, n, ic]) => h('div', { class: 'skill' }, h('span', {}, `${ic} ${n}`), h('div', { class: 'bar' }, h('i', { style: { width: ll.scores[k] * 10 + '%' } })), h('b', {}, ll.scores[k].toFixed(0))))),
          h('div', { class: 'tier-h' }, 'Achievements'), h('div', { class: 'ach' }, Object.keys(s.achievements).map((a) => h('span', { class: 'chip' }, '🏆 ' + ACHIEVEMENTS[a][0])))),
        Club: () => h('div', { class: 'act center' }, h('div', { class: 'big-emoji gold' }, '♛'),
          s.ending ? h('div', {}, h('h3', {}, { return: 'Member (returned)', reject: 'Declined membership', rebuild: 'Founder: Open Door Network' }[s.ending]), h('p', {}, G.endingText(s.ending).join(' ')))
            : s.flags.invited ? h('div', {}, h('h3', {}, 'You have been invited back'), h('p', {}, 'Take the bus to The Club when you are ready.'))
              : h('div', {}, h('h3', {}, 'Membership revoked'), h('p', {}, '“You’ve experienced what success looks like. But have you ever experienced what it takes?”'),
                h('p', { class: 'tip' }, `The Council looks for independence, responsibility, knowledge and personal achievement: Life Level ${ll.level} of ${INVITE_LEVEL}, and at least ${INVITE_MIN_DAY} days on your own (day ${s.day}).`))),
        // playtest notes: write what felt off; each note records where you were, so it can be found and fixed
        Feedback: () => {
          const KEY = 'real.feedback.v1';
          const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
          const list = h('div', { class: 'bill-list' });
          const draw = () => { const notes = load(); list.replaceChildren(...(notes.length ? notes.slice().reverse().map((n) => h('div', { class: 'bill' }, h('div', {}, h('b', {}, n.text), h('small', {}, `Day ${n.day} ${n.clock} · ${n.where} · goal: ${n.goal}`)))) : [h('p', { class: 'tip' }, 'No notes yet.')])); };
          const ta = h('textarea', { class: 'writebox', rows: 3, maxlength: 600, placeholder: 'What felt wrong, mixed up, too hard, too easy, or fun?' });
          const save = () => {
            const t = ta.value.trim(); if (!t) return UI.toast('Type a note first.', 'info');
            const ob = G.objective();
            const note = { text: t, day: s.day, clock: clock(s.time), where: s.location + (s.room ? ':' + s.room.key : ''), goal: ob.text || '', quest: s.quest, ll: G.life().level, screen: `${innerWidth}×${innerHeight}`, device: navigator.userAgent.slice(0, 120), at: new Date().toISOString() };
            const notes = load(); notes.push(note); try { localStorage.setItem(KEY, JSON.stringify(notes.slice(-200))); } catch (e) {}
            ta.value = ''; UI.toast('Saved. Thank you!', 'good'); draw();
          };
          const asText = () => load().map((n, i) => `${i + 1}. ${n.text}\n   [Day ${n.day} ${n.clock} · ${n.where} · quest ${n.quest} · LL ${n.ll} · goal: ${n.goal} · screen ${n.screen} · ${n.device}]`).join('\n');
          const copy = async () => { const t = asText(); if (!t) return UI.toast('No notes yet.', 'info'); try { await navigator.clipboard.writeText(t); UI.toast('Copied. Paste it into a message to send it.', 'good', 3200); } catch (e) { ta.value = t; ta.select(); UI.toast('Select the text in the box and copy it.', 'info', 3200); } };
          const share = async () => { const t = asText(); if (!t) return UI.toast('No notes yet.', 'info'); if (navigator.share) { try { await navigator.share({ title: 'REAL playtest notes', text: t }); } catch (e) {} } else copy(); };
          draw();
          return h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Playtest notes'), h('p', { class: 'tip' }, 'Write anything that felt off. Each note remembers where you were and what your goal said.'),
            ta, h('div', { class: 'row' }, h('button', { class: 'primary sm', onclick: save }, 'Save note'), h('button', { class: 'ghost sm', onclick: copy }, 'Copy all'), h('button', { class: 'ghost sm', onclick: share }, 'Share')),
            list, h('button', { class: 'ghost sm', onclick: () => { if (confirm('Delete all notes?')) { try { localStorage.removeItem(KEY); } catch (e) {} draw(); } } }, 'Clear notes'));
        },
        Words: () => A.myWords(G),
        Cursive: () => cursiveClass(G, A),
        School: () => citySchool(G, close),
        Talks: () => talkLog(),
        Explore: () => { const x = window.REAL.explore(); return x ? x.page(G, close) : h('p', { class: 'tip' }, 'Step outside first, then look around.'); },
        Toolbox: () => toolbox(G, A.PRACTICE, close),
        Story: () => storyApp(G),
        Builder: () => G.townApp(close),
        'Writing Lab': () => writingLab(G, close),
        Trophies: () => trophiesApp(G),
        Assignment: () => assignmentView(G, async (what, id) => {
          const As = s.assign; close();
          if (what === 'skill') { const r = await runActivity(G, () => ({ skill: id, ...A.PRACTICE[id]() }), 'assignment', As.n, '📋'); if (r && r.ok && As.pre) { As.practice = As.practice || {}; As.practice[id] = (As.practice[id] || 0) + 1; G.save(); } return; }
          if (As[what]) return;   // each check is taken once
          let right = 0; const n = As.q || 5, by = {};
          for (let i = 0; i < n; i++) { const id2 = As.k[i % As.k.length]; const r = await runActivity(G, () => ({ skill: id2, ...A.PRACTICE[id2]() }), 'check', `${what === 'pre' ? 'Pre' : 'Post'}-check · ${i + 1} of ${n}`, '📋'); if (r === undefined) return; if (r && r.ok) { right++; by[id2] = (by[id2] || 0) + 1; } }
          As[what] = { right, n, day: s.day, by, date: new Date().toISOString().slice(0, 10) }; G.save();
          UI.toast(what === 'pre' ? `Pre-check: ${right} of ${n}. Now practise each skill.` : `Post-check: ${right} of ${n} (pre-check ${As.pre ? As.pre.right : '–'}).`, 'good', 3600);
        }, () => open('Assignment')),
        Settings: () => h('div', { class: 'act' },
          h('div', { class: 'row' }, h('span', {}, 'Graphics'), ...['low', 'medium', 'high', 'ultra'].map((q) => h('button', { class: G.hooks.quality() === q ? 'primary sm' : 'ghost sm', onclick: () => { G.hooks.setQuality(q); open('Settings'); } }, q))),
          h('div', { class: 'row' }, h('span', {}, '🌎 Language / Idioma'), ...LANGS.map(([k, n]) => h('button', { class: lang() === k ? 'primary sm' : 'ghost sm', onclick: () => { setLang(k); s.settings = s.settings || {}; s.settings.lang = k; G.save(); open('Settings'); } }, n))),
          voiceBox(),
          h('div', { class: 'row' }, h('span', {}, `REAL v${VERSION}`), h('button', { class: 'ghost sm', onclick: () => { close(); whatsNew(true); } }, '🆕 What’s new')),
          h('div', { class: 'row' }, h('span', {}, '💡 Tips for new players'), h('button', { class: tipsOff() ? 'ghost sm' : 'primary sm', onclick: () => { setTips(true); UI.toast('Tips are on. They will show up as you play.', 'good'); open('Settings'); } }, tipsOff() ? 'Show tips again' : 'On')),
          h('div', { class: 'row' }, h('span', {}, '🎒 My grade (where lessons start)'), h('button', { class: 'primary sm', id: 'set-grade', onclick: async () => { const n = await askGrade(G.edu.start); if (n) { const gs = gradeStart(n); s.school = Object.assign(s.school || {}, { band: gs.band, today: null }); G.edu.setStart(gs.level); s.wordLevel = G.edu.floor('reading'); G.save(); UI.toast('Your lessons now start at this level.', 'good'); } open('Settings'); } }, G.edu.start ? gradeName(G.edu.start) : 'Choose')),
          h('div', { class: 'tier-h' }, 'Controls'),
          (() => { const cp = controlPrefs(), lab = { 0.6: 'Slow', 1: 'Normal', 1.5: 'Fast' }; return h('div', { class: 'row' }, h('span', {}, '🎥 Camera speed'), h('button', { class: 'primary sm', id: 'set-camspeed', onclick: () => { const n = cp.sens < 0.8 ? 1 : cp.sens < 1.2 ? 1.5 : 0.6; setControlPref('sens', n); UI.toast(`Camera speed: ${lab[n]}`, 'good'); open('Settings'); } }, lab[cp.sens] || 'Normal')); })(),
          h('div', { class: 'row' }, h('span', {}, '↕️ Invert camera up and down'), h('button', { class: controlPrefs().invert ? 'primary sm' : 'ghost sm', id: 'set-invert', onclick: () => { setControlPref('invert', !controlPrefs().invert); open('Settings'); } }, controlPrefs().invert ? 'On' : 'Off')),
          h('div', { class: 'row' }, h('span', {}, '📳 Vibration (phone and controller)'), h('button', { class: controlPrefs().rumble ? 'primary sm' : 'ghost sm', id: 'set-rumble', onclick: () => { setControlPref('rumble', !controlPrefs().rumble); open('Settings'); } }, controlPrefs().rumble ? 'On' : 'Off')),
          h('details', { class: 'howto-ctl' }, h('summary', {}, '🎮 How to play: touch, keyboard and controller'),
            h('ul', {}, h('li', {}, '📱 Touch: drag the left side to walk, drag the right side to look, tap the big button to talk or use. ⤴ jumps.'),
              h('li', {}, '⌨️ Keyboard: WASD or arrows to walk, Shift to run, E or Space to talk or use, Space to jump, R to ride, P for the phone, Tab and Enter in menus.'),
              h('li', {}, '🎮 Controller (Xbox, PlayStation, Switch): left stick to walk, right stick to look, A / ✕ to talk, use or choose, B / ◯ to go back, Start for the phone, a trigger to run, X / □ to jump, View to ride. The D-pad moves between buttons in every menu.'))),
          h('div', { class: 'tier-h' }, 'Accessibility'),
          h('div', { class: 'row' }, h('span', {}, '🌿 Calm & clear: softer sounds, no surprises, a calm space'), h('button', { class: isCalm() ? 'primary sm' : 'ghost sm', id: 'set-calm', onclick: () => { setCalm(!isCalm()); UI.toast(isCalm() ? 'Calm & clear is on. Tap 🌿 any time to take a break.' : 'Calm & clear is off.', 'good'); open('Settings'); } }, isCalm() ? 'On' : 'Off')),
          h('div', { class: 'row' }, h('span', {}, 'How my REAL gets around'), h('button', { class: 'primary sm', onclick: () => { const order = ['', 'chair', 'crutches']; s.aid = order[(order.indexOf(s.aid || '') + 1) % 3]; if (!s.aid) delete s.aid; G.hooks.setAid(s.aid); G.save(); open('Settings'); } }, s.aid === 'chair' ? '♿ Wheelchair' : s.aid === 'crutches' ? '🩼 Crutches' : '🚶 Walking')),
          ...[['smart', 'Smart character replies', true]].map(([k, n]) => { s.settings = s.settings || {}; const on = s.settings[k] !== false; return h('div', { class: 'row' }, h('span', {}, n), isSchool(s) ? h('button', { class: 'ghost sm', disabled: true }, 'Off (school)') : h('button', { class: on ? 'primary sm' : 'ghost sm', onclick: () => { s.settings[k] = !on; G.hooks.applyA11y(s.settings); G.save(); open('Settings'); } }, on ? 'On' : 'Off')); }),
          ...[['large', 'Bigger text'], ['contrast', 'High contrast'], ['calm', 'Reduce motion'], ['spaced', 'Easier-to-read letters']].map(([k, n]) => { s.settings = s.settings || {}; return h('div', { class: 'row' }, h('span', {}, n), h('button', { class: s.settings[k] ? 'primary sm' : 'ghost sm', onclick: () => { s.settings[k] = !s.settings[k]; G.hooks.applyA11y(s.settings); G.save(); open('Settings'); } }, s.settings[k] ? 'On' : 'Off')); }),
          h('div', { class: 'row' }, h('span', {}, 'Live neighbors'), isSchool(s) ? h('button', { class: 'ghost sm', disabled: true }, 'Off (school)') : h('button', { class: (s.settings || {}).noNeighbors ? 'ghost sm' : 'primary sm', onclick: () => { s.settings = s.settings || {}; s.settings.noNeighbors = !s.settings.noNeighbors; G.save(); open('Settings'); } }, (s.settings || {}).noNeighbors ? 'Off' : 'On')),
          h('button', { class: 'ghost', onclick: () => open('Grown-ups') }, '👪 For grown-ups: privacy & progress'),
          offlineBox(),
          h('div', { class: 'row' }, h('span', {}, 'Sound'), h('button', { class: 'ghost sm', onclick: (e) => { e.currentTarget.textContent = G.hooks.toggleSound() ? 'On' : 'Off'; } }, G.hooks.soundOn() ? 'On' : 'Off')),
          ...(G.hooks.vol ? [['music', '🎵 Music'], ['sfx', '🔔 Sounds']].map(([k, n]) => { const V = G.hooks.vol(), out = h('small', {}, Math.round(V[k] * 100) + '%');
            return h('label', { class: 'vol-row' }, h('span', {}, n), h('input', { type: 'range', min: 0, max: 100, value: Math.round(V[k] * 100), 'aria-label': n, oninput: (e) => { G.hooks.setVol(k, e.target.value / 100); out.textContent = e.target.value + '%'; } }), out); }) : []),
          h('div', { class: 'tier-h' }, 'Save'),
          h('p', { class: 'tip' }, `Your game saves by itself on this device${s.savedAt ? ' (last saved ' + new Date(s.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + ')' : ''}. To play on another device, take a save file with you.`),
          h('div', { class: 'row' }, h('button', { class: 'ghost sm', onclick: () => { G.save(); const t = saveToText(s); const a = h('a', { href: URL.createObjectURL(new Blob([t], { type: 'text/plain' })), download: `REAL-save-${s.name}-day${s.day}.txt` }); document.body.append(a); a.click(); setTimeout(() => a.remove(), 500); UI.toast('Save file downloaded. Open it on the title screen of any device: Load a save.', 'good', 4200); } }, '⬇️ Save file'),
            h('button', { class: 'ghost sm', onclick: async () => { G.save(); try { await navigator.clipboard.writeText(saveToText(s)); UI.toast('Save code copied. Paste it on the title screen: Load a save.', 'good', 4200); } catch (e) { UI.toast('Copy didn’t work here. Use Save file instead.', 'warn'); } } }, '📋 Copy save code')),
          h('div', { class: 'row' }, h('button', { class: 'ghost sm', onclick: () => { G.save(); UI.toast('Game saved.', 'good'); } }, 'Save now'), h('button', { class: 'danger sm', onclick: (e) => {
            if (e.currentTarget.dataset.arm) { clearSave(); location.reload(); } else { e.currentTarget.dataset.arm = 1; e.currentTarget.textContent = 'Tap again to erase'; }
          } }, 'New game'))),
        Family: () => familyView(G),
        'Grown-ups': () => h('div', { class: 'act' },
          h('button', { class: 'primary', onclick: () => open('Family') }, '📅 Family view: this week'),
          h('p', { class: 'lead' }, 'REAL teaches reading, writing, cursive, math, money, science, critical thinking, social studies, health & life skills and technology (209 skills in six levels) through everyday life in the game.'),
          h('p', { class: 'legal-links' }, h('a', { href: 'about.html', target: '_blank', rel: 'noopener' }, 'About REAL'), ' · ', h('a', { href: 'privacy.html', target: '_blank', rel: 'noopener' }, 'Privacy'), ' · ', h('a', { href: 'terms.html', target: '_blank', rel: 'noopener' }, 'Terms')),
          (() => { let L = []; try { L = JSON.parse(localStorage.getItem('real.errors') || '[]'); } catch (e) {}
            return h('details', { class: 'problems' }, h('summary', {}, `🛠️ Problem log (${L.length})`),
              L.length ? h('pre', { class: 'codebox' }, L.slice(-10).reverse().map((x) => `${x.t.slice(0, 16)} ${x.m} ${x.s}`).join('\n')) : h('p', { class: 'tip' }, 'No problems recorded. 🎉'),
              h('div', { class: 'row' }, h('button', { class: 'ghost sm', onclick: async () => { try { await navigator.clipboard.writeText(JSON.stringify(L, null, 1)); UI.toast('Copied. Paste it in an email to tell us about a problem.', 'good'); } catch (e) { UI.toast('Could not copy here.', 'warn'); } } }, '📋 Copy'), h('button', { class: 'ghost sm', onclick: () => { try { localStorage.removeItem('real.errors'); } catch (e) {} open('Grown-ups'); } }, 'Clear'))); })(),
          h('div', { class: 'tier-h' }, 'Privacy'),
          h('ul', { class: 'list' }, h('li', {}, 'Your game is saved only on this phone or tablet. No account. No email. No ads. Nothing to buy.'), h('li', {}, 'Learning records are private and never compared with other players.'), h('li', {}, 'Live neighbors (shared link only) see an anonymous character and 4 preset gestures. No names, chat or trading. You can turn it off above.'), h('li', {}, 'Characters never speak out loud; their lines are text. Players only speak in speaking-practice tasks (job interviews, work updates), where the 🎤 turns their words into text. They can always type instead.'), h('li', {}, 'Smart character replies (shared claude.ai link only): a player’s typed or spoken question or answer is sent to Claude with strict instructions to stay age-appropriate, stay in the game world and never ask for personal information. No name, account or save data is sent. Turn it off above to use only built-in answers.')),
          schoolSettings(G, () => open('Grown-ups')),
          h('div', { class: 'tier-h' }, 'Learning progress'),
          h('div', { class: 'skills' }, Object.entries(SUBJECTS).map(([k, sb]) => { const p = G.edu.progress(k); const m = p.list.filter((x) => G.edu.state(x.id) >= 4).length, pr = p.list.filter((x) => G.edu.state(x.id) === 3).length; return h('div', { class: 'skill' }, h('span', {}, `${sb.icon} ${sb.name}`), h('div', { class: 'bar' }, h('i', { style: { width: p.pct + '%' } })), h('small', {}, `${m} mastered · ${pr} proficient · of ${p.list.length}`)); })),
          h('p', { class: 'tip' }, 'Mastery means the skill was used correctly without hints, in different places, on different days. Speed is never measured.'),
          h('button', { class: 'ghost', onclick: () => open('Settings') }, '‹ Settings')),
      }[n];
      body.replaceChildren(h('div', { class: 'phone app-page' }, h('div', { class: 'ph-top' }, back, h('b', {}, n)), page()));
    };
    home();
    return h('div');
  }, { cls: 'phone-sheet' });
}
